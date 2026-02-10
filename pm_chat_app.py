import os
import json
import uuid
import requests
import datetime as dt
from datetime import datetime, timedelta, time, date, timezone
from zoneinfo import ZoneInfo
import html as _html
import streamlit as st

# =========================
# Config
# =========================
st.set_page_config(page_title="Predictive Maintenance Agent", page_icon="PM", layout="wide")

AGENT_ENDPOINT     = "https://hfdetecon.app.n8n.cloud/webhook/showcase"                 # AI GET
APPROVAL_WEBHOOK   = "https://hfdetecon.app.n8n.cloud/webhook/maintenance-decision"     # Decision GET
CHAT_ENDPOINT      = "https://hfdetecon.app.n8n.cloud/webhook/chatwithyourdata"         # Chat GET
VERIFY_SSL         = True
HTTP_TIMEOUT       = 90

MAP_WIDTH  = 720
MAP_HEIGHT = 560
MAP_DEFAULT_CENTER = (51.1657, 10.4515)
MAP_DEFAULT_ZOOM   = 6
# weniger aggressiv: nur leichtes Zoom nach Auswahl (ca. +2 bis +3 Stufen)
MAP_ZOOM_ON_SELECT = 11

LOCAL_ICS_FILES = {
    "Alpha":  "Alpha.ics",
    "Bravo":  "Bravo.ics",
    "Charlie":"Charlie.ics",
}
TEAM_KEYS = list(LOCAL_ICS_FILES.keys())
TZ_UTC = ZoneInfo("UTC")
TZ_LOCAL = ZoneInfo("Europe/Berlin")

# =========================
# Debug helpers
# =========================
def _init_debug():
    st.session_state.setdefault("_debug_logs", [])
def _now_utc_iso():
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
def dbg(msg: str):
    ts = _now_utc_iso()
    line = f"[{ts}] {msg}"
    print(line)
    st.session_state._debug_logs.append(line)

_init_debug()

# =========================
# Helpers
# =========================
def normalize_team_id(team_in: str) -> str:
    if not team_in:
        return TEAM_KEYS[0]
    t = team_in.strip().lower()
    for k in TEAM_KEYS:
        if k.lower() == t:
            return k
    return TEAM_KEYS[0]

def to_aware_utc(dtobj: datetime) -> datetime:
    if dtobj is None:
        return None
    if dtobj.tzinfo is None:
        dtobj = dtobj.replace(tzinfo=TZ_LOCAL)
    return dtobj.astimezone(TZ_UTC)

def _safe_str_or_empty(val):
    if val is None:
        return ""
    s = str(val).strip()
    if s.lower() in ("none", "null", "nan"):
        return ""
    return s

def fmt_hhmm(dtobj: datetime) -> str:
    try:
        return dtobj.strftime("%H:%M")
    except Exception:
        return str(dtobj)

def prettify_agent_text(text: str) -> str:
    if not text:
        return ""
    s = text.strip()
    if s.startswith("{") and s.endswith("}"):
        try:
            j = json.loads(s)
            for k in ("output","message","text","reply","result"):
                v = j.get(k)
                if isinstance(v, str) and v.strip():
                    return v.strip()
            return json.dumps(j, ensure_ascii=False, indent=2)
        except Exception:
            return s
    return s

# =========================
# File helpers
# =========================
def _safe_load_json(path: str):
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None

def get_team_points():
    data = _safe_load_json("teams.json")
    pts = []
    if isinstance(data, dict) and isinstance(data.get("teams"), list):
        data = data["teams"]
    elif isinstance(data, dict):
        data = [{"name": k, **v} for k, v in data.items() if isinstance(v, dict)]
    if isinstance(data, list):
        for t in data:
            lat, lon = t.get("lat"), t.get("lon")
            name = t.get("name") or t.get("id") or "Team"
            if lat and lon:
                pts.append({"name": name, "lat": lat, "lon": lon})
    return pts

def get_turbine_points():
    data = _safe_load_json("turbines_meta.json")
    pts = []
    if isinstance(data, dict) and isinstance(data.get("turbines"), list):
        data = data["turbines"]
    elif isinstance(data, dict):
        data = [{"id": k, **v} for k, v in data.items() if isinstance(v, dict)]
    if isinstance(data, list):
        for t in data:
            lat, lon = t.get("lat"), t.get("lon")
            tid = t.get("id") or t.get("name") or "Turbine"
            if lat and lon:
                pts.append({"id": tid, "lat": lat, "lon": lon})
    return pts

# =========================
# Network
# =========================
def _bool_to_lower_str(v):
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, str):
        s = v.strip().lower()
        if s in ("true", "1", "yes", "ja"): return "true"
        if s in ("false", "0", "no", "nein"): return "false"
    return v

