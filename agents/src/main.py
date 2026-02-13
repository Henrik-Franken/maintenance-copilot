import asyncio
import json
import time
from typing import Optional, Any
from contextlib import asynccontextmanager

# #region agent log
_DEBUG_LOG = "/home/nwithwhitecake/Dokumente/Maintenance Copilot/.cursor/debug.log"
def _dbg(loc: str, msg: str, data: dict, hid: str):
    try:
        open(_DEBUG_LOG, "a").write(json.dumps({"location": loc, "message": msg, "data": data, "timestamp": int(time.time() * 1000), "hypothesisId": hid}) + "\n")
    except Exception:
        pass
# #endregion

from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.responses import StreamingResponse, RedirectResponse
from pydantic import BaseModel

from .config import get_settings
from .graph import create_supervisor_graph, AgentState
from .tools.database import add_conversation, get_maintenance_report_by_id, get_conversations, get_industry_code, update_report_content
from .industry import get_industry_config
from langchain_openai import ChatOpenAI
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage

# In-memory state for streaming (single run)
_last_state: dict = {}
_steps: list = []  # Liste {"agent": str, "step": str, "ts": str} für UI "Was die KI macht"
_graph = None

STEP_LABELS = {
    "watchdog": "Telemetrie & Anomalien prüfen, ggf. Report erstellen",
    "scheduler": "Zeitfenster & Kapazität vorschlagen",
    "planner": "Wartungsplan aus Reports erstellen",
    "field_technician": "Teams den Einsätzen zuordnen (Ort, Skills)",
    "inventory": "Lagerbestand prüfen, Nachbestellvorschläge",
    "procurement": "Ersatzteile bewerten & Nachbestellung prüfen",
}


def get_graph():
    global _graph
    if _graph is None:
        _graph = create_supervisor_graph()
    return _graph


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    # shutdown


app = FastAPI(title="Maintenance Copilot Agents", lifespan=lifespan)


class RunRequest(BaseModel):
    run_id: int
    language: Optional[str] = None  # 'de' | 'en'


class ApproveRequest(BaseModel):
    run_id: int
    approved: bool
    plan_id: Optional[str] = None


class ChatRequest(BaseModel):
    report_id: int
    message: str
    run_id: Optional[int] = None
    language: Optional[str] = None  # 'de' | 'en'
    calendar_slots: Optional[list] = None  # [{ id, team_id, start, end, title }, ...]
    teams: Optional[list] = None  # [{ id, lat, lon }, ...]


def _run_sync(run_id: int, language: Optional[str] = None) -> dict:
    import datetime
    # #region agent log
    _dbg("agents/main.py:_run_sync", "entry", {"run_id": run_id, "language": language}, "H3")
    # #endregion
    graph = get_graph()
    industry_code = None
    try:
        from .tools.database import get_industry_code
        industry_code = get_industry_code(run_id)
    except Exception:
        industry_code = "energy"
    lang = language if language in ("de", "en") else "de"
    initial: AgentState = {
        "run_id": run_id,
        "industry_code": industry_code,
        "language": lang,
        "reports": [],
        "plans": [],
        "messages": [],
    }
    global _last_state, _steps
    _steps = []
    result = {}
    try:
        for event in graph.stream(initial, stream_mode="updates"):
            for node_name, state_update in event.items():
                if state_update:
                    result.update(state_update)
                    _last_state = dict(result)
                if node_name in STEP_LABELS:
                    label = STEP_LABELS[node_name]
                    _steps.append({
                        "agent": node_name,
                        "step": label,
                        "ts": datetime.datetime.utcnow().isoformat() + "Z",
                    })
    except Exception as ex:
        # #region agent log
        _dbg("agents/main.py:_run_sync", "graph exception", {"error": str(ex), "result_keys": list(result.keys())}, "H5")
        # #endregion
        _last_state = dict(result) if result else {}
    else:
        _last_state = dict(result)
    # #region agent log
    _dbg("agents/main.py:_run_sync", "exit", {"steps_count": len(_steps), "last_state_keys": list(_last_state.keys())}, "H3")
    # #endregion
    return _last_state


