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
# Env: DRIVER_REPO (default The-Resonance-Team/odoo)
#      DRIVER_STATE (default: state.json in the primary checkout, shared by all worktrees)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# The git common dir is the primary checkout's .git for every worktree, so state is shared.
COMMON="$(git -C "$ROOT" rev-parse --path-format=absolute --git-common-dir)"
STATE="${DRIVER_STATE:-$(dirname "$COMMON")/.agents/tasks/ticket-driver/state.json}"
REPO="${DRIVER_REPO:-The-Resonance-Team/odoo}"

die() { echo "REFUSE: $*" >&2; exit 1; }
need_state() { [ -f "$STATE" ] || die "no state file; run: ticket-driver.sh init <tip-branch>"; }

# A PR is green when it has checks and every one except "Devin Review" is pass/skipping.
pr_green() {
  local out
  out="$(gh pr checks "$1" --repo "$REPO" --json name,bucket 2>/dev/null)" || return 1
  echo "$out" | jq -e '[.[] | select(.name != "Devin Review")] | length > 0 and all(.bucket == "pass" or .bucket == "skipping")' >/dev/null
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
    labels="$(gh issue view "$n" --repo "$REPO" --json labels --jq '.labels[].name')"
    if grep -qxE 'ready-for-human|needs-info' <<<"$labels"; then
      die "#$n is labelled ready-for-human or needs-info; report to the orchestrator so the user can be grilled"
    fi
    blockers="$(gh api "repos/$REPO/issues/$n/dependencies/blocked_by" --jq '.[].number')"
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
