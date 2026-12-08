"""Dominio PASTILLERO: estado del dispositivo (gemelo digital) y dispensaciones."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone

DISPOSITIVO_ID = "dosia-01"
DIAS_BATERIA_COMPLETA = 14  # Una batería al 100 % dura ~14 días sin luz.


@dataclass
class Compartimento:
    numero: int
    medicamento_id: str | None = None
    medicamento: str | None = None
    pastillas: int = 0
    ultima_dispensacion: str | None = None


@dataclass
class EstadoPastillero:
    dispositivo_id: str = DISPOSITIVO_ID
    conectado: bool = False
    bateria: int = 100                 # Porcentaje 0..100
    con_luz: bool = True               # False = funciona con batería
    rtc: str | None = None             # Hora del reloj RTC simulado (ISO)
    compartimentos: list[Compartimento] = field(default_factory=list)
    actualizado_en: datetime = field(default_factory=lambda: datetime.now(timezone.utc))

    @property
    def dias_bateria(self) -> int:
        return round(self.bateria / 100 * DIAS_BATERIA_COMPLETA)

    @property
    def nivel(self) -> str:
        """Regla de negocio del estado general: ok | atencion | problema."""
        if not self.conectado:
            return "problema"
        if self.bateria < 20:
            return "atencion"
        if any(c.medicamento_id and c.pastillas <= 3 for c in self.compartimentos):
            return "atencion"
        return "ok"


@dataclass
class Dispensacion:
    """El pastillero DEJÓ LISTA una dosis. No significa que el usuario la tomó."""
    id: str
    medicamento_id: str | None
    compartimento: int
    horario: str
    rtc: str
    recibida_en: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
