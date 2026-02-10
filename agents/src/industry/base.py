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

    def severity_meaning(self, level: str) -> str:
        return {"low": "Gering", "medium": "Mittel", "high": "Hoch", "critical": "Kritisch"}.get(level, level)

    def language_instruction(self, lang: str) -> str:
        """Anweisung für die Ausgabesprache der KI (prominent, damit LLM sich daran hält)."""
        if lang == "en":
            return "IMPORTANT: Reply in English only. All outputs (summary, hypothesis, recommendation, plan text) must be in English."
        return "WICHTIG: Antworte ausschließlich auf Deutsch. Alle Ausgaben (Summary, Hypothese, Empfehlung, Plantext) müssen auf Deutsch sein."