def _normalize_params(params: dict) -> dict:
    return {k: _bool_to_lower_str(v) for k, v in params.items()}

def call_agent(payload: dict):
    try:
        dbg(f"call_agent: endpoint={AGENT_ENDPOINT} payload={payload}")
        params = _normalize_params(payload)
        res = requests.get(AGENT_ENDPOINT, params=params, timeout=HTTP_TIMEOUT, verify=VERIFY_SSL)
        dbg(f"call_agent: status={res.status_code} len={len(res.text)}")
        ok = 200 <= res.status_code < 300
        parsed = None
        text = ""
        try:
            parsed = res.json()
            dbg(f"call_agent: json-keys={list(parsed.keys()) if isinstance(parsed, dict) else 'list'}")
            text = (
                (parsed.get("reply") if isinstance(parsed, dict) else None) or
                (parsed.get("message") if isinstance(parsed, dict) else None) or
                (parsed.get("text") if isinstance(parsed, dict) else None) or
                res.text
            )
        except Exception as e:
            dbg(f"call_agent: json-parse-error {e}")
            text = res.text
        return ok, parsed, text
    except Exception as e:
        dbg(f"call_agent: exception {e}")
        return False, None, f"Send error: {e}"

def _extract_output_dict(json_obj):
    try:
        if isinstance(json_obj, dict) and isinstance(json_obj.get("output"), dict):
            dbg("_extract_output_dict: direct output dict detected")
            return json_obj["output"]
        items = json_obj if isinstance(json_obj, list) else [json_obj]
        dbg(f"_extract_output_dict: items={len(items)}")
        for it in items:
            if not isinstance(it, dict):
                continue
            action = str(it.get("action","")).strip().lower()
            if action and action != "parse":
                continue
            resp = it.get("response")
            if isinstance(resp, dict) and isinstance(resp.get("output"), dict):
                dbg("_extract_output_dict: found response.output")
                return resp["output"]
    except Exception as e:
        dbg(f"_extract_output_dict: exception {e}")
    return None

def _try_parse_standard_appointment(json_obj):
    try:
        output = _extract_output_dict(json_obj)
        if not isinstance(output, dict):
            dbg("_try_parse_standard_appointment: no output dict")
            return None

        team_id = normalize_team_id(_safe_str_or_empty(output.get("team_id")))
        title = _safe_str_or_empty(output.get("title")) or "Maintenance job"
        location = _safe_str_or_empty(output.get("location"))
        description = _safe_str_or_empty(output.get("description"))
        start_utc = _safe_str_or_empty(output.get("start_utc"))
        end_utc = _safe_str_or_empty(output.get("end_utc"))
        uid = _safe_str_or_empty(output.get("idempotency_key"))

        if not start_utc:
            dbg("_try_parse_standard_appointment: missing start_utc")
            return None

        start_dt = datetime.fromisoformat(start_utc.replace("Z", "+00:00")).astimezone(TZ_UTC)
        end_dt = (
            datetime.fromisoformat(end_utc.replace("Z", "+00:00")).astimezone(TZ_UTC)
            if end_utc else start_dt + timedelta(minutes=60)
        )
        if not uid:
            uid = f"uid-{team_id}-{start_dt.strftime('%Y%m%dT%H%M%SZ')}"

        dbg(f"_try_parse_standard_appointment: OK team={team_id} start={start_dt} end={end_dt} uid={uid}")
        return {
            "team": team_id,
            "uid": uid,
            "start": start_dt,
            "end": end_dt,
            "summary": title,
            "location": location,
            "category": "job",
            "description": description,
        }
    except Exception as e:
        dbg(f"_try_parse_standard_appointment: exception {e}")
        return None

def call_approval_webhook(params: dict):
    try:
        dbg(f"call_approval_webhook: endpoint={APPROVAL_WEBHOOK} params={params}")
        q = _normalize_params(params)
        res = requests.get(APPROVAL_WEBHOOK, params=q, timeout=90, verify=VERIFY_SSL)
        dbg(f"call_approval_webhook: status={res.status_code} body_preview={res.text[:300]}")
        ok = 200 <= res.status_code < 300
        event_obj = None
        msg = f"Decision webhook responded with {res.status_code}"
        if ok:
            try:
                j = res.json()
                dbg(f"call_approval_webhook: json type={type(j).__name__}")
                parsed_evt = _try_parse_standard_appointment(j)
                if parsed_evt:
                    event_obj = parsed_evt
                    msg = "Approved and standardized appointment received"
                else:
                    msg = "Approved but no standardized appointment found"
            except Exception as e:
                dbg(f"call_approval_webhook: json-parse-error {e}")
                msg = "Approved but response is not JSON"
        else:
            msg = f"Decision webhook error {res.status_code}: {res.text[:200]}"
        return ok, msg, event_obj
    except Exception as e:
        dbg(f"call_approval_webhook: exception {e}")
        return False, f"Decision webhook exception: {e}", None

