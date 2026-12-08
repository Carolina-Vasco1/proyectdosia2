"""Simulación de un reloj RTC (Real Time Clock), como el módulo DS3231.

Un RTC real tiene su propia pila: sigue contando la hora aunque se vaya la luz
o no haya internet. Por eso el pastillero puede dispensar a tiempo sin red.
Aquí se puede acelerar (velocidad) y ajustar la hora para la demo.
"""
from __future__ import annotations

import time
from datetime import datetime, timedelta


class RelojRTC:
    def __init__(self, inicio: datetime | None = None, velocidad: float = 1.0):
        self._base = (inicio or datetime.now()).replace(microsecond=0)
        self._t0 = time.monotonic()
        self.velocidad = velocidad

    def ahora(self) -> datetime:
        transcurrido = (time.monotonic() - self._t0) * self.velocidad
        return self._base + timedelta(seconds=transcurrido)

    def ajustar(self, nueva: datetime) -> None:
        self._base, self._t0 = nueva, time.monotonic()

    def ajustar_hora(self, hhmm: str) -> None:
        h, m = map(int, hhmm.split(":"))
        actual = self.ahora()
        self.ajustar(actual.replace(hour=h, minute=m, second=0, microsecond=0))

    def cambiar_velocidad(self, velocidad: float) -> None:
        self.ajustar(self.ahora())
        self.velocidad = max(0.1, velocidad)
