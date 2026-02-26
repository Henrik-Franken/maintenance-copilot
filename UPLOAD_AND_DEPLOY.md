# Hochladen & Deployen – Checkliste

## 1. Alles hochladen (Git)

Im Projektordner:

```bash
cd "/home/cookingstation/Dokumente/Maintenance Copilot"

git add .
git status   # optional: prüfen was committed wird
git commit -m "Maintenance Copilot – bereit für Deploy"
git push origin main
```

(Falls noch kein Remote: `git remote add origin <URL>` und beim ersten Mal `git push -u origin main`.)

---

## 2. GitLab CI/CD-Variablen setzen

In GitLab: **Settings → CI/CD → Variables** (oder **Deployments → Pipeline**).

| Variable           | Typ    | Wert / Hinweis |
|--------------------|--------|----------------|
| **ADVISORY_HOST**  | Variable | IP oder Hostname deines Servers (z. B. `192.168.1.100`) |
| **ADVISORY_USER**  | Variable | SSH-Benutzer auf dem Server (z. B. `ubuntu`) |
| **SSH_PRIVATE_KEY** | File   | Inhalt der privaten Key-Datei (für Zugriff auf den Server) |

**SSH_PRIVATE_KEY:** Type **File** wählen, Key einfügen; optional **Masked** aktivieren.

---

## 3. Deploy starten

- In GitLab: **Build → Pipelines** (oder **CI/CD → Pipelines**).
- Neueste Pipeline öffnen oder nach Push automatisch gestartete Pipeline wählen.
- Bei der Stage **deploy** auf **Play** (▶) klicken, um den Deploy-Job **manuell** zu starten.

Der Job synchronisiert das Projekt auf den Server, baut die Docker-Container und startet die App.

---

## 4. Nach dem ersten Deploy

1. Im Browser öffnen: **http://<DEIN-SERVER>:6715/settings**  
   (z. B. `http://192.168.1.100:6715/settings`)
2. Unter **Datenbank**: **„Migrationen ausführen“** klicken.
3. Optional: **„Demo-Daten einfügen“** klicken.
4. App nutzen: **http://<DEIN-SERVER>:6715**

---

## Kurz

| Schritt | Aktion |
|--------|--------|
| 1 | `git add .` → `git commit` → `git push` |
| 2 | GitLab: CI/CD Variables → ADVISORY_HOST, ADVISORY_USER, SSH_PRIVATE_KEY setzen |
| 3 | Pipeline → deploy-Job manuell starten (Play) |
| 4 | Browser: **http://<SERVER>:6715/settings** → Migrationen ausführen |

Ausführliche Doku: **[DEPLOY.md](DEPLOY.md)**.
