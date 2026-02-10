# Portable PostgreSQL (ohne Admin-Rechte)

PostgreSQL wird in den Projektordner `postgres-portable` heruntergeladen und dort betrieben – **keine Installation, keine Admin-Rechte**.

---

## 1. Einrichtung (einmalig)

Im Projektroot in **PowerShell** ausführen:

```powershell
cd "c:\temp\Maintenance Copilot"
.\scripts\setup-postgres-portable.ps1
```

- Lädt PostgreSQL Portable (ca. 100 MB) von SourceForge herunter.
- Entpackt nach `postgres-portable\`.
- Initialisiert ein Datenverzeichnis `postgres-portable\data`.
- Legt die Skripte `start-postgres-portable.ps1` und `stop-postgres-portable.ps1` an.

---

## 2. PostgreSQL starten

**PowerShell (aus Projektroot):**
```powershell
.\scripts\start-postgres-portable.ps1
```

**Oder Doppelklick:** `start-postgres-portable.bat`

---

## 3. Datenbank anlegen (einmalig)

```powershell
.\scripts\create-db-portable.ps1
```

Erstellt die Datenbank `maintenance_copilot`.

---

## 4. .env

In `.env` (und ggf. `frontend/.env.local`) muss stehen:

```
DATABASE_URL=postgresql://postgres@localhost:5432/maintenance_copilot
```

(Ohne Passwort – die portable Instanz läuft mit `trust` für lokale Verbindungen.)

---

## 5. Migrationen und Sync

1. App starten (z. B. `start-dev.bat`).
2. **http://localhost:3000/settings** → **„Migrationen ausführen“**.
3. Supabase-Daten kopieren:
   ```powershell
   node scripts/sync-supabase-to-local.js
   ```

---

## Stoppen

```powershell
.\scripts\stop-postgres-portable.ps1
```

---

## Hinweise

- **Port 5432:** Wenn bereits eine andere PostgreSQL auf 5432 läuft, die portable Instanz zuerst stoppen oder in `postgres-portable\data\postgresql.conf` einen anderen Port setzen (z. B. `port = 5433`) und in `DATABASE_URL` anpassen.
- **Ordner `postgres-portable`** ist in `.gitignore` und wird nicht ins Repository übernommen.
