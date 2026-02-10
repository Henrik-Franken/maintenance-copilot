# Ohne Admin-Rechte: Gehostete PostgreSQL nutzen

Ohne Docker oder lokale Installation kannst du eine **kostenlose gehostete PostgreSQL** als Datenbank nutzen. Die App und das Sync-Skript verbinden sich dann dorthin – keine Admin-Rechte nötig.

---

## Option 1: Neon (kostenlos, schnell)

1. **Account anlegen:** https://neon.tech (kostenlos registrieren).

2. **Projekt erstellen:** Neues Projekt anlegen, z. B. Name `maintenance-copilot`.

3. **Connection String kopieren:**  
   Im Dashboard unter „Connection string“ den **PostgreSQL-URL** kopieren (z. B. `postgresql://user:password@ep-xxx.region.aws.neon.tech/neondb?sslmode=require`).

4. **In `.env` eintragen:**  
   Im Projektroot in der Datei `.env` (und ggf. in `frontend/.env.local`):
   ```
   DATABASE_URL=postgresql://user:password@ep-xxx.region.aws.neon.tech/neondb?sslmode=require
   ```
   (Den kopierten String 1:1 einsetzen.)

5. **Migrationen ausführen:**  
   App starten → **http://localhost:3000/settings** → **„Migrationen ausführen“**.

6. **Supabase-Daten kopieren:**  
   Im Projektordner in PowerShell:
   ```powershell
   cd "c:\temp\Maintenance Copilot"
   node scripts/sync-supabase-to-local.js
   ```
   Das Skript schreibt die Supabase-Daten in die Neon-Datenbank.

7. **Fertig.**  
   Startseite **http://localhost:3000** – Szenarien kommen aus der gehosteten DB.

---

## Option 2: Zweites Supabase-Projekt als „Zieldatenbank“

Falls du lieber alles bei Supabase lassen willst:

1. **Neues Supabase-Projekt** im Dashboard anlegen (z. B. „Maintenance Copilot Lokal“).

2. **Connection String holen:**  
   Supabase Dashboard → Project Settings → Database → **Connection string** → „URI“ wählen.  
   Passwort aus „Database password“ einsetzen.

3. **In `.env` eintragen:**
   ```
   DATABASE_URL=postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres
   ```
   (Deine Werte aus dem Dashboard einsetzen.)

4. **Migrationen ausführen:**  
   App starten → **http://localhost:3000/settings** → **„Migrationen ausführen“**.

5. **Sync ausführen:**  
   `node scripts/sync-supabase-to-local.js`  
   (Kopiert vom ersten Supabase-Projekt in das zweite.)

---

## Wichtig

- **`.env` und `frontend/.env.local`:**  
  Wenn die App die DB nicht findet, in beiden Dateien dieselbe `DATABASE_URL` eintragen. Die Start-Skripte kopieren die Root-`.env` nach `frontend/.env.local` – wenn du nur `.env` änderst und mit `npm run dev` im Frontend startest, reicht oft nur `frontend/.env.local`.

- **Kein Docker, keine lokale Installation:**  
  Alles läuft gegen die gehostete Datenbank; du brauchst keine Admin-Rechte.
