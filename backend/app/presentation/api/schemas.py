"""Modelos de entrada/salida de la API (Pydantic)."""
from __future__ import annotations

from datetime import date
from typing import Any

from pydantic import BaseModel, Field


class MedicamentoIn(BaseModel):
    id: str | None = None
    nombre: str = Field(examples=["Metformina"])
    dosis: str = Field(examples=["500 mg"])
    cantidad: int = Field(default=1, examples=[1])
    horarios: list[str] = Field(examples=[["08:00", "20:00"]])
    compartimento: int | None = None


class MedicamentoOut(BaseModel):
    id: str
    nombre: str
    dosis: str
    cantidad: int
    horarios: list[str]
    compartimento: int


class TomaIn(BaseModel):
    id: str | None = None
    medicamento_id: str
    horario: str = Field(examples=["08:00"])
    fecha: date | None = None


class TomaOut(BaseModel):
    id: str
    medicamento_id: str
    fecha: date
    horario: str
    confirmada_en: str


class ComandoIn(BaseModel):
    accion: str = Field(examples=["dispensar"], description="dispensar | cortar_luz | volver_luz | bateria | hora")
    valor: Any | None = None


class PreguntaIn(BaseModel):
    pregunta: str = Field(examples=["¿Puedo tomar ibuprofeno?"])


class EventoSync(BaseModel):
    id: str
    tipo: str = Field(description="medicamento_guardado | medicamento_eliminado | toma_confirmada | toma_deshecha")
    datos: dict
    creado_en: str | None = None


class SyncIn(BaseModel):
    eventos: list[EventoSync] = []
