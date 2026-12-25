#!/usr/bin/env bash
# Starts or updates CEiVoice on the Dell. Safe to run again at any time.
#
#   deploy/up.sh         everything
#   deploy/up.sh speed   only Ollama, to see how fast the AI is on this machine
#
# Needs backend/.env and a Tailscale auth key in ~/sites/.ts-authkey.
# "speed" needs neither.

set -euo pipefail
cd "$(dirname "$0")"

die() { echo "ERROR: $*" >&2; exit 1; }
chat_model=${OLLAMA_MODEL:-$(sed -n 's/^OLLAMA_MODEL=//p' .env 2>/dev/null || true)}
chat_model=${chat_model:-llama3.2}
site=${SITE_NAME:-ceivoice}
tailnet=${TAILNET:-tail325320.ts.net}
export OLLAMA_MODEL=$chat_model SITE_NAME=$site TAILNET=$tailnet

# Reads one value from backend/.env, which may have spaces around "=".
from_backend_env() {
  sed -nE "s/^[[:space:]]*$1[[:space:]]*=[[:space:]]*//p" ../backend/.env | tail -1 |
    sed -E "s/[[:space:]]+$//; s/^([\"'])(.*)\1$/\2/"
}

start_ollama() {
  docker compose up -d ollama
  for _ in $(seq 1 30); do
    docker compose exec -T ollama ollama list >/dev/null 2>&1 && break
    sleep 1
  done
  for model in "$@"; do
    docker compose exec -T ollama ollama show "$model" >/dev/null 2>&1 ||
      docker compose exec -T ollama ollama pull "$model"
  done
}

if [[ ${1:-} == speed ]]; then
  start_ollama "$chat_model"
  echo "Asking $chat_model to draft a ticket. This can take a few minutes..."
  # Without /dev/null, ollama waits for the terminal's input to end before it starts.
  docker compose exec -T ollama ollama run --verbose --format json "$chat_model" \
    "Turn this support request into JSON with title, summary, category, resolution_path (1-3 steps) and suggested_assignee: The Wi-Fi on the 3rd floor of the engineering building keeps dropping every few minutes since Monday, on both my laptop and my phone. I have an online exam on Friday and need it fixed before then." </dev/null
  exit 0
fi

[[ -f ../backend/.env ]] || die "backend/.env is missing. Copy it from the MacBook first."
for name in MONGO_URI GOOGLE_CLIENT_ID ACCESS_TOKEN_SECRET REFRESH_TOKEN_SECRET \
            ACCESS_TOKEN_EXPIRY REFRESH_TOKEN_EXPIRY EMAIL_USER EMAIL_PASS; do
  [[ -n $(from_backend_env "$name") ]] || die "$name is empty in backend/.env"
done

key_file=$HOME/sites/.ts-authkey
[[ -s $key_file ]] || die "no Tailscale key in $key_file (see deploy/README.md, step 1)"

(
  umask 077
  cat > .env <<EOF
SITE_NAME=$site
TAILNET=$tailnet
OLLAMA_MODEL=$chat_model
GOOGLE_CLIENT_ID=$(from_backend_env GOOGLE_CLIENT_ID)
TS_AUTHKEY=$(cat "$key_file")
EOF
)

embed_model=$(from_backend_env OLLAMA_EMBEDDING_MODEL)
start_ollama "$chat_model" "${embed_model:-nomic-embed-text}"
docker compose up -d --build

echo "Waiting for the backend to connect to MongoDB..."
for _ in $(seq 1 30); do
  if docker compose exec -T web wget -q -O /dev/null http://127.0.0.1/api/v1/health 2>/dev/null; then
    echo "Running. Public address (the first time can take about 10 minutes):"
    echo "  https://$site.$tailnet"
    exit 0
  fi
  sleep 2
done
docker compose logs --tail 30 backend
die "the backend did not start. If the log says it cannot reach MongoDB, add the Dell's public IP in Atlas under Network Access."
