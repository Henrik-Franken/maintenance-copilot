from typing import List
from .database import _conn


def get_spares() -> List[dict]:
    with _conn() as c:
        with c.cursor() as cur:
            cur.execute('SELECT * FROM "Spares" ORDER BY id LIMIT 200')
            return [dict(r) for r in cur.fetchall()]
