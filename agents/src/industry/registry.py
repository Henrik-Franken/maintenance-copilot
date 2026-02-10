from typing import Optional
from .base import IndustryConfig
from .energy import EnergyConfig
from .telco import TelcoConfig

_registry: dict[str, IndustryConfig] = {
    "energy": EnergyConfig(),
    "telco": TelcoConfig(),
}


def get_industry_config(code: Optional[str]) -> IndustryConfig:
    if code and code in _registry:
        return _registry[code]
    return _registry["energy"]
