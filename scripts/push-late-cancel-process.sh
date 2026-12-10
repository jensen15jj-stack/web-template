#!/usr/bin/env bash
# Adds transition/operator-cancel-late (late cancellation, no automatic refund) to the live
# default-booking process in one Sharetribe environment, then points release-1 at the new version.
#
# Usage (Terminal, from anywhere):
#   bash ~/Downloads/push-late-cancel-process.sh americanneighbor-dev
#   bash ~/Downloads/push-late-cancel-process.sh americanneighbor-test
# You're already logged in to the Sharetribe CLI from the address update; if not, it asks for the key.
set -euo pipefail

MARKETPLACE="${1:?Pass the marketplace ID, e.g. americanneighbor-dev}"
PROCESS="default-booking"
ALIAS="release-1"
CLI="npx -y @sharetribe/cli"
WORK="$(mktemp -d)"

echo "== Current versions of $PROCESS in $MARKETPLACE"
if ! $CLI process list --process "$PROCESS" -m "$MARKETPLACE"; then
  echo "== Not logged in. Logging in (paste your API key):"
  $CLI login
  $CLI process list --process "$PROCESS" -m "$MARKETPLACE"
fi

echo "== Pulling the version behind alias $ALIAS"
$CLI process pull --process "$PROCESS" --alias "$ALIAS" --path "$WORK/process" -m "$MARKETPLACE"

echo "== Adding transition/operator-cancel-late"
status=0
node - "$WORK/process/process.edn" <<'NODE' || status=$?
const fs = require('fs');
const file = process.argv[2];
let s = fs.readFileSync(file, 'utf8');
if (s.includes(':transition/operator-cancel-late')) {
  console.log('Already has the late-cancel transition. Nothing to change.');
  process.exit(3);
}
const anchor = '{:name :transition/review-1-by-provider,';
const i = s.indexOf(anchor);
if (i < 0) throw new Error('Could not find where to add the transition.');
const add =
  '{:name :transition/operator-cancel-late,\n' +
  '   :actor :actor.role/operator,\n' +
  '   :actions [{:name :action/cancel-booking}],\n' +
  '   :from :state/accepted,\n' +
  '   :to :state/cancelled}\n  ';
s = s.slice(0, i) + add + s.slice(i);
fs.writeFileSync(file, s);
console.log('Added the late-cancel transition.');
NODE
if [ "$status" -eq 3 ]; then exit 0; fi
if [ "$status" -ne 0 ]; then echo "Patch failed; nothing was pushed."; exit 1; fi

echo "== Pushing new version"
$CLI process push --process "$PROCESS" --path "$WORK/process" -m "$MARKETPLACE"

echo "== Versions after push"
$CLI process list --process "$PROCESS" -m "$MARKETPLACE"

read -r -p "Enter the NEW version number shown above to point $ALIAS at it: " VERSION
$CLI process update-alias --process "$PROCESS" --alias "$ALIAS" --version "$VERSION" -m "$MARKETPLACE"

echo "== Done. $MARKETPLACE can now late-cancel bookings at americanneighbor.us/admin/late-cancel."
