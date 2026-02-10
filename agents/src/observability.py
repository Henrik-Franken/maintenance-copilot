from functools import wraps
from typing import Callable, Any, Optional

from langfuse import Langfuse
from langfuse.decorators import observe, langfuse_context

from .config import get_settings

_langfuse: Optional[Langfuse] = None


def get_langfuse() -> Optional[Langfuse]:
    global _langfuse
    if _langfuse is not None:
        return _langfuse
    s = get_settings()
    if not s.langfuse_public_key or not s.langfuse_secret_key:
        return None
    _langfuse = Langfuse(
        public_key=s.langfuse_public_key,
        secret_key=s.langfuse_secret_key,
        host=s.langfuse_host,
    )
    return _langfuse


def get_trace_id() -> Optional[str]:
    try:
        return langfuse_context.get_current_trace_id()
    except Exception:
        return None


def trace_as_span(name: str):
    def decorator(f: Callable[..., Any]):
        @wraps(f)
        def sync_wrapper(*args: Any, **kwargs: Any) -> Any:
            lf = get_langfuse()
            if lf:
                with lf.span(name=name) as span:
                    out = f(*args, **kwargs)
                    return out
            return f(*args, **kwargs)
        return sync_wrapper
    return decorator