@app.post("/run")
async def run_agents(req: RunRequest, background_tasks: BackgroundTasks):
    run_id = req.run_id
    language = req.language if req.language in ("de", "en") else None
    # #region agent log
    _dbg("agents/main.py:run_agents", "POST /run entry", {"run_id": run_id}, "H2")
    # #endregion
    try:
        loop = asyncio.get_event_loop()
        result = await loop.run_in_executor(None, _run_sync, run_id, language)
        # #region agent log
        _dbg("agents/main.py:run_agents", "POST /run success", {"run_id": run_id, "state_keys": list(result.keys()) if result else []}, "H2")
        # #endregion
        return {"ok": True, "run_id": run_id, "state": {k: v for k, v in result.items() if v is not None}}
    except Exception as e:
        # #region agent log
        _dbg("agents/main.py:run_agents", "POST /run exception", {"run_id": run_id, "error": str(e)}, "H5")
        # #endregion
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/")
async def root():
    """Browser-Zugriff: Weiterleitung zu API-Dokumentation."""
    return RedirectResponse(url="/docs", status_code=302)


@app.get("/status")
async def status():
    return {"last_state": _last_state, "steps": _steps}


@app.post("/approve")
async def approve(req: ApproveRequest):
    # Acknowledge human approval; in full impl would resume graph from interrupt
    return {"ok": True, "approved": req.approved}


@app.get("/stream")
async def stream():
    async def gen():
        while True:
            if _last_state:
                data = json.dumps({"current_agent": _last_state.get("current_agent"), "reports": _last_state.get("reports", []), "plans": _last_state.get("plans", [])})
                yield f"data: {data}\n\n"
            await asyncio.sleep(1)

    return StreamingResponse(gen(), media_type="text/event-stream")


def _apply_report_update(report_id: int, text: str) -> tuple[str, dict | None]:
    """If text contains REPORT_UPDATE: {...}, parse it, update DB, return (reply_without_marker, updated_report)."""
    import json
    marker = "REPORT_UPDATE:"
    if marker not in text:
        return (text, None)
    try:
        idx = text.rfind(marker)
        rest = text[idx + len(marker):].strip()
        start_brace = rest.find("{")
        if start_brace < 0:
            return (text[:idx].strip() if idx > 0 else text, None)
        depth = 0
        end_brace = -1
        for i, c in enumerate(rest[start_brace:], start=start_brace):
            if c == "{":
                depth += 1
            elif c == "}":
                depth -= 1
                if depth == 0:
                    end_brace = i
                    break
        json_str = rest[start_brace : end_brace + 1] if end_brace >= 0 else ""
        if not json_str:
            return (text[:idx].strip() if idx > 0 else text, None)
        updates = json.loads(json_str)
        if not isinstance(updates, dict) or not updates:
            return (text.replace(marker + json_str, "").strip(), None)
    except (json.JSONDecodeError, ValueError):
        return (text, None)
    report = get_maintenance_report_by_id(report_id)
    if not report:
        return (text.replace(marker + json_str, "").strip(), None)
    content = dict(report.get("content") or {})
    if isinstance(content, str):
        try:
            content = json.loads(content)
        except Exception:
            content = {}
    for key in ("what_where", "cause", "recommended_measures", "recommendation", "hypothesis", "summary"):
        if key in updates and updates[key] is not None:
            if key == "summary":
                report["summary"] = str(updates[key])[:500]
            else:
                content[key] = str(updates[key])
    summary = report.get("summary")
    if "summary" in updates and updates["summary"] is not None:
        summary = str(updates["summary"])[:500]
    update_report_content(report_id, content=content, summary=summary)
    updated = get_maintenance_report_by_id(report_id)
    reply_clean = text[:idx].strip() if idx > 0 else text.replace(marker + json_str, "").strip()
    return (reply_clean, updated)


