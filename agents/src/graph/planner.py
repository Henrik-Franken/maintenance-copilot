from typing import Any
from langchain_openai import ChatOpenAI
from langchain_core.messages import SystemMessage, HumanMessage

from ..config import get_settings
from ..industry import get_industry_config
from ..tools.database import get_pending_reports, get_industry_code
from ..tools.scheduling import get_teams, get_calendar_entries
from .state import AgentState


def planner_node(state: AgentState) -> dict:
    run_id = state["run_id"]
    settings = get_settings()
    industry_code = state.get("industry_code") or get_industry_code(run_id)
    config = get_industry_config(industry_code)

    pending = get_pending_reports(run_id)
    plans = list(state.get("plans") or [])

    if not pending:
        return {"current_agent": "planner", "plans": plans}

    suggested_slots = state.get("suggested_slots") or []
    teams = get_teams(run_id)
    calendar = get_calendar_entries(run_id)

    lang = state.get("language") or "de"
    system_prompt = config.planner_system_prompt() + "\n" + config.language_instruction(lang)
    api_key = str(settings.openai_api_key or "")
    llm = ChatOpenAI(
        model=settings.llm_planner,
        api_key=api_key,
        temperature=0,
    )
    slots_text = f"Vorgeschlagene Zeitfenster (Scheduler): {suggested_slots[:10]}\n" if suggested_slots else ""
    prompt = f"Reports: {pending[:3]}\n{slots_text}Teams: {teams[:5]}\nKalender: {calendar[:5]}\nErstelle einen Wartungsplan (Team, Termin, Kurzbeschreibung)."
    try:
        resp = llm.invoke([
            SystemMessage(content=system_prompt),
            HumanMessage(content=prompt),
        ])
        text = resp.content if hasattr(resp, "content") else str(resp)
        plans.append({"report_ids": [r["id"] for r in pending[:3]], "plan_text": text[:500]})
    except Exception as e:
        plans.append({"error": str(e)})

    need_approval = any(
        r.get("severity") in ("critical", "high") for r in pending
    )
    if need_approval:
        return {
            "current_agent": "planner",
            "plans": plans,
            "pending_approval": {"run_id": run_id, "plans": plans[-1:] if plans else []},
        }
    return {"current_agent": "planner", "plans": plans}
