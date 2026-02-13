from typing import Any
from langchain_openai import ChatOpenAI
from langchain_core.messages import SystemMessage, HumanMessage

from ..config import get_settings
from ..industry import get_industry_config
from ..tools.database import get_industry_code, insert_report
from ..tools.telemetry import get_latest_telemetry, get_run_states, get_anomaly_events
from .state import AgentState


NO_MAINTENANCE_PHRASES = (
    "keine anomalien",
    "no anomalies",
    "keine wartung",
    "no maintenance",
    "keine wartung nötig",
    "keine wartung erforderlich",
    "nicht erforderlich",
    "not required",
    "hypothese: keine",
    "hypothesis: none",
    "nichts zu reparieren",
    "nothing to repair",
    "es wurden keine anomalien festgestellt",
    "no anomalies were detected",
    "keine anomalien festgestellt",
    "keine anomalie",
    "no anomaly",
)


def _should_skip_report(parsed: dict, text: str) -> bool:
    """True wenn der Inhalt 'kein Handlungsbedarf' signalisiert – dann keinen Report anlegen."""
    summary = (parsed.get("summary") or "") + (text[:500] if text else "")
    combined = (summary + " " + (text or "")).lower()
    return any(p in combined for p in NO_MAINTENANCE_PHRASES)


def _parse_llm_report(text: str) -> dict:
    import re
    out = {
        "summary": text[:200],
        "hypothesis": "",
        "confidence": 0.5,
        "severity": "medium",
        "recommendation": "",
        "recommended_parts": [],
        "what_where": "",
        "cause": "",
        "recommended_measures": "",
    }
    lines = text.split("\n")
    for i, line in enumerate(lines):
        lower = line.lower()
        if "confidence" in lower:
            m = re.search(r"0?\.\d+", line)
            if m:
                out["confidence"] = float(m.group())
        if "severity" in lower:
            for s in ("critical", "high", "medium", "low"):
                if s in lower:
                    out["severity"] = s
                    break
        if "hypothesis" in lower or "hypothese" in lower:
            out["hypothesis"] = line.split(":", 1)[-1].strip() or out["hypothesis"]
        if "recommendation" in lower or "empfehlung" in lower:
            out["recommendation"] = line.split(":", 1)[-1].strip() or out["recommendation"]
        if "what_where" in lower or "was und wo" in lower or "was ist passiert" in lower:
            out["what_where"] = line.split(":", 1)[-1].strip() or out["what_where"]
        if "cause" in lower or "ursache" in lower:
            out["cause"] = line.split(":", 1)[-1].strip() or out["cause"]
        if "recommended_measures" in lower or "maßnahmen" in lower or "massnahmen" in lower:
            out["recommended_measures"] = line.split(":", 1)[-1].strip() or out["recommended_measures"]
    if not out["what_where"] and out["summary"]:
        out["what_where"] = out["summary"]
    if not out["cause"] and out["hypothesis"]:
        out["cause"] = out["hypothesis"]
    if not out["recommended_measures"] and out["recommendation"]:
        out["recommended_measures"] = out["recommendation"]
    return out


