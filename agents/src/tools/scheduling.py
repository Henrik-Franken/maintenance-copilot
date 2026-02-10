from typing import List
from .database import _conn


def get_teams(run_id: int) -> List[dict]:
    with _conn() as c:
        with c.cursor() as cur:
            cur.execute(
                'SELECT id, lat, lon, status, "Skill 1", "Skill 2", "Mobility 1", "Mobility 2", "Mobility 3" FROM "Maintenance Team" LIMIT 50'
            )
            return [dict(r) for r in cur.fetchall()]


def get_calendar_entries(run_id: int) -> List[dict]:
    with _conn() as c:
        with c.cursor() as cur:
            cur.execute(
                "SELECT * FROM \"Calendar\" WHERE simulation_id = %s ORDER BY start",
                (run_id,),
            )
            return [dict(r) for r in cur.fetchall()]
