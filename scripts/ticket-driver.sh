#!/usr/bin/env bash
# Sequential driver state for the ticket-port workflow. Runs ONE ticket at a time and stops.
# It never starts the next ticket: after `record`, the orchestrator must ask the user.
# State (local only, gitignored): .agents/tasks/ticket-driver/state.json
#   {"tip": "<branch>", "ported": {"<issue>": [<pr>, ...]}}
# Usage:
#   ticket-driver.sh init <tip-branch>
#   ticket-driver.sh status
#   ticket-driver.sh check <issue>             refuse unless labels and blockers allow work; prints tip
#   ticket-driver.sh record <issue> <pr>... --tip <branch>   mark ported (all PR checks green), then STOP
# Green = every check except "Devin Review" is pass/skipping (no checks is not green).
# GitHub calls go through scripts/github.ts (Octokit). This shell does not invoke gh.
# Env: DRIVER_REPO (default The-Resonance-Team/odoo)
#      GH_TOKEN or GITHUB_TOKEN (required for check, record)
#      DRIVER_STATE (default: state.json in the primary checkout, shared by all worktrees)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# The git common dir is the primary checkout's .git for every worktree, so state is shared.
COMMON="$(git -C "$ROOT" rev-parse --path-format=absolute --git-common-dir)"
STATE="${DRIVER_STATE:-$(dirname "$COMMON")/.agents/tasks/ticket-driver/state.json}"
export DRIVER_REPO="${DRIVER_REPO:-The-Resonance-Team/odoo}"

die() { echo "REFUSE: $*" >&2; exit 1; }
need_state() { [ -f "$STATE" ] || die "no state file; run: ticket-driver.sh init <tip-branch>"; }

# Exit 0 is green, exit 2 is not green, any other exit is a refusal (auth, unknown PR, network).
pr_green() {
  local rc=0
  bun "$ROOT/scripts/github.ts" green "$1" || rc=$?
  if [ "$rc" -eq 0 ]; then return 0; fi
  if [ "$rc" -eq 2 ]; then return 1; fi
  die "PR #$1 checks failed"
}

cmd="${1:-}"
shift || true
case "$cmd" in
  init)
    [ -n "${1:-}" ] || die "usage: init <tip-branch>"
    mkdir -p "$(dirname "$STATE")"
    [ -f "$STATE" ] && die "state already exists: $STATE"
    jq -n --arg tip "$1" '{tip: $tip, ported: {}}' >"$STATE"
    ;;
  status)
    need_state
    jq . "$STATE"
    ;;
  check)
    need_state
    n="${1:?usage: check <issue>}"
    labels="$(bun "$ROOT/scripts/github.ts" labels "$n")" || die "issue #$n labels failed"
    if grep -qxE 'ready-for-human|needs-info' <<<"$labels"; then
      die "#$n is labelled ready-for-human or needs-info; report to the orchestrator so the user can be grilled"
    fi
    blockers="$(bun "$ROOT/scripts/github.ts" blockers "$n")" || die "issue #$n blockers failed"
    for b in $blockers; do
      jq -e --arg b "$b" '.ported[$b] | length > 0' "$STATE" >/dev/null 2>&1 || die "blocker #$b is not ported"
      for pr in $(jq -r --arg b "$b" '.ported[$b][]' "$STATE"); do
        pr_green "$pr" || die "blocker #$b: PR #$pr is not green"
      done
    done
    jq '{tip}' "$STATE"
    ;;
  record)
    need_state
    n="${1:?usage: record <issue> <pr>... --tip <branch>}"
    shift
    prs=()
    tip=""
    while [ $# -gt 0 ]; do
      case "$1" in
        --tip) tip="${2:?--tip needs a branch}"; shift 2 ;;
        *) prs+=("$1"); shift ;;
      esac
    done
    [ ${#prs[@]} -gt 0 ] && [ -n "$tip" ] || die "usage: record <issue> <pr>... --tip <branch>"
    for pr in "${prs[@]}"; do pr_green "$pr" || die "PR #$pr is not green"; done
    tmp="$(mktemp)"
    jq --arg n "$n" --arg tip "$tip" --argjson prs "$(printf '%s\n' "${prs[@]}" | jq -R 'tonumber' | jq -s .)" \
      '.ported[$n] = $prs | .tip = $tip' "$STATE" >"$tmp" && mv "$tmp" "$STATE"
    echo "Recorded #$n (PRs: ${prs[*]}); new tip: $tip"
    echo "STOP: one ticket done. Do not start the next ticket; report to the orchestrator and ask the user."
    ;;
  *)
    sed -n '2,12p' "${BASH_SOURCE[0]}" >&2
    exit 2
    ;;
esac