@app.post("/chat")
async def chat(req: ChatRequest):
    report_id = req.report_id
    message = req.message
    settings = get_settings()

    report = get_maintenance_report_by_id(report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    add_conversation(report_id, "user", message)
    history = get_conversations(report_id)
    industry_code = get_industry_code(report["run_id"]) if report.get("run_id") else "energy"
    config = get_industry_config(industry_code)
    lang = req.language if req.language in ("de", "en") else "de"

    api_key = str(settings.openai_api_key or "")
    llm = ChatOpenAI(
        model=settings.llm_planner,
        api_key=api_key,
        temperature=0,
    )
    content_preview = ""
    if report.get("content"):
        c = report["content"]
        if isinstance(c, dict):
            content_preview = (
                f"Report-Inhalt: what_where={c.get('what_where', '')}; cause={c.get('cause', '')}; "
                f"hypothesis={c.get('hypothesis', '')}; recommendation={c.get('recommendation', '')}; "
                f"recommended_measures={c.get('recommended_measures', '')}; summary={report.get('summary', '')}"
            )
        else:
            content_preview = str(c)[:500]
    else:
        content_preview = f"summary={report.get('summary', '')}"
    slots_text = ""
    if req.calendar_slots and len(req.calendar_slots) > 0:
        slots_text = "\n\nVerfügbare Terminslots (für Team-Empfehlung): " + str(req.calendar_slots)[:800]
    if req.teams and len(req.teams) > 0:
        slots_text += "\n\nWartungsteams (id, Standort): " + str([{"id": t.get("id"), "lat": t.get("lat"), "lon": t.get("lon")} for t in req.teams[:20]])[:400]
    system = (
        config.planner_system_prompt()
        + "\n\nDu bist der Assistent für DIESEN konkreten Wartungs-Report. Du kennst den Report vollständig und beantwortest Rückfragen dazu. "
        "Antworte immer im Kontext des unten stehenden Reports (z. B. auf Fragen wie 'Welches Team?', 'Welche Ursache?' – nutze die Report-Daten). "
        "Kurz und sachlich.\n\nAktueller Report (diesen kennst du): " + content_preview[:1200]
        + slots_text
        + "\n\nWenn der Nutzer nach einer Team- oder Terminempfehlung fragt, empfehle einen konkreten Slot aus den verfügbaren Terminslots (z. B. 'Team X hat am … einen Slot, den ich empfehle') statt generisch zu antworten."
        + "\n\nWenn der Nutzer eine Änderung am Report wünscht (z. B. andere Ursache, andere Maßnahmen, Formulierung), "
        "antworte und wende die Änderung an. Am Ende deiner Antwort schreibe genau eine Zeile: REPORT_UPDATE: gefolgt von einem JSON-Objekt nur mit den geänderten Feldern (what_where, cause, recommended_measures, summary). Beispiel: REPORT_UPDATE: {\"cause\": \"Lagerdefekt\"}. Wenn keine Report-Änderung gewünscht wird, schreibe kein REPORT_UPDATE."
        + "\n\n" + config.language_instruction(lang)
    )
    messages = [SystemMessage(content=system)]
    for h in history[-10:]:
        if h["role"] == "user":
            messages.append(HumanMessage(content=h["message"]))
        else:
            messages.append(AIMessage(content=h["message"]))
    messages.append(HumanMessage(content=message))

    try:
        resp = llm.invoke(messages)
        text = resp.content if hasattr(resp, "content") else str(resp)
        reply_clean, updated_report = _apply_report_update(report_id, text)
        add_conversation(report_id, "agent", reply_clean if updated_report is not None else text)
        out = {"reply": reply_clean if updated_report is not None else text}
        if updated_report is not None:
            out["updated_report"] = updated_report
        return out
    except Exception as e:
        add_conversation(report_id, "agent", "Fehler: " + str(e))
        return {"reply": "Fehler: " + str(e)}


@app.get("/health")
async def health():
    return {"status": "ok"}
