import json
from typing import Any, List, Optional
import psycopg
from psycopg.rows import dict_row

from ..config import get_settings


def _conn():
    return psycopg.connect(get_settings().database_url, row_factory=dict_row)


def get_run(run_id: int) -> Optional[dict]:
    with _conn() as c:
        with c.cursor() as cur:
            cur.execute(
                "SELECT run_id, scenario_id, industry_id, status, seed FROM scenario_run WHERE run_id = %s",
                (run_id,),
            )
            return cur.fetchone()


def get_industry_code(run_id: int) -> str:
    with _conn() as c:
        with c.cursor() as cur:
            cur.execute(
                "SELECT i.code FROM scenario_run sr JOIN industry i ON i.id = sr.industry_id WHERE sr.run_id = %s",
                (run_id,),
            )
            row = cur.fetchone()
            return row["code"] if row else "energy"


def get_pending_reports(run_id: int) -> List[dict]:
    with _conn() as c:
        with c.cursor() as cur:
            cur.execute(
                "SELECT * FROM maintenance_report WHERE run_id = %s AND status = 'pending' ORDER BY created_at DESC",
                (run_id,),
            )
            return [dict(r) for r in cur.fetchall()]


def get_maintenance_report_by_id(report_id: int) -> Optional[dict]:
    with _conn() as c:
        with c.cursor() as cur:
            cur.execute("SELECT * FROM maintenance_report WHERE id = %s", (report_id,))
            r = cur.fetchone()
            return dict(r) if r else None


def insert_report(
    run_id: int,
    device_id: Optional[int],
    severity: str,
    confidence: Optional[float],
    content: dict,
    summary: str,
    recommended_parts: Optional[List[Any]] = None,
) -> int:
    with _conn() as c:
        with c.cursor() as cur:
            cur.execute(
                """INSERT INTO maintenance_report (run_id, device_id, status, severity, confidence, content, summary, recommended_parts)
                   VALUES (%s, %s, 'pending', %s, %s, %s, %s, %s) RETURNING id""",
                (
                    run_id,
                    device_id,
                    severity,
                    confidence,
                    json.dumps(content),
                    summary,
                    json.dumps(recommended_parts or []),
                ),
            )
            return cur.fetchone()["id"]


def update_report_status(report_id: int, status: str) -> None:
    with _conn() as c:
        with c.cursor() as cur:
            cur.execute(
                "UPDATE maintenance_report SET status = %s, updated_at = now() WHERE id = %s",
                (status, report_id),
            )


def update_report_content(
    report_id: int,
    content: Optional[dict] = None,
    summary: Optional[str] = None,
) -> None:
    """Aktualisiert content und/oder summary eines Reports (z. B. nach Chat-Anpassung)."""
    with _conn() as c:
        with c.cursor() as cur:
            cur.execute("SELECT content, summary FROM maintenance_report WHERE id = %s", (report_id,))
            row = cur.fetchone()
            if not row:
                return
            new_content = content if content is not None else (row.get("content") or {})
            if isinstance(new_content, str):
                try:
                    new_content = json.loads(new_content)
                except Exception:
                    new_content = {}
            new_summary = summary if summary is not None else row.get("summary")
            cur.execute(
                "UPDATE maintenance_report SET content = %s, summary = %s, updated_at = now() WHERE id = %s",
                (json.dumps(new_content), new_summary, report_id),
            )


def add_conversation(report_id: int, role: str, message: str) -> None:
    with _conn() as c:
        with c.cursor() as cur:
            cur.execute(
                "INSERT INTO agent_conversation (report_id, role, message) VALUES (%s, %s, %s)",
                (report_id, role, message),
            )


def get_conversations(report_id: int) -> List[dict]:
    with _conn() as c:
        with c.cursor() as cur:
            cur.execute(
                "SELECT id, report_id, role, message, created_at FROM agent_conversation WHERE report_id = %s ORDER BY created_at",
                (report_id,),
            )
            return [dict(r) for r in cur.fetchall()]
