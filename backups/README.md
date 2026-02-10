# Backups (Supabase-Export)

Dieser Ordner wird von `scripts/sync-and-backup-from-supabase.js` befüllt.

Jeder Lauf erzeugt ein Unterverzeichnis:
- **backups/supabase_YYYY-MM-DD_HH-mm-ss/**
  - `Scenario.json`, `Device.json`, … – eine JSON-Datei pro Tabelle
  - `data.sql` – alle INSERT-Statements in der richtigen Reihenfolge (Restore in leere DB)
  - `manifest.json` – Tabellen, Zeilenanzahl, Zeitstempel

**Sync + Backup ausführen:**
```bash
# In .env müssen stehen: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (oder NEXT_PUBLIC_*), DATABASE_URL
node scripts/sync-and-backup-from-supabase.js
```

Die Daten werden dabei (1) in diese Backup-Dateien geschrieben und (2) in die lokale PostgreSQL (DATABASE_URL) geladen.
