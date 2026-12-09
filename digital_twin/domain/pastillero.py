"""Dominio del gemelo digital: el pastillero físico y sus reglas."""
from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from datetime import datetime

NUM_COMPARTIMENTOS = 6
PASTILLAS_AL_RECARGAR = 28
# 100 % de batería dura 14 días sin luz -> % que se pierde por minuto simulado
DESCARGA_POR_MINUTO = 100 / (14 * 24 * 60)
CARGA_POR_MINUTO = 0.1  # se recarga ~6 % por hora con luz


@dataclass
class Compartimento:
    numero: int
    medicamento_id: str | None = None
    medicamento: str | None = None
    cantidad: int = 1
    horarios: list[str] = field(default_factory=list)
    pastillas: int = 0
    ultima_dispensacion: str | None = None

    def a_dict(self) -> dict:
        return {
            "numero": self.numero, "medicamento_id": self.medicamento_id,
            "medicamento": self.medicamento, "pastillas": self.pastillas,
            "ultima_dispensacion": self.ultima_dispensacion,
        }


@dataclass
class Pastillero:
    dispositivo_id: str = "dosia-01"
    bateria: float = 100.0
    con_luz: bool = True
    compartimentos: dict[int, Compartimento] = field(
        default_factory=lambda: {n: Compartimento(n) for n in range(1, NUM_COMPARTIMENTOS + 1)}
    )
    _dispensadas: set[str] = field(default_factory=set)

    # ---------- Programación recibida del backend ----------
    def aplicar_programacion(self, lista: list[dict]) -> None:
        nuevos: dict[int, Compartimento] = {n: Compartimento(n) for n in range(1, NUM_COMPARTIMENTOS + 1)}
        for item in lista:
            n = int(item["numero"])
            if n not in nuevos:
                continue
            previo = self.compartimentos.get(n)
            mismo = previo and previo.medicamento_id == item.get("medicamento_id")
            nuevos[n] = Compartimento(
                numero=n,
                medicamento_id=item.get("medicamento_id"),
                medicamento=item.get("medicamento"),
                cantidad=int(item.get("cantidad", 1)),
                horarios=list(item.get("horarios", [])),
                # Si es el mismo medicamento se conservan las pastillas; si es nuevo se "recarga"
                pastillas=previo.pastillas if mismo else PASTILLAS_AL_RECARGAR,
                ultima_dispensacion=previo.ultima_dispensacion if mismo else None,
            )
        self.compartimentos = nuevos

    # ---------- Reglas de dispensación ----------
    """devuelve los compartimentos cuyo horario coincide con la hora del RTC y que aún no se dispensaron hoy """
    def dosis_que_tocan(self, momento: datetime) -> list[tuple[Compartimento, str]]:
        hhmm = momento.strftime("%H:%M")
        fecha = momento.date().isoformat()
        return [
            (c, hhmm) for c in self.compartimentos.values()
            if c.medicamento_id and hhmm in c.horarios and f"{fecha}|{c.numero}|{hhmm}" not in self._dispensadas
        ]
    """valida que no esté vacío y que haya pastillas suficientes"""
    def dispensar(self, numero: int, horario: str, momento: datetime) -> dict:
        c = self.compartimentos[numero]
        if not c.medicamento_id:
            raise ValueError(f"El compartimento {numero} está vacío.")
        if c.pastillas < c.cantidad:
            raise ValueError(f"El compartimento {numero} no tiene suficientes pastillas.")
        c.pastillas -= c.cantidad
        c.ultima_dispensacion = momento.isoformat(timespec="seconds")
        self._dispensadas.add(f"{momento.date().isoformat()}|{numero}|{horario}")
        return {
            "id": str(uuid.uuid4()),
            "tipo": "dosis_dispensada",
            "dispositivo_id": self.dispositivo_id,
            "medicamento_id": c.medicamento_id,
            "medicamento": c.medicamento,
            "compartimento": numero,
            "cantidad": c.cantidad,
            "horario": horario,
            "fecha": momento.date().isoformat(),
            "rtc": c.ultima_dispensacion,
            "con_luz": self.con_luz,
        }

    # ---------- Energía ----------
    def actualizar_bateria(self, minutos_simulados: float) -> None:
        if self.con_luz:
            self.bateria = min(100.0, self.bateria + CARGA_POR_MINUTO * minutos_simulados)
        else:
            self.bateria = max(0.0, self.bateria - DESCARGA_POR_MINUTO * minutos_simulados)

    @property
    def funcionando(self) -> bool:
        return self.con_luz or self.bateria > 0
