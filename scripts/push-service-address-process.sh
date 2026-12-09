#!/usr/bin/env bash
# Adds the service-address reveal to the live default-booking process in one
# Sharetribe environment, then points the release-1 alias at the new version.
#
# Usage (from the repo folder, on a computer with Node installed):
#   bash scripts/push-service-address-process.sh americanneighbor-test
#   bash scripts/push-service-address-process.sh americanneighbor-dev
#
# The first time, it runs `sharetribe login`, which asks for an API key from
# Console > your email (bottom left) > Manage API keys. Paste it yourself.
set -euo pipefail

MARKETPLACE="${1:?Pass the marketplace ID, e.g. americanneighbor-test}"
PROCESS="default-booking"
ALIAS="release-1"
CLI="npx -y @sharetribe/cli"
WORK="$(mktemp -d)"

echo "== Logging in (skip with Ctrl+C if you are already logged in)"
$CLI login || true

echo "== Current versions of $PROCESS in $MARKETPLACE"
$CLI process list --process "$PROCESS" -m "$MARKETPLACE"

echo "== Pulling the version behind alias $ALIAS"
$CLI process pull --process "$PROCESS" --alias "$ALIAS" --path "$WORK/process" -m "$MARKETPLACE"

echo "== Adding reveal-customer-protected-data to accept and operator-accept"
status=0
node - "$WORK/process/process.edn" <<'NODE' || status=$?
const fs = require('fs');
const file = process.argv[2];
let s = fs.readFileSync(file, 'utf8');
if (s.includes(':action/reveal-customer-protected-data')) {
  console.log('Already has the reveal action. Nothing to change.');
  process.exit(3);
}
const reveal =
  '{:name :action/reveal-customer-protected-data,\n' +
  '     :config {:key-mapping {:serviceAddress :serviceAddress}}}';
let count = 0;
for (const t of [':transition/accept,', ':transition/operator-accept,']) {
  const start = s.indexOf('{:name ' + t);
  if (start < 0) throw new Error('Transition not found: ' + t);
  const capture = s.indexOf('{:name :action/stripe-capture-payment-intent}', start);
  const close = s.indexOf(']', capture);
  if (capture < 0 || close < 0) throw new Error('Unexpected actions in ' + t);
  s = s.slice(0, close) + '\n    ' + reveal + s.slice(close);
  count += 1;
}
fs.writeFileSync(file, s);
console.log('Patched ' + count + ' transitions.');
NODE
if [ "$status" -eq 3 ]; then exit 0; fi
if [ "$status" -ne 0 ]; then echo "Patch failed; nothing was pushed."; exit 1; fi

echo "== Pushing new version"
$CLI process push --process "$PROCESS" --path "$WORK/process" -m "$MARKETPLACE"

echo "== Versions after push"
$CLI process list --process "$PROCESS" -m "$MARKETPLACE"

read -r -p "Enter the NEW version number shown above to point $ALIAS at it: " VERSION
$CLI process update-alias --process "$PROCESS" --alias "$ALIAS" --version "$VERSION" -m "$MARKETPLACE"

echo "== Done. New bookings in $MARKETPLACE reveal the street address on accept."