def watchdog_node(state: AgentState) -> dict:
    run_id = state["run_id"]
    settings = get_settings()
    industry_code = state.get("industry_code") or get_industry_code(run_id)
    config = get_industry_config(industry_code)

    telemetry = get_latest_telemetry(run_id, limit=50)
    run_states = get_run_states(run_id)
    anomalies = get_anomaly_events(run_id, unresolved_only=True)

    reports = list(state.get("reports") or [])

    api_key = str(settings.openai_api_key or "")

    # Keine akuten Anomalien/Faults: optional einen niedrig priorisierten Report „Vorrausschauende Wartung“
    if not anomalies and not any(s.get("mode") == "fault" for s in run_states):
        try:
            llm = ChatOpenAI(model=settings.llm_watchdog, api_key=api_key, temperature=0)
            prompt = (
                "Telemetrie (Auszug): " + str(telemetry[:5])[:800]
                + "\nRun-States: " + str(run_states)[:400]
                + "\n\nGibt es Hinweise auf vorrausschauende Wartung (Trends, Verschleiß, vorbeugende Maßnahmen)? "
                "Antworte in 1–2 Sätzen. Wenn nichts relevant: antworte nur mit 'Nein'."
            )
            resp = llm.invoke([HumanMessage(content=prompt)])
            text = resp.content if hasattr(resp, "content") else str(resp)
            text_stripped = (text or "").strip().lower()
            if not text or text_stripped[:50].strip() == "nein":
                return {"current_agent": "watchdog", "reports": reports}
            if _should_skip_report({"summary": text[:200]}, text):
                return {"current_agent": "watchdog", "reports": reports}
            # Nur Report, wenn explizit etwas empfohlen wird
            predictive_trigger = (
                "empfehlung", "vorbeugend", "trend", "verschleiß", "wartung empfohlen",
                "recommendation", "preventive", "trend", "wear", "recommended",
            )
            if not any(t in text_stripped for t in predictive_trigger):
                return {"current_agent": "watchdog", "reports": reports}
            parsed = _parse_llm_report(text)
            if float(parsed.get("confidence", 0.4)) <= 0.3:
                return {"current_agent": "watchdog", "reports": reports}
            raw_parts = parsed.get("recommended_parts") or []
            filtered_parts = getattr(config, "filter_recommended_parts", lambda x: x)(raw_parts)
            parsed["recommended_parts"] = filtered_parts
            report_id = insert_report(
                run_id=run_id,
                device_id=None,
                severity="low",
                confidence=parsed.get("confidence", 0.4),
                content={"raw": text, **parsed, "report_type": "predictive"},
                summary=parsed.get("summary", text[:300]),
                recommended_parts=filtered_parts,
            )
            reports.append({"id": report_id, "summary": parsed.get("summary"), "severity": "low"})
        except Exception:
            pass
        return {"current_agent": "watchdog", "reports": reports}

    # Akute Anomalien/Faults: normaler Report
    lang = state.get("language") or "de"
    system_prompt = config.watchdog_system_prompt() + "\n" + config.language_instruction(lang)
    llm = ChatOpenAI(model=settings.llm_watchdog, api_key=api_key, temperature=0)
    prompt = config.watchdog_system_prompt() + "\n\nTelemetrie (Auszug): " + str(telemetry[:5])[:1500]
    prompt += "\n\nRun-States: " + str(run_states)[:800]
    prompt += "\n\nAnomalie-Events: " + str(anomalies)[:800]
    prompt += "\n\nErstelle einen Report mit: what_where (Was und wo?), cause (Ursache), recommended_measures (Was tauschen/reparieren, welches Team, wann?), summary, hypothesis, confidence, severity, recommendation, recommended_parts."
    parts_hint = getattr(config, "recommended_parts_hint", lambda: "")()
    if parts_hint:
        prompt += "\n" + parts_hint

    try:
        resp = llm.invoke([SystemMessage(content=system_prompt), HumanMessage(content=prompt)])
        text = resp.content if hasattr(resp, "content") else str(resp)
        parsed = _parse_llm_report(text)
        if _should_skip_report(parsed, text):
            return {"current_agent": "watchdog", "reports": reports}
        confidence = parsed.get("confidence", 0.5)
        if confidence is not None and float(confidence) <= 0:
            return {"current_agent": "watchdog", "reports": reports}
        raw_parts = parsed.get("recommended_parts") or []
        filtered_parts = getattr(config, "filter_recommended_parts", lambda x: x)(raw_parts)
        parsed["recommended_parts"] = filtered_parts
        device_id = anomalies[0]["device_id"] if anomalies else None
        report_id = insert_report(
            run_id=run_id,
            device_id=device_id,
            severity=parsed.get("severity", "medium"),
            confidence=confidence,
            content={"raw": text, **parsed},
            summary=parsed.get("summary", text[:300]),
            recommended_parts=filtered_parts,
        )
        reports.append({"id": report_id, "summary": parsed.get("summary"), "severity": parsed.get("severity")})
    except Exception as e:
        reports.append({"error": str(e)})

    return {"current_agent": "watchdog", "reports": reports}
