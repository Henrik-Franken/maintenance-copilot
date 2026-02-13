#!/bin/bash
# Port 6715 freigeben und Dev-Umgebung starten.
# Aufruf: ./scripts/restart-dev.sh  (oder bash scripts/restart-dev.sh)

set -e
cd "$(dirname "$0")/.."

echo "Port 6715 freigeben..."
fuser -k 6715/tcp 2>/dev/null || true
sleep 2

echo "Starte Frontend (npm run dev)..."
cd frontend && npm run dev
