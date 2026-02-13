from langchain_openai import ChatOpenAI
from langchain_core.messages import SystemMessage, HumanMessage

from ..config import get_settings
from ..industry import get_industry_config
from ..tools.database import get_industry_code
from ..tools.inventory import get_spares
from .state import AgentState


def procurement_node(state: AgentState) -> dict:
    run_id = state["run_id"]
    settings = get_settings()
    industry_code = state.get("industry_code") or get_industry_code(run_id)
    config = get_industry_config(industry_code)

    reports = state.get("reports") or []
    reorder_suggestions = state.get("reorder_suggestions") or []
    spares = get_spares()
    lang = state.get("language") or "de"
    system_prompt = config.procurement_system_prompt() + "\n" + config.language_instruction(lang)

    api_key = str(settings.openai_api_key or "")
    llm = ChatOpenAI(
        model=settings.llm_procurement,
        api_key=api_key,
        temperature=0,
    )
    suggestions_text = f"Nachbestellvorschläge (Lager-Agent): {reorder_suggestions[:5]}\n" if reorder_suggestions else ""
    prompt = f"Reports: {reports[:5]}\n{suggestions_text}Lagerbestand: {spares[:10]}\nKurz bewerten: Reicht der Bestand? Nachbestellung nötig?"
    try:
        resp = llm.invoke([
            SystemMessage(content=system_prompt),
            HumanMessage(content=prompt),
        ])
        text = resp.content if hasattr(resp, "content") else str(resp)
        return {"current_agent": "procurement", "messages": (state.get("messages") or []) + [{"role": "agent", "content": text[:500]}]}
    except Exception as e:
        return {"current_agent": "procurement", "messages": (state.get("messages") or []) + [{"role": "agent", "content": "Error: " + str(e)}]}
