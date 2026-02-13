from abc import ABC, abstractmethod
from typing import List, Any


class IndustryConfig(ABC):
    code: str
    name: str

    @abstractmethod
    def watchdog_system_prompt(self) -> str:
        pass

    @abstractmethod
    def planner_system_prompt(self) -> str:
        pass

    @abstractmethod
    def procurement_system_prompt(self) -> str:
        pass

    def scheduler_system_prompt(self) -> str:
        """Scheduler/Kapazitäts-Agent: Zeitfenster vorschlagen."""
        return "Du bist der Scheduler-Agent. Gegeben Reports, Teams und Kalender: Schlage pro Report 1–2 konkrete Zeitfenster vor (Datum, Uhrzeit, Team-ID). Kurz begründen."

    def inventory_system_prompt(self) -> str:
        """Lager-Agent: Bestand prüfen, Nachbestellvorschläge."""
        return "Du bist der Lager-Agent. Vergleiche empfohlene Ersatzteile aus den Reports mit dem Lagerbestand. Welche Teile fehlen? Welche Menge nachbestellen? Kurz begründen."

    def field_technician_system_prompt(self) -> str:
        """Field-Technician-Agent: Team ↔ Einsatz zuordnen."""
        return "Du bist der Field-Technician-Agent. Ordne jedem Wartungseinsatz ein Team zu (Standort, Skills, Mobilität). Kurz begründen (Distanz, Skill-Match)."

    def severity_meaning(self, level: str) -> str:
        return {"low": "Gering", "medium": "Mittel", "high": "Hoch", "critical": "Kritisch"}.get(level, level)

    def language_instruction(self, lang: str) -> str:
        """Anweisung für die Ausgabesprache der KI (prominent, damit LLM sich daran hält)."""
        if lang == "en":
            return "IMPORTANT: Reply in English only. All outputs (summary, hypothesis, recommendation, plan text) must be in English."
        return "WICHTIG: Antworte ausschließlich auf Deutsch. Alle Ausgaben (Summary, Hypothese, Empfehlung, Plantext) müssen auf Deutsch sein."

    def recommended_parts_hint(self) -> str:
        """Branchenspezifische Beispiele für recommended_parts (für Watchdog-Prompt)."""
        return ""

    def filter_recommended_parts(self, parts: List[Any]) -> List[Any]:
        """Branchenspezifisch: unpassende Teile aus recommended_parts entfernen (z. B. Telco ohne Getriebe)."""
        return list(parts) if parts else []
