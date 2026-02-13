"""Field-Technician-Agent: Ordnet Teams den Einsätzen/Standorten zu (Distanz, Skills, Mobilität)."""
from langchain_openai import ChatOpenAI
from langchain_core.messages import SystemMessage, HumanMessage

from ..config import get_settings
from ..industry import get_industry_config
from ..tools.database import get_industry_code
from ..tools.scheduling import get_teams, get_devices_with_locations
from .state import AgentState


def field_technician_node(state: AgentState) -> dict:
    run_id = state["run_id"]
    settings = get_settings()
    industry_code = state.get("industry_code") or get_industry_code(run_id)
    config = get_industry_config(industry_code)

    plans = list(state.get("plans") or [])
    suggested_slots = state.get("suggested_slots") or []
    teams = get_teams(run_id)
    devices = get_devices_with_locations(run_id)

    lang = state.get("language") or "de"
    system_prompt = config.field_technician_system_prompt() + "\n" + config.language_instruction(lang)
    api_key = str(settings.openai_api_key or "")
    llm = ChatOpenAI(
        model=getattr(settings, "llm_planner", settings.llm_watchdog),
        api_key=api_key,
        temperature=0,
    )

    prompt = (
        f"Wartungspläne: {plans[:5]}\n"
        f"Vorgeschlagene Slots: {suggested_slots[:5]}\n"
        f"Teams (id, lat, lon, Skills): {teams[:10]}\n"
        f"Geräte/Standorte (id, name, lat, lon): {devices[:15]}\n\n"
        "Ordne jedem Einsatz ein Team zu (Team-ID → Report/Plan/Gerät). Kurz begründen (Distanz, Skill-Match)."
    )
    try:
        resp = llm.invoke([
            SystemMessage(content=system_prompt),
            HumanMessage(content=prompt),
        ])
        text = resp.content if hasattr(resp, "content") else str(resp)
        assignments = [{"raw": text[:800]}]
    except Exception as e:
        assignments = [{"error": str(e)}]

    return {"current_agent": "field_technician", "assignments": assignments}