def send_chat_message(report: dict, message: str) -> tuple[bool, str, str]:
    try:
        params = {
            "event": "report_chat",
            "report_id": report.get("id"),
            "turbine_id": report.get("turbine"),
            "diagnosis": report.get("summary", ""),
            "message": message,
            "timestamp": _now_utc_iso(),
        }
        dbg(f"send_chat_message: endpoint={CHAT_ENDPOINT} params_keys={list(params.keys())}")
        r = requests.get(CHAT_ENDPOINT, params=_normalize_params(params), timeout=HTTP_TIMEOUT, verify=VERIFY_SSL)
        dbg(f"send_chat_message: status={r.status_code} body_preview={r.text[:300]}")
        ok = 200 <= r.status_code < 300
        assistant_text = ""
        try:
            j = r.json()
            dbg(f"send_chat_message: json type={type(j).__name__} keys={list(j.keys()) if isinstance(j, dict) else 'list'}")
            assistant_text = (
                (j.get("reply") if isinstance(j, dict) else None) or
                (j.get("message") if isinstance(j, dict) else None) or
                (j.get("text") if isinstance(j, dict) else None) or
                (j.get("output") if isinstance(j, dict) else None) or
                r.text
            )
            assistant_text = prettify_agent_text(assistant_text)
        except Exception as e:
            dbg(f"send_chat_message: json-parse-error {e}")
            assistant_text = prettify_agent_text(r.text)
        return ok, assistant_text, r.text
    except Exception as e:
        dbg(f"send_chat_message: exception {e}")
        return False, f"Send error: {e}", ""

# -------- Response Parsing → Reports --------
def parse_agent_reports(parsed_json, fallback_turbine: str | None):
    def _as_list(x):
        if x is None: return []
        if isinstance(x, list): return x
        return [x]

    reports = []
    for item in _as_list(parsed_json):
        inner = item.get("output", item) if isinstance(item, dict) else item
        if isinstance(inner, dict) and "output" in inner:
            inner2 = inner["output"]
            if isinstance(inner2, dict):
                inner = inner2
            else:
                inner = {
                    "output": inner2,
                    "report_id": inner.get("report_id", ""),
                    "relevant_event": inner.get("relevant_event", "false"),
                }

        if not isinstance(inner, dict):
            continue

        rel = str(inner.get("relevant_event", "false")).strip().lower()
        if rel != "true":
            continue

        text   = (inner.get("output") or inner.get("text") or inner.get("message") or "").strip()
        rep_id = inner.get("report_id") or f"Report_{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}"

        turbine_for_title = fallback_turbine or "Turbine"
        rep = {
            "id": rep_id,
            "title": f"Diagnosis for {turbine_for_title}",
            "time": _now_utc_iso(),
            "turbine": turbine_for_title,
            "confidence": 0.0,
            "summary": text or "Analysis report",
            "status": "pending",
            "metrics": {},
            "reasons": [],
            "action": {"team": "n/a", "slot": "tbd", "duration_h": 0, "parts": []},
            "chat": [],
            "_first_chat_sent": False,
            "_finalized": False,
        }
        reports.append(rep)

    return reports

# =========================
# ICS parsing for local files
# =========================
def _read_ics_text_local(path: str) -> str:
    with open(path, "r", encoding="utf-8") as f:
        return f.read()

def _parse_dt_value(value: str, tzid: str | None) -> datetime:
    fmt = "%Y%m%dT%H%M%S"
    if value.endswith("Z"):
        core = value[:-1]
        if len(core) == 13:
            core = core[:9] + core[9:].ljust(6, "0")
        return datetime.strptime(core, fmt).replace(tzinfo=TZ_UTC)
    core = value
    if len(core) == 13:
        core = core[:9] + core[9:].ljust(6, "0")
    naive = datetime.strptime(core, fmt)
    if tzid:
        try:
            return naive.replace(tzinfo=ZoneInfo(tzid))
        except Exception:
            return naive
    return naive

def _read_ical_block(lines: list[str], start_idx: int) -> tuple[dict, int]:
    props = {}
    i = start_idx
    while i < len(lines):
        line = lines[i].strip(); i += 1
        if not line: continue
        if line.startswith("END:"): break
        if ":" not in line: continue
        key_part, val = line.split(":", 1)
        key = key_part.upper()
        params = {}
        if ";" in key:
            base, prm = key.split(";", 1)
            key = base
            for p in prm.split(";"):
                if "=" in p:
                    pk, pv = p.split("=", 1); params[pk.upper()] = pv
        props.setdefault(key, []).append((params, val))
    return props, i

