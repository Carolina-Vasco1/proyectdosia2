"""Configuración leída desde el archivo .env"""
from __future__ import annotations

import os
from datetime import date, datetime
from zoneinfo import ZoneInfo

from dotenv import load_dotenv

load_dotenv()


class Settings:
    # Se quita "/rest/v1" si se copió la URL de "Data API" (la librería ya lo agrega)
    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "").strip().removesuffix("/").removesuffix("/rest/v1")
    SUPABASE_KEY: str = os.getenv("SUPABASE_KEY", "").strip()

    GOOGLE_API_KEY: str = os.getenv("GOOGLE_API_KEY", "").strip()
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    GEMINI_EMBEDDING_MODEL: str = os.getenv("GEMINI_EMBEDDING_MODEL", "models/gemini-embedding-001")

    MQTT_HOST: str = os.getenv("MQTT_HOST", "localhost")
    MQTT_PORT: int = int(os.getenv("MQTT_PORT", "1883"))
    MQTT_ENABLED: bool = os.getenv("MQTT_ENABLED", "true").lower() == "true"

    TIMEZONE: str = os.getenv("TIMEZONE", "America/Guayaquil")

    @property
    def usa_supabase(self) -> bool:
        return bool(self.SUPABASE_URL and self.SUPABASE_KEY)

    @property
    def usa_gemini(self) -> bool:
        return bool(self.GOOGLE_API_KEY)


settings = Settings()

# Tópicos MQTT compartidos con el gemelo digital
TOPIC_PROGRAMACION = "dosia/pastillero/programacion"   # backend -> gemelo (retenido)
TOPIC_COMANDO = "dosia/pastillero/comando"             # backend -> gemelo
TOPIC_ESTADO = "dosia/pastillero/estado"               # gemelo -> backend (retenido)
TOPIC_EVENTOS = "dosia/pastillero/eventos"             # gemelo -> backend
TOPIC_CONEXION = "dosia/pastillero/conexion"           # gemelo -> backend (LWT: online/offline)


def ahora_local() -> datetime:
    return datetime.now(ZoneInfo(settings.TIMEZONE))


def hoy_local() -> date:
    return ahora_local().date()
