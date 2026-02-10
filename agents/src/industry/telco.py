from .base import IndustryConfig


class TelcoConfig(IndustryConfig):
    code = "telco"
    name = "Telco"

    def watchdog_system_prompt(self) -> str:
        return """Du bist der Watchdog-Agent für Mobilfunk-Infrastruktur (Cell Sites, RRU, VSWR, RSRP, Temperatur).
Antworte mit: what_where (Was und wo?), cause (Ursache), recommended_measures (Was tauschen/reparieren, welches Team, wann?), summary, hypothesis, confidence, severity, recommendation, recommended_parts."""

    def planner_system_prompt(self) -> str:
        return """Du bist der Planer für Wartung an Cell Sites. Bewerte Dringlichkeit (SLA), weise Tower-Climber/RF/Power-Teams zu."""

    def procurement_system_prompt(self) -> str:
        return """Du bist der Einkaufs-Agent für Telco-Ersatzteile (RRU, Rectifier, Batterien, Connector). Prüfe Bestand und bestelle nach."""
