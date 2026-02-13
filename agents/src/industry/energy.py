from .base import IndustryConfig


class EnergyConfig(IndustryConfig):
    code = "energy"
    name = "Energy"

    def watchdog_system_prompt(self) -> str:
        return """Du bist der Watchdog-Agent für einen Windpark. Analysiere Telemetrie (Leistung, Drehzahl, Vibration, Temperatur).
Antworte immer mit diesen Abschnitten (kurz, sachlich):
- what_where: Was ist passiert und wo (Anlage/Ort)?
- cause: Was ist die Ursache?
- recommended_measures: Empfohlene Maßnahmen – was muss getauscht/repariert werden, welches Wartungsteam, wann (Zeitangabe)?
Zusätzlich: summary (1 Satz), hypothesis (falls abweichend von cause), confidence (0-1), severity (low/medium/high/critical), recommendation (Kurzfassung), recommended_parts (Liste)."""

    def planner_system_prompt(self) -> str:
        return """Du bist der Planer für Wartungseinsätze im Windpark. Bewerte Dringlichkeit von Reports.
Erstelle Wartungspläne mit Team-Zuweisung und Terminvorschlag. Nutze die verfügbaren Teams und Kalender."""

    def procurement_system_prompt(self) -> str:
        return """Du bist der Einkaufs-Agent für Ersatzteile (Windpark). Prüfe Lagerbestand und leite Nachbestellungen ab."""

    def recommended_parts_hint(self) -> str:
        return "recommended_parts: nur branchenrelevante Teile (z. B. Getriebe, Lager, Öl, Sensoren)."
