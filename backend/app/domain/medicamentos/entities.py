"""Dominio MEDICAMENTOS: entidades y reglas de negocio.

Aquí no hay FastAPI, ni Supabase, ni MQTT: solo Python puro.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import date, datetime, timezone

HORARIO_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
MAX_COMPARTIMENTOS = 6


class ReglaDeNegocioError(ValueError):
    """Se lanza cuando un dato rompe una regla del dominio."""


@dataclass
class Medicamento:
    id: str
    nombre: str
    dosis: str                    # Ej: "500 mg"
    cantidad: int                 # Pastillas por toma
    horarios: list[str]           # Ej: ["08:00", "20:00"]
    compartimento: int            # Compartimento del pastillero (1..6)
    activo: bool = True
    actualizado_en: datetime = field(default_factory=lambda: datetime.now(timezone.utc))

    def validar(self) -> None:
        if not self.nombre or not self.nombre.strip():
            raise ReglaDeNegocioError("El medicamento necesita un nombre.")
        if not self.dosis or not self.dosis.strip():
            raise ReglaDeNegocioError("Indica la dosis (por ejemplo: 500 mg).")
        if self.cantidad < 1 or self.cantidad > 10:
            raise ReglaDeNegocioError("La cantidad por toma debe estar entre 1 y 10.")
        if not self.horarios:
            raise ReglaDeNegocioError("Agrega al menos un horario.")
        for h in self.horarios:
            if not HORARIO_RE.match(h):
                raise ReglaDeNegocioError(f"Horario inválido: {h}. Usa el formato HH:MM.")
        if len(set(self.horarios)) != len(self.horarios):
            raise ReglaDeNegocioError("Hay horarios repetidos.")
        if not 1 <= self.compartimento <= MAX_COMPARTIMENTOS:
            raise ReglaDeNegocioError(f"El compartimento debe estar entre 1 y {MAX_COMPARTIMENTOS}.")
        self.nombre = self.nombre.strip()
        self.dosis = self.dosis.strip()
        self.horarios = sorted(self.horarios)


@dataclass
class Toma:
    """Una toma CONFIRMADA por el usuario (botón "Ya la tomé").

    No confundir con una Dispensacion (dominio pastillero), que solo indica
    que el dispositivo dejó la pastilla lista.
    """
    id: str
    medicamento_id: str
    fecha: date
    horario: str
    confirmada_en: datetime


def compartimento_libre(medicamentos: list[Medicamento], excluir_id: str | None = None) -> int:
    """Regla: cada medicamento activo ocupa un compartimento distinto."""
    ocupados = {m.compartimento for m in medicamentos if m.activo and m.id != excluir_id}
    for n in range(1, MAX_COMPARTIMENTOS + 1):
        if n not in ocupados:
            return n
    raise ReglaDeNegocioError("El pastillero ya no tiene compartimentos libres.")


def validar_compartimento_unico(med: Medicamento, medicamentos: list[Medicamento]) -> None:
    for m in medicamentos:
        if m.activo and m.id != med.id and m.compartimento == med.compartimento:
            raise ReglaDeNegocioError(
                f"El compartimento {med.compartimento} ya lo usa {m.nombre}."
            )
