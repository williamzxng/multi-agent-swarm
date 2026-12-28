#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
if /usr/sbin/lsof -nP -iTCP:3007 -sTCP:LISTEN >/dev/null; then
  echo "Port 3007 is already in use. Check whether Swarm is running."
  exit 1
fi
[[ -x node_modules/.bin/next ]] || npm ci
echo "Open http://127.0.0.1:3007/ when ready. Press Control-C to stop Swarm."
exec npm run dev
