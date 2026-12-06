#!/usr/bin/env bash
set -euo pipefail

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yml}"
HISTORY_FILE=".deploy-history"

usage() {
  cat <<'EOF'
Pemakaian:
  ./rollback.sh <commit-sha>   Rollback service frontend ke tag commit SHA tertentu
  ./rollback.sh --list         Tampilkan riwayat tag yang pernah di-deploy
EOF
}

if [ $# -eq 0 ]; then
  usage
  exit 1
fi

case "$1" in
  --list|-l)
    if [ -f "${HISTORY_FILE}" ]; then
      echo "Riwayat deploy terakhir:"
      cat "${HISTORY_FILE}"
    else
      echo "Belum ada riwayat deploy (${HISTORY_FILE})."
    fi
    exit 0
    ;;
  -h|--help)
    usage
    exit 0
    ;;
  *)
    TARGET_TAG="$1"
    ;;
esac

if [ ! -f "${COMPOSE_FILE}" ]; then
  echo "ERROR: File ${COMPOSE_FILE} tidak ditemukan di direktori $(pwd)." >&2
  exit 1
fi

echo "Rollback service frontend ke tag: ${TARGET_TAG}"
TAG="${TARGET_TAG}" docker compose -f "${COMPOSE_FILE}" pull frontend
TAG="${TARGET_TAG}" docker compose -f "${COMPOSE_FILE}" up -d --no-deps frontend

cid=$(docker compose -f "${COMPOSE_FILE}" ps -q frontend)
if [ -z "${cid}" ]; then
  echo "ERROR: Container 'frontend' tidak ditemukan." >&2
  exit 1
fi

timeout=60
elapsed=0
state=""
status=""

echo "Menunggu healthcheck 'frontend' (timeout ${timeout}s)..."
while [ "${elapsed}" -lt "${timeout}" ]; do
  state=$(docker inspect --format '{{.State.Status}}' "${cid}")
  status=$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "${cid}")

  if [ "${status}" = "healthy" ]; then
    echo "OK: Container 'frontend' sehat setelah rollback (${elapsed}s)."
    printf '%s rollback-frontend=%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "${TARGET_TAG}" >> "${HISTORY_FILE}"
    exit 0
  fi

  if [ "${state}" = "exited" ] || [ "${state}" = "dead" ] || [ "${status}" = "unhealthy" ]; then
    echo "ERROR: Container 'frontend' tidak sehat (state=${state}, health=${status})." >&2
    docker inspect --format '{{json .State.Health}}' "${cid}" >&2 || true
    echo "" >&2
    docker compose -f "${COMPOSE_FILE}" logs --tail=60 frontend >&2 || true
    exit 1
  fi

  sleep 2
  elapsed=$((elapsed + 2))
done

echo "ERROR: Timeout menunggu 'frontend' sehat (state=${state}, health=${status})." >&2
docker compose -f "${COMPOSE_FILE}" logs --tail=60 frontend >&2 || true
exit 1
