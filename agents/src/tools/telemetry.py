from typing import Any, List, Optional
from .database import _conn


def get_latest_telemetry(run_id: int, device_id: Optional[int] = None, limit: int = 100) -> List[dict]:
    with _conn() as c:
        with c.cursor() as cur:
            if device_id is not None:
                cur.execute(
                    """SELECT run_id, device_id, tick, timestamp, power, rpm, vibration, temperature,
                              oil_pressure, wind_speed, measurements
                       FROM turbine_measurements WHERE run_id = %s AND device_id = %s ORDER BY tick DESC LIMIT %s""",
                    (run_id, device_id, limit),
                )
            else:
                cur.execute(
                    """SELECT run_id, device_id, tick, timestamp, power, rpm, vibration, temperature,
                              oil_pressure, wind_speed, measurements
                       FROM turbine_measurements WHERE run_id = %s ORDER BY tick DESC LIMIT %s""",
                    (run_id, limit),
                )
            return [dict(r) for r in cur.fetchall()]


def get_run_states(run_id: int) -> List[dict]:
    with _conn() as c:
        with c.cursor() as cur:
            cur.execute(
                "SELECT * FROM turbine_run_state WHERE run_id = %s",
                (run_id,),
            )
            return [dict(r) for r in cur.fetchall()]


def get_anomaly_events(run_id: int, unresolved_only: bool = True) -> List[dict]:
    with _conn() as c:
        with c.cursor() as cur:
            sql = "SELECT * FROM anomaly_event WHERE run_id = %s"
            if unresolved_only:
                sql += " AND resolved = false"
            sql += " ORDER BY detected_at DESC"
            cur.execute(sql, (run_id,))
            return [dict(r) for r in cur.fetchall()]
