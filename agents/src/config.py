import os
from pydantic import BaseModel


def _str_env(key: str, default: str = "") -> str:
    """Liefert Umgebungsvariable als festen String (kein Callable), damit LangChain den Sync-Client nutzen kann."""
    return os.environ.get(key, default) or ""


class Settings(BaseModel):
    database_url: str = "postgresql://postgres:postgres@localhost:5434/maintenance_copilot"
    openai_api_key: str = ""
    anthropic_api_key: str = ""
    langfuse_public_key: str = ""
    langfuse_secret_key: str = ""
    langfuse_host: str = "http://localhost:3001"
    llm_watchdog: str = "gpt-4o-mini"
    llm_planner: str = "gpt-4o"
    llm_procurement: str = "gpt-4o-mini"

    class Config:
        extra = "ignore"


def get_settings() -> Settings:
    return Settings(
        database_url=_str_env("DATABASE_URL", "postgresql://postgres:postgres@localhost:5434/maintenance_copilot"),
        openai_api_key=_str_env("OPENAI_API_KEY"),
        anthropic_api_key=_str_env("ANTHROPIC_API_KEY"),
        langfuse_public_key=_str_env("LANGFUSE_PUBLIC_KEY"),
        langfuse_secret_key=_str_env("LANGFUSE_SECRET_KEY"),
        langfuse_host=_str_env("LANGFUSE_HOST", "http://langfuse:3000"),
        llm_watchdog=_str_env("LLM_WATCHDOG", "gpt-4o-mini"),
        llm_planner=_str_env("LLM_PLANNER", "gpt-4o"),
        llm_procurement=_str_env("LLM_PROCUREMENT", "gpt-4o-mini"),
    )
