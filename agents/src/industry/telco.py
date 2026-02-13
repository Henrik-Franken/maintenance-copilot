from typing import List, Any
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

    def recommended_parts_hint(self) -> str:
        return "recommended_parts: nur Telco-relevante Teile (z. B. RRU, Rectifier, Batterie, Connector, Kabel). Keine Windpark-Teile wie Getriebe."

    def filter_recommended_parts(self, parts: List[Any]) -> List[Any]:
        """Telco: Windpark-spezifische Teile (Getriebe/Gearbox) aus der Liste entfernen."""
        if not parts:
            return []
        out = []
        for p in parts:
            s = (p or "").strip().lower()
            if not s:
                continue
            if any(ex in s for ex in ("gearbox", "getriebe")):
                continue
            out.append(p)
        return out