def parse_ics(text: str, team_id: str) -> list[dict]:
    lines = text.replace("\r\n","\n").replace("\r","\n").split("\n")
    events = []; i = 0
    while i < len(lines):
        line = lines[i].strip(); i += 1
        if line == "BEGIN:VEVENT":
            props, i = _read_ical_block(lines, i)
            uid      = props.get("UID", [[{}, ""]])[0][1] or f"uid-{uuid.uuid4().hex}"
            summary  = props.get("SUMMARY", [[{}, ""]])[0][1]
            location = props.get("LOCATION", [[{}, ""]])[0][1]
            category = props.get("CATEGORIES", [[{}, ""]])[0][1].lower().strip() if props.get("CATEGORIES") else "job"
            dtstart_params, dtstart_val = props.get("DTSTART", [[{}, ""]])[0]
            dtend_params,   dtend_val   = props.get("DTEND",   [[{}, ""]])[0]
            tzid_start = dtstart_params.get("TZID"); tzid_end = dtend_params.get("TZID")
            try:
                start_dt = _parse_dt_value(dtstart_val, tzid_start)
            except Exception:
                continue
            try:
                end_dt = _parse_dt_value(dtend_val, tzid_end or tzid_start)
            except Exception:
                end_dt = start_dt + timedelta(hours=1)

            start_dt = to_aware_utc(start_dt)
            end_dt   = to_aware_utc(end_dt)

            events.append({
                "uid": uid,
                "start": start_dt, "end": end_dt,
                "summary": summary, "location": location,
                "category": category or "job", "team": team_id,
            })
    events.sort(key=lambda e: (e["start"], e["end"]))
    return events

def load_local_team_calendar(team_id: str, path: str) -> list[dict]:
    try:
        text = _read_ics_text_local(path)
        return parse_ics(text, team_id)
    except Exception:
        return []

# =========================
# Session State
# =========================
DEFAULT_TURBINE_METRICS = {
    "oil_temp": 70.0,
    "vibration": 0.6,
    "power_mw": 3.2,
    "wind_ms": 9.0,
    "hours": 24500,
    "components": {"bearing":"ok","gearbox":"ok","generator":"ok"}
}

def _preload_calendars_from_local():
    calendars = {k: [] for k in LOCAL_ICS_FILES.keys()}
    for team, path in LOCAL_ICS_FILES.items():
        if os.path.exists(path):
            calendars[team] = load_local_team_calendar(team, path)
    dbg("_preload_calendars_from_local: " + ", ".join([f"{k}:{len(v)}" for k,v in calendars.items()]))
    return calendars

def _ensure_calendar_range():
    first_of_month = date.today().replace(day=1)
    cf = st.session_state.get("calendar_from")
    ct = st.session_state.get("calendar_to")
    if not isinstance(cf, date):
        cf = first_of_month
        st.session_state.calendar_from = cf
        dbg(f"_ensure_calendar_range: set calendar_from={cf}")
    if not isinstance(ct, date):
        ct = first_of_month + dt.timedelta(days=40)
        st.session_state.calendar_to = ct
        dbg(f"_ensure_calendar_range: set calendar_to={ct}")
    return cf, ct

def init_session_state_hard():
    st.session_state.active_tab        = "overview"
    st.session_state.selected_turbine  = None
    st.session_state.reports           = []
    st.session_state.agent_status      = "idle"
    st.session_state.user_online       = True
    st.session_state.map_center        = MAP_DEFAULT_CENTER
    st.session_state.map_zoom          = MAP_DEFAULT_ZOOM
    st.session_state._map_suggested_id = None
    st.session_state._report_list_key  = f"report_list_radio_{uuid.uuid4().hex}"
    turbines = {}
    for t in get_turbine_points():
        turbines[t["id"]] = json.loads(json.dumps(DEFAULT_TURBINE_METRICS))
    st.session_state.turbines = turbines
    st.session_state.calendars = _preload_calendars_from_local()
    st.session_state.calendar_from = date.today().replace(day=1)
    st.session_state.calendar_to   = st.session_state.calendar_from + dt.timedelta(days=40)
    st.session_state._initialized_at = _now_utc_iso()
    dbg("init_session_state_hard: done")

if "initialized" not in st.session_state:
    init_session_state_hard()
    st.session_state.initialized = True

