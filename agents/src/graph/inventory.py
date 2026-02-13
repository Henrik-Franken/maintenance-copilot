"""Lager-Agent (Inventory): Bestand prüfen, Nachbestellvorschläge."""
from langchain_openai import ChatOpenAI
from langchain_core.messages import SystemMessage, HumanMessage

from ..config import get_settings
from ..industry import get_industry_config
from ..tools.database import get_industry_code
from ..tools.inventory import get_spares
from .state import AgentState


def inventory_node(state: AgentState) -> dict:
    run_id = state["run_id"]
    settings = get_settings()
    industry_code = state.get("industry_code") or get_industry_code(run_id)
    config = get_industry_config(industry_code)

    reports = state.get("reports") or []
    spares = get_spares()
    lang = state.get("language") or "de"
    system_prompt = config.inventory_system_prompt() + "\n" + config.language_instruction(lang)
    api_key = str(settings.openai_api_key or "")
    llm = ChatOpenAI(model=settings.llm_procurement, api_key=api_key, temperature=0)

    reports_with_parts = [{"id": r.get("id"), "recommended_parts": r.get("recommended_parts") or []} for r in reports[:10]]
    prompt = f"Reports (empfohlene Teile): {reports_with_parts}\nLager: {spares[:15]}\nWelche Teile fehlen? Nachbestellung? Kurz."
    try:
        resp = llm.invoke([SystemMessage(content=system_prompt), HumanMessage(content=prompt)])
        text = resp.content if hasattr(resp, "content") else str(resp)
        reorder_suggestions = [{"raw": text[:800]}]
    except Exception as e:
        reorder_suggestions = [{"error": str(e)}]
    return {"current_agent": "inventory", "reorder_suggestions": reorder_suggestions}
