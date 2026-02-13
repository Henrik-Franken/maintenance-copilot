# Scheduler Agent
from langchain_openai import ChatOpenAI
from langchain_core.messages import SystemMessage, HumanMessage
from ..config import get_settings
from ..industry import get_industry_config
from ..tools.database import get_industry_code
from ..tools.scheduling import get_teams, get_calendar_entries
from .state import AgentState

def scheduler_node(state: AgentState) -> dict:
    run_id = state["run_id"]
    settings = get_settings()
    industry_code = state.get("industry_code") or get_industry_code(run_id)
    config = get_industry_config(industry_code)
    reports = list(state.get("reports") or [])
    if not reports:
        return {"current_agent": "scheduler", "suggested_slots": []}
    teams = get_teams(run_id)
    calendar = get_calendar_entries(run_id)
    lang = state.get("language") or "de"
    system_prompt = config.scheduler_system_prompt() + "\n" + config.language_instruction(lang)
    llm = ChatOpenAI(model=settings.llm_planner, api_key=str(settings.openai_api_key or ""), temperature=0)
    reports_preview = [{"id": r.get("id"), "summary": (r.get("summary") or "")[:150]} for r in reports[:5]]
    prompt = "Reports: " + str(reports_preview) + "\nTeams: " + str(teams[:10]) + "\nKalender: " + str(calendar[:15]) + "\nSchlage pro Report 1-2 Zeitfenster vor."
    try:
        resp = llm.invoke([SystemMessage(content=system_prompt), HumanMessage(content=prompt)])
        text = resp.content if hasattr(resp, "content") else str(resp)
        suggested_slots = [{"raw": text[:800]}]
    except Exception as e:
        suggested_slots = [{"error": str(e)}]
    return {"current_agent": "scheduler", "suggested_slots": suggested_slots}