# =========================
# Appointment helper
# =========================
def _add_appointment(evt: dict):
    try:
        dbg(f"_add_appointment: in evt_keys={list(evt.keys())}")
        team = normalize_team_id(evt["team"])
        evt = dict(evt)
        evt["team"]  = team
        evt["start"] = to_aware_utc(evt["start"])
        evt["end"]   = to_aware_utc(evt["end"])
        st.session_state.calendars.setdefault(team, [])
        before = len(st.session_state.calendars[team])
        if any(e.get("uid") == evt["uid"] for e in st.session_state.calendars[team]):
            dbg(f"_add_appointment: duplicate uid={evt['uid']} team={team} skip")
            return False, "Appointment already exists"
        st.session_state.calendars[team].append(evt)
        st.session_state.calendars[team].sort(key=lambda e: (e["start"], e["end"]))
        after = len(st.session_state.calendars[team])
        dbg(f"_add_appointment: added team={team} size {before} -> {after}")
        event_local_date = evt["start"].astimezone(TZ_LOCAL).date()
        st.session_state.calendar_from = event_local_date.replace(day=1)
        st.session_state.calendar_to   = st.session_state.calendar_from + dt.timedelta(days=40)
        dbg(f"_add_appointment: calendar window set from={st.session_state.calendar_from} to={st.session_state.calendar_to}")
        return True, f"Appointment added to Team {team}"
    except Exception as e:
        dbg(f"_add_appointment: exception {e}")
        return False, f"Could not add appointment: {e}"

# =========================
# UI Bits
# =========================
def agent_status_badge(status: str):
    label = {"idle":"Agent idle","working":"Agent working","success":"Action completed","error":"Failed see logs"}.get(status,"Agent idle")
    color = {"idle":"#94a3b8","working":"#0ea5e9","success":"#22c55e","error":"#ef4444"}.get(status,"#94a3b8")
    st.markdown(f"""
    <style>
      .status-badge {{position:relative;display:inline-flex;align-items:center;gap:8px;
        padding:6px 12px;border-radius:999px;background:#fff;border:1px solid #e5e7eb;}}
      .dot{{width:10px;height:10px;border-radius:999px;background:{color}}}
      .sticky-header{{position:sticky;top:0;z-index:999;background:linear-gradient(180deg, rgba(255,255,255,.95), rgba(255,255,255,.85));backdrop-filter:saturate(1.2) blur(6px);padding:10px 0 6px 0;}}
    </style>
    <div class="sticky-header">
      <div style="display:flex;justify-content:flex-end;">
        <div class="status-badge">
          <span class="dot"></span>
          <span style="font-weight:600;color:{color}">{_html.escape(label)}</span>
        </div>
      </div>
    </div>
    """, unsafe_allow_html=True)

def render_small_kv(title, value):
    st.caption(title)
    st.markdown(f"**{_html.escape(str(value))}**")

def badge(text: str) -> str:
    color = {"job":"#0ea5e9","travel":"#10b981","hold":"#a78bfa"}.get(text, "#94a3b8")
    return f"<span style='background:{color};color:white;padding:2px 8px;border-radius:999px;font-size:12px'>{_html.escape(text)}</span>"

# =========================
# Header
# =========================
top_l, top_r = st.columns([0.75, 0.25])
with top_l:
    st.title("Predictive Maintenance Agent")
    st.caption("Local app to interact with an AI maintenance assistant.")
with top_r:
    st.session_state.user_online = st.toggle("User online", value=st.session_state.get("user_online", True))

agent_status_badge(st.session_state.agent_status)

# =========================
# Tabs
# =========================
tab_overview, tab_reports, tab_debug = st.tabs(["Overview", "Reports", "Debug"])

