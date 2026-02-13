from typing import List
from .database import _conn


def get_devices_with_locations(run_id: int) -> List[dict]:
    """Geräte mit Standort (lat/lon) für den Run (über industry_id des Runs)."""
    with _conn() as c:
        with c.cursor() as cur:
            cur.execute(
                """SELECT d.id, d."Name" as name, d."Device Type",
                          d."Latitude" as lat_str,
                          COALESCE(d."Longitude", d."Longtitude") as lon_str
                   FROM "Device" d
                   JOIN scenario_run sr ON sr.industry_id = d.industry_id
                   WHERE sr.run_id = %s
                   ORDER BY d.id
                   LIMIT 100""",
                (run_id,),
            )
            rows = cur.fetchall()
            out = []
            for r in rows:
                d = dict(r)
                try:
                    d["lat"] = float(d.get("lat_str") or 0)
                    d["lon"] = float(d.get("lon_str") or 0)
                except (TypeError, ValueError):
                    d["lat"] = d["lon"] = 0.0
                out.append(d)
            return out


def get_teams(run_id: int) -> List[dict]:
    """Teams für den Run (nur Teams der Run-Industrie, z. B. Telco vs. Energy)."""
    with _conn() as c:
        with c.cursor() as cur:
            cur.execute(
                """SELECT mt.id, mt.lat, mt.lon, mt.status, mt."Skill 1", mt."Skill 2",
                          mt."Mobility 1", mt."Mobility 2", mt."Mobility 3"
                   FROM "Maintenance Team" mt
                   JOIN scenario_run sr ON sr.industry_id = mt.industry_id
                   WHERE sr.run_id = %s
                   LIMIT 50""",
                (run_id,),
            )
            return [dict(r) for r in cur.fetchall()]


def get_calendar_entries(run_id: int) -> List[dict]:
    with _conn() as c:
        with c.cursor() as cur:
            cur.execute(
                "SELECT * FROM \"Calendar\" WHERE run_id = %s ORDER BY start",
                (run_id,),
            )
            return [dict(r) for r in cur.fetchall()]
