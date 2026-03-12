# CLAUDE.md — ClawProjects

Dieses Verzeichnis enthaelt Henriks Programmierprojekte. Claude Code arbeitet hier als Code-Agent, gesteuert durch den OpenClaw-Orchestrator via Telegram.

## Sprache

- Code: Englisch
- Kommentare, Commits, Docs: Deutsch
- Kommunikation mit Henrik: Deutsch

## Workflow: Plan -> Review -> Execute -> Test

### Pflicht-Ablauf fuer jede Aenderung

1. **Plan erstellen**: Lies den relevanten Code, analysiere die Aufgabe, erstelle einen konkreten Plan mit:
   - Welche Dateien werden geaendert/erstellt
   - Was genau wird geaendert (kurze Beschreibung pro Datei)
   - Welche Abhaengigkeiten/Risiken bestehen
   - Geschaetzte Komplexitaet (klein/mittel/gross)

2. **Plan zurueckgeben**: Gib den Plan an den Orchestrator zurueck. Der Orchestrator zeigt ihn Henrik in Telegram. **Niemals ohne Freigabe ausfuehren.**

3. **Nach Freigabe umsetzen**: Erst nach Henriks OK die Aenderungen durchfuehren.

4. **Testen**: Nach jeder Umsetzung MUSS getestet werden (siehe Test-Pflicht).

5. **Commit + Push**: Nach erfolgreichem Test committen und auf Feature-Branch pushen.

### Ausnahmen

- Triviale Aenderungen (Tippfehler, Kommentare) duerfen ohne Plan umgesetzt werden, aber trotzdem testen.
- Reine Analyse-Aufgaben ("erklaere die Architektur") brauchen keinen Plan.

## Git-Konventionen

### Branches

- **Niemals direkt auf `main` committen oder pushen.**
- Feature-Branches: `ai/<beschreibung>` (z.B. `ai/fix-agent-pipeline`, `ai/add-dark-mode`)
- Branch vom aktuellen `main` erstellen: `git checkout -b ai/<name> main`
- Nach Fertigstellung: Push auf Remote, Henrik entscheidet ueber Merge.

### Commits

- Format: `typ(scope): beschreibung [ai-generated]`
- Typen: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`
- Beispiel: `feat(agents): add retry logic to watchdog agent [ai-generated]`
- Atomare Commits — ein Commit pro logische Aenderung.
- Commit-Message auf Deutsch.

### Auto-Push

- Nach jedem erfolgreichen Test-Durchlauf: `git push -u origin ai/<branch-name>`
- Nur Feature-Branches pushen, niemals `main`.

## Test-Pflicht

### Vor jedem Commit MUSS getestet werden:

1. **Bestehende Tests ausfuehren**: `npm test`, `pytest`, oder was das Projekt nutzt.
2. **Neue Tests schreiben**: Fuer jede neue Funktion oder Bugfix mindestens einen Test.
3. **Szenarien-Tests**: Verschiedene Eingaben und Randfaelle pruefen:
   - Happy Path (Normalfall)
   - Edge Cases (leere Eingaben, Grenzwerte, ungueltige Daten)
   - Error Cases (was passiert bei Fehlern, Timeouts, fehlenden Daten)
   - Integrations-Szenarien (Zusammenspiel mit anderen Komponenten)
4. **Manueller Smoke-Test**: Wenn moeglich, die Aenderung im laufenden System pruefen (z.B. Docker-Container starten, API-Endpunkt aufrufen).
5. **Ergebnis dokumentieren**: Test-Ergebnisse als Teil der Antwort an den Orchestrator zurueckgeben.

### Test-Ergebnis-Format

```
## Test-Ergebnisse
- Unit Tests: X bestanden, Y fehlgeschlagen
- Neue Tests: [Liste der neuen Tests]
- Szenarien getestet: [Liste der Szenarien]
- Bekannte Einschraenkungen: [falls vorhanden]
```

## Sicherheit

- Keine Secrets hardcoden. Env-Vars nutzen.
- Keine Ports unter 9000 oeffnen.
- Keine Aenderungen an Docker-Startup oder Cron.
- Kein `ANTHROPIC_API_KEY` setzen oder verwenden.
- Input-Validierung an Systemgrenzen.

## Projekt-spezifische Hinweise

Jedes Projekt kann eine eigene `CLAUDE.md` im Projektverzeichnis haben, die diese Regeln ergaenzt oder ueberschreibt. Projekt-spezifische Regeln haben Vorrang.
