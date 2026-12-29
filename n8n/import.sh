#!/bin/sh
# Runs inside the n8n-import container. See docker-compose.yml.
set -eu

# n8n creates its credential encryption key when the server starts, not when the
# CLI runs. On a fresh volume, boot the server once so there is a key to use.
INITIALISED=/home/node/.n8n/.lendloop-initialised
if [ ! -f "$INITIALISED" ]; then
  echo "First run: initialising n8n…"
  n8n start > /tmp/first-start.log 2>&1 &
  server=$!
  attempts=0
  until wget -q -O /dev/null http://127.0.0.1:5678/healthz/readiness 2>/dev/null; do
    attempts=$((attempts + 1))
    if [ "$attempts" -ge 90 ] || ! kill -0 "$server" 2>/dev/null; then
      cat /tmp/first-start.log
      echo "n8n did not start." >&2
      exit 1
    fi
    sleep 1
  done
  kill "$server"
  wait "$server" || true
  touch "$INITIALISED"
fi

# Turn the env vars into n8n credentials. The plain-text file only ever exists on
# a tmpfs mount; n8n encrypts the values before storing them.
node /lendloop/credentials.js > /run/credentials/credentials.json
n8n import:credentials --input=/run/credentials/credentials.json
rm /run/credentials/credentials.json

# Imported workflows start out inactive, so publish each one.
n8n import:workflow --separate --input=/lendloop/workflows
for id in lendloopSignedRequest lendloopErrors lendloopNotifications lendloopReminders; do
  n8n publish:workflow --id="$id"
done