# ---------- OVERVIEW ----------
with tab_overview:
    left, right = st.columns([1.3, 1.7])

    # Map
    with left:
        st.subheader("Map")
        try:
            import folium
            from streamlit_folium import st_folium
            HAS_MAP = True
        except Exception:
            HAS_MAP = False

        if HAS_MAP:
            center_lat, center_lon = st.session_state.get("map_center", MAP_DEFAULT_CENTER)
            m = folium.Map(location=[center_lat, center_lon], zoom_start=st.session_state.get("map_zoom", MAP_DEFAULT_ZOOM), control_scale=True)

            for t in get_team_points():
                folium.CircleMarker([t["lat"], t["lon"]], radius=6, color="green", fill=True, fill_color="green", fill_opacity=0.9, tooltip=f"Team {t['name']}").add_to(m)

            tur_points = get_turbine_points()
            sel = st.session_state.selected_turbine
            for tb in tur_points:
                color = "orange" if tb["id"] == sel else "blue"
                folium.CircleMarker([tb["lat"], tb["lon"]], radius=7 if tb["id"] == sel else 6, color=color, fill=True, fill_color=color, fill_opacity=0.95, tooltip=f"Turbine {tb['id']}").add_to(m)

            out = st_folium(m, width=MAP_WIDTH, height=MAP_HEIGHT, key="map_main")

            if out and out.get("last_clicked"):
                lat = out["last_clicked"]["lat"]; lon = out["last_clicked"]["lng"]
                closest_id, best = None, 1e9
                closest_coords = None
                for tb in tur_points:
                    d = (tb["lat"] - lat) ** 2 + (tb["lon"] - lon) ** 2
                    if d < best:
                        best, closest_id = d, tb["id"]
                        closest_coords = (tb["lat"], tb["lon"])
                if closest_id:
                    st.session_state._map_suggested_id = closest_id
                    st.session_state._map_suggested_coords = closest_coords

            if st.session_state.get("_map_suggested_id") and st.session_state._map_suggested_id != st.session_state.selected_turbine:
                st.info(f"Suggested turbine: **{st.session_state._map_suggested_id}**")
                if st.button("Apply selection"):
                    st.session_state.selected_turbine = st.session_state._map_suggested_id
                    if st.session_state.get("_map_suggested_coords"):
                        st.session_state.map_center = st.session_state._map_suggested_coords
                        st.session_state.map_zoom   = MAP_ZOOM_ON_SELECT
                    st.session_state.agent_status = "idle"
                    dbg(f"Apply selection: selected_turbine={st.session_state.selected_turbine} center={st.session_state.map_center} zoom={st.session_state.map_zoom}")
                    st.rerun()
        else:
            st.info("Map disabled.")

    # Right panels
    with right:
        st.subheader("Panels")
        r1, r2 = st.columns(2)

        # Turbine panel with per turbine keys
        with r1:
            st.markdown("#### Turbine panel editable")
            tid = st.session_state.selected_turbine
            if not tid:
                st.info("Please select a turbine on the map and press Apply selection.")
            else:
                tdata = st.session_state.turbines.setdefault(tid, json.loads(json.dumps(DEFAULT_TURBINE_METRICS)))

                oil = st.slider("Oil temp °C", 30, 120, int(tdata["oil_temp"]), key=f"oil_{tid}")
                vib = st.slider("Vibration g RMS", 0.2, 2.5, float(tdata["vibration"]), 0.1, key=f"vib_{tid}")
                pow_ = st.slider("Power MW", 0.0, 5.0, float(tdata["power_mw"]), 0.1, key=f"pow_{tid}")
                wind = st.slider("Wind m per s", 0.0, 25.0, float(tdata["wind_ms"]), 0.5, key=f"wind_{tid}")
                hrs  = st.slider("Operating hours", 0, 80000, int(tdata["hours"]), 100, key=f"hrs_{tid}")

                c1, c2, c3 = st.columns(3)
                with c1:
                    bearing = st.selectbox("Bearing", ["ok", "early-wear", "faulty"],
                                           index=["ok","early-wear","faulty"].index(tdata["components"]["bearing"]),
                                           key=f"bearing_{tid}")
                with c2:
                    gearbox = st.selectbox("Gearbox", ["ok", "pitting", "scuffing"],
                                           index=["ok","pitting","scuffing"].index(tdata["components"]["gearbox"]),
                                           key=f"gearbox_{tid}")
                with c3:
                    generator = st.selectbox("Generator", ["ok", "winding_hot", "insulation_warn"],
                                             index=["ok","winding_hot","insulation_warn"].index(tdata["components"]["generator"]),
                                             key=f"generator_{tid}")

                def unit_and_label(key, val):
                    labels = {
                        "oil_temp": "Oil temperature",
                        "vibration": "Vibration",
                        "power_mw": "Power",
                        "wind_ms": "Wind",
                        "hours": "Operating hours",
                        "components.bearing": "Bearing",
                        "components.gearbox": "Gearbox",
                        "components.generator": "Generator",
                    }
                    label = labels.get(key, key)
                    return label, str(val)

                def build_message(turbine_id, changes: list[tuple[str, object]]):
                    parts = []
                    for key, val in changes:
                        label, rendered = unit_and_label(key, val)
                        parts.append(f"{label}={rendered}")
                    return f"Turbine {turbine_id}: " + " | ".join(parts)

                current = {
                    "oil_temp": oil,
                    "vibration": float(vib),
                    "power_mw": float(pow_),
                    "wind_ms": float(wind),
                    "hours": int(hrs),
                    "components.bearing": bearing,
                    "components.gearbox": gearbox,
                    "components.generator": generator,
                }
                prev = {
                    "oil_temp": tdata["oil_temp"],
                    "vibration": tdata["vibration"],
                    "power_mw": tdata["power_mw"],
                    "wind_ms": tdata["wind_ms"],
                    "hours": tdata["hours"],
                    "components.bearing": tdata["components"]["bearing"],
                    "components.gearbox": tdata["components"]["gearbox"],
                    "components.generator": tdata["components"]["generator"],
                }

                if st.button("Send changes", type="primary", key=f"send_{tid}"):
                    deltas = []
                    for k, cur in current.items():
                        prev_val = prev[k]
                        try:
                            if isinstance(cur, (int, float)) and isinstance(prev_val, (int, float)):
                                if abs(float(cur) - float(prev_val)) > 1e-6:
                                    deltas.append((k, cur))
                            else:
                                if str(cur) != str(prev_val):
                                    deltas.append((k, cur))
                        except Exception:
                            if str(cur) != str(prev_val):
                                deltas.append((k, cur))

                    if not deltas:
                        st.info("No changes detected.")
                    else:
                        msg = build_message(tid, deltas)
                        payload = {"message": msg, "sessionId": 1, "user_online": st.session_state.user_online}
                        st.session_state.agent_status = "working"
                        with st.spinner("The AI detected changes in sensor data and is reviewing them"):
                            ok, parsed, raw = call_agent(payload)
                        st.session_state.agent_status = "success" if ok else "error"
                        st.toast("Review started" if ok else "Send failed")

                        if ok:
                            try:
                                parsed_json = parsed if parsed is not None else json.loads(raw)
                            except Exception:
                                parsed_json = None
                            if parsed_json:
                                new_reports = parse_agent_reports(parsed_json, fallback_turbine=tid)
                                for rep in new_reports:
                                    if not any(r["id"] == rep["id"] for r in st.session_state.reports):
                                        st.session_state.reports.insert(0, rep)
                                        st.session_state.selected_report_id = rep["id"]
                                        st.success("A new report was created and is pending approval")
                        if ok:
                            tdata["oil_temp"] = current["oil_temp"]
                            tdata["vibration"] = current["vibration"]
                            tdata["power_mw"] = current["power_mw"]
                            tdata["wind_ms"] = current["wind_ms"]
                            tdata["hours"] = current["hours"]
                            tdata["components"]["bearing"] = current["components.bearing"]
                            tdata["components"]["gearbox"] = current["components.gearbox"]
                            tdata["components"]["generator"] = current["components.generator"]

        with r2:
            st.markdown("#### Team panel read only")
            st.caption("Available resources and SLA example display")
            st.write("Calendar is shown in the Reports tab")
            colx, coly = st.columns(2)
            with colx:
                render_small_kv("Vehicles", "Van, Lift, Truck")
                render_small_kv("Parts current", "Bearing x2, Seal x4, Oil filter x6, Oil 60 L")
            with coly:
                render_small_kv("SLA critical", "≤ 24 h")
                render_small_kv("SLA normal", "≤ 72 h")

