#!/usr/bin/env bash
# Install one exact, first-party Bun build for CI. No mutable version tag.
set -euo pipefail

# These literals are the CI contract. Environment values cannot replace them.
readonly asset_id=806649343
readonly zip_sha=72009759babe8da9005b05a477e68434eb8c3efc1b53c7d5bc7c07b0bc806523
readonly binary_sha=b813d051a32ddfc78b2828ea56383e00b5302beb068167ef8c6c56fb7980de77
readonly expected_revision=1.4.6-canary.1+618c2546e

die() {
  printf '%s\n' "$1" >&2
  exit 1
}

[[ "$(uname -s)" == Linux && "$(uname -m)" == x86_64 ]] ||
  die 'The pinned Bun artifact is only verified on Linux x86_64.'
[[ "$asset_id" =~ ^[0-9]+$ ]] || die 'The pinned asset id is malformed.'
[[ "$zip_sha" =~ ^[0-9a-f]{64}$ ]] || die 'The pinned archive digest is malformed.'
[[ "$binary_sha" =~ ^[0-9a-f]{64}$ ]] || die 'The pinned binary digest is malformed.'
[[ "$expected_revision" =~ ^1\.4\.6-canary\.1\+[0-9a-f]{9,40}$ ]] ||
  die 'The pinned Bun revision is malformed.'
: "${RUNNER_TEMP:?RUNNER_TEMP is required}"
: "${GITHUB_PATH:?GITHUB_PATH is required}"
[[ -d "$RUNNER_TEMP" ]] || die 'RUNNER_TEMP is not a directory.'

install_root=$(mktemp -d "$RUNNER_TEMP/odoo-pinned-bun.XXXXXXXX")
zip="$install_root/bun-linux-x64.zip"
unpacked="$install_root/unpacked"
asset_url="https://api.github.com/repos/oven-sh/bun/releases/assets/${asset_id}"

curl --fail --silent --show-error --location --retry 3 \
  --header 'Accept: application/octet-stream' \
  --output "$zip" "$asset_url" || die 'The pinned Bun asset download failed.'

actual_zip=$(sha256sum "$zip" | awk '{print $1}')
[[ "$actual_zip" == "$zip_sha" ]] || die 'The downloaded archive digest does not match the pin.'

unzip -q "$zip" -d "$unpacked" || die 'The pinned Bun archive could not be extracted.'
binary="$unpacked/bun-linux-x64/bun"
[[ -f "$binary" ]] || die 'The pinned Bun binary is missing from the archive.'
actual_binary=$(sha256sum "$binary" | awk '{print $1}')
[[ "$actual_binary" == "$binary_sha" ]] || die 'The extracted Bun binary digest does not match the pin.'
chmod 755 "$binary"
ln -s bun "$unpacked/bun-linux-x64/bunx"
ln -s bun "$unpacked/bun-linux-x64/bunpm"

revision=$("$binary" --revision)
[[ "$revision" == "$expected_revision" ]] ||
  die "The full Bun revision does not match the pin: got ${revision}"

printf '%s\n' "$unpacked/bun-linux-x64" >> "$GITHUB_PATH"
printf 'Installed Bun %s from first-party asset %s\n' "$revision" "$asset_id"
