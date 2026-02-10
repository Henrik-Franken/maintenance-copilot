# Option A: Docker installieren und PostgreSQL starten

## 1. Docker Desktop für Windows installieren

1. **Download:** https://www.docker.com/products/docker-desktop/
   - Auf „Docker Desktop for Windows“ klicken und die Installer-Datei herunterladen.

2. **Installation:**
   - Installer ausführen.
   - Falls gefragt: „Use WSL 2 instead of Hyper-V“ empfohlen (Windows 10/11).
   - Installation durchklicken und am Ende **Neu starten**, wenn vorgeschlagen.

3. **Docker starten:**
   - Nach dem Neustart „Docker Desktop“ aus dem Startmenü starten.
   - Warten, bis in der Taskleiste „Docker Desktop is running“ angezeigt wird (grünes Icon).

---

## 2. PostgreSQL-Container starten

Im Projektordner in **PowerShell** oder **CMD**:

```powershell
cd "c:\temp\Maintenance Copilot"
docker compose up -d postgres
```

Erwartete Ausgabe u. a.: `Container maintenance-copilot-db  Started`

Optional prüfen:

```powershell
docker ps
```

Dort sollte `maintenance-copilot-db` mit Port `5432` erscheinen.

---

## 3. Migrationen und Sync

1. **App starten** (falls noch nicht läuft):  
   z. B. `start-dev.bat` doppelklicken oder `npm run dev` im Projektroot.

2. **Migrationen ausführen:**  
   Im Browser **http://localhost:3000/settings** öffnen → **„Migrationen ausführen“** klicken.

3. **Supabase-Daten in die lokale DB kopieren:**  
   In PowerShell/CMD im Projektroot:

   ```powershell
   cd "c:\temp\Maintenance Copilot"
   node scripts/sync-supabase-to-local.js
   ```

4. **Fertig.**  
   Startseite **http://localhost:3000** – Szenarien sollten aus Supabase kommen.

---

## Hinweise

- **Port 5432:** Wenn auf deinem Rechner schon eine andere PostgreSQL-Instanz auf Port 5432 läuft, entweder diese beenden oder in `docker-compose.yml` unter `postgres` einen anderen Port angeben (z. B. `5433:5432`) und in `.env` bei `DATABASE_URL` den neuen Port verwenden.
- **Daten persistent:** Die DB-Daten liegen im Docker-Volume `postgres_data` und bleiben auch nach `docker compose down` erhalten.
- **n8n (optional):** Für n8n zusätzlich ausführen:  
  `docker compose up -d n8n`
