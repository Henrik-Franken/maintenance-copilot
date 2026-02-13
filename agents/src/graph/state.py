from typing import TypedDict, Optional, Any, List


class AgentState(TypedDict, total=False):
    run_id: int
    industry_code: str
    language: str  # 'de' | 'en' für KI-Antworten
    current_agent: str
    reports: List[Any]
    plans: List[Any]
    messages: List[dict]
    pending_approval: Optional[dict]
    trace_id: Optional[str]
    suggested_slots: Optional[List[Any]]  # Scheduler: Zeitfenster pro Report
    assignments: Optional[List[Any]]      # Field Technician: Team ↔ Einsatz
    reorder_suggestions: Optional[List[Any]]  # Inventory: Nachbestellvorschläge