# ---------- REPORTS ----------
with tab_reports:
    lcol, rcol = st.columns([1.0, 1.2])

    # Reports list left
    with lcol:
        st.markdown("### Reports")

        reports = st.session_state.reports
        if not reports:
            st.info("No reports yet. Send changes or create test reports from the AI response.")
        else:
            def label_for(rep):
                dt_txt = (rep.get("time") or "")[:19].replace("T", " ")
                return f"{rep['id']} — {rep['title']} • {dt_txt} • Turbine: {rep.get('turbine','–')} • Status: {rep.get('status','pending')}"

            rep_ids = [r["id"] for r in reports]
            labels  = [label_for(r) for r in reports]

            current_id = st.session_state.get("selected_report_id", rep_ids[0])
            try:
                idx_default = rep_ids.index(current_id)
            except ValueError:
                idx_default = 0

            chosen_label = st.radio("Choose report", options=labels, index=idx_default, label_visibility="collapsed", key=st.session_state._report_list_key)
            chosen_idx = labels.index(chosen_label)
            st.session_state.selected_report_id = rep_ids[chosen_idx]

            for r in reports:
                with st.container(border=True):
                    st.markdown(f"**{r['title']}**")
                    st.caption(f"{r['time']} • Turbine: {r.get('turbine','–')} • Confidence: {int(r.get('confidence',0)*100)}%")
                    st.markdown(f"**Status:** {r.get('status','pending')}")

    # Report detail right
    with rcol:
        st.markdown("### Report detail")

        sel_id = st.session_state.get("selected_report_id")
        if not sel_id and st.session_state.reports:
            sel_id = st.session_state.reports[0]["id"]
            st.session_state.selected_report_id = sel_id

        if not sel_id:
            st.info("Please choose a report on the left.")
        else:
            rep = next((r for r in st.session_state.reports if r["id"] == sel_id), None)
            if not rep:
                st.error("Report not found.")
            else:
                st.markdown(f"**{rep['title']}**")
                st.write(rep.get("summary", "—"))

                show_actions = not rep.get("_finalized", False)

                if show_actions:
                    a1, a2 = st.columns(2)
                    with a1:
                        if st.button("Approve", type="primary", key=f"approve_{rep['id']}"):
                            st.session_state.agent_status = "working"
                            ok, msg, evt = call_approval_webhook({"message": rep.get("summary", ""), "approved": True, "report_id": rep["id"]})
                            rep["status"] = "approved" if ok else "pending"
                            if ok:
                                rep["_finalized"] = True
                            st.session_state.agent_status = "success" if ok else "error"

                            added_info = ""
                            if evt:
                                ok_add, info_add = _add_appointment(evt)
                                added_info = f" {info_add}"
                                if ok_add:
                                    st.toast("Appointment created")
                                    st.rerun()
                            st.toast((msg or "Approved") + added_info)

                    with a2:
                        if st.button("Reject", key=f"reject_{rep['id']}"):
                            rep["status"] = "rejected"
                            rep["_finalized"] = True
                            st.toast("Report was rejected")
                            st.rerun()

                # Chat
                st.markdown("#### Chat")
                if rep.get("chat"):
                    for m in rep["chat"]:
                        role = "You" if m["role"] == "user" else "Agent"
                        content = prettify_agent_text(m["content"]) if m["role"] != "user" else m["content"]
                        st.write(f"**{role}:** {content}")
                else:
                    st.caption("No chat messages yet.")

                chat_msg = st.text_input("Message to the agent for this report only", key=f"chat_{rep['id']}")
                if st.button("Send", key=f"send_{rep['id']}"):
                    txt = (chat_msg or "").strip()
                    if txt:
                        rep.setdefault("chat", []).append({"role":"user","content":txt,"ts":_now_utc_iso()})
                        st.session_state.agent_status = "working"
                        ok_chat, answer_text, raw_text = send_chat_message(rep, txt)
                        rep["chat"].append({"role":"assistant","content": (answer_text or ""), "ts": _now_utc_iso()})
                        st.session_state.agent_status = "success" if ok_chat else "error"
                        st.toast("Message sent" if ok_chat else "Send failed")

    st.markdown("---")
    # ===== Team calendar always visible in Reports only =====
    st.header("Team calendar")
    _ensure_calendar_range()
    col_a, col_b, col_c = st.columns(3)
    with col_a:
        tz_name = st.selectbox("Time zone", ["Europe/Berlin", "UTC"], index=0)
    with col_b:
        st.date_input("From", key="calendar_from")
    with col_c:
        st.date_input("To", key="calendar_to")

    _ensure_calendar_range()
    start_date = st.session_state.calendar_from
    end_date   = st.session_state.calendar_to

    tz_disp = ZoneInfo(tz_name)
    try:
        start_dt_utc = datetime.combine(start_date, time.min).replace(tzinfo=tz_disp).astimezone(TZ_UTC)
        end_dt_utc   = datetime.combine(end_date, time.max).replace(tzinfo=tz_disp).astimezone(TZ_UTC)
    except Exception as e:
        dbg(f"calendar combine error: {e}")
        start_dt_utc = datetime.combine(date.today().replace(day=1), time.min).replace(tzinfo=TZ_LOCAL).astimezone(TZ_UTC)
        end_dt_utc   = (start_dt_utc + timedelta(days=40))

    tabs = st.tabs(list(LOCAL_ICS_FILES.keys()))
    for idx, team in enumerate(LOCAL_ICS_FILES.keys()):
        with tabs[idx]:
            st.subheader(f"Team {team}")
            base_events = st.session_state.calendars.get(team, [])
            dbg(f"calendar render: team={team} base_events={len(base_events)} window={start_dt_utc}->{end_dt_utc}")
            events = []
            for e in base_events:
                e = dict(e)
                e["start"] = to_aware_utc(e["start"])
                e["end"]   = to_aware_utc(e["end"])
                events.append(e)
            ev = [e for e in events if e["end"] >= start_dt_utc and e["start"] <= end_dt_utc]
            dbg(f"calendar render: team={team} events_in_window={len(ev)}")
            if not ev:
                st.info("No events in the selected period.")
                continue

            days = {}
            for e in ev:
                key = e["start"].astimezone(tz_disp).date()
                days.setdefault(key, []).append(e)

            for day in sorted(days.keys()):
                st.markdown(f"### {day.isoformat()}")
                day_events = sorted(days[day], key=lambda x: x["start"])
                lines = []
                for e in day_events:
                    b = badge(e.get("category","job"))
                    title = _html.escape(e.get("summary") or "Event")
                    loc = f" @ {_html.escape(e.get('location',''))}" if e.get('location') else ""
                    start_disp = e["start"].astimezone(tz_disp)
                    end_disp   = e["end"].astimezone(tz_disp)
                    lines.append(f"{fmt_hhmm(start_disp)}–{fmt_hhmm(end_disp)} {b} — <b>{title}</b>{loc}")
                st.markdown("<br>".join(lines), unsafe_allow_html=True)

# ---------- DEBUG TAB ----------
with tab_debug:
    st.markdown("### Debug log")
    if st.session_state._debug_logs:
        st.code("\n".join(st.session_state._debug_logs), language="text")
    else:
        st.caption("No debug logs yet.")
