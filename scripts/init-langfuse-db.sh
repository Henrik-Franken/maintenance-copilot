#!/bin/bash
# Erstellt die Datenbank "langfuse" für den Langfuse-Service (läuft bei docker-entrypoint-initdb.d nur bei frischem Volume).
set -e
psql -v ON_ERROR_STOP=1 -U postgres -tc "SELECT 1 FROM pg_database WHERE datname = 'langfuse'" | grep -q 1 || psql -v ON_ERROR_STOP=1 -U postgres -c "CREATE DATABASE langfuse;"
