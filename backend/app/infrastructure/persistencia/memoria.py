"""Adaptadores en MEMORIA (modo demo sin Supabase).

Implementan los mismos puertos que los adaptadores de Supabase, así el resto
del sistema no cambia. Útil para probar en clase si no hay credenciales.
"""
from __future__ import annotations

from datetime import date
from zoneinfo import ZoneInfo

from app.config import hoy_local, settings
from app.domain.medicamentos.entities import Medicamento, Toma
from app.domain.pastillero.entities import Dispensacion, EstadoPastillero


class MedicamentoRepoMemoria:
    def __init__(self):
        self._datos: dict[str, Medicamento] = {}

    def listar(self):
        return list(self._datos.values())

    def obtener(self, med_id):
        return self._datos.get(med_id)

    def guardar(self, med):
        self._datos[med.id] = med
        return med

    def eliminar(self, med_id):
        self._datos.pop(med_id, None)


class TomaRepoMemoria:
    def __init__(self):
        self._datos: dict[str, Toma] = {}

    def registrar(self, toma):
        self._datos[toma.id] = toma
        return toma

    def eliminar(self, toma_id):
        self._datos.pop(toma_id, None)

    def listar_por_fecha(self, fecha: date):
        return [t for t in self._datos.values() if t.fecha == fecha]


class PastilleroRepoMemoria:
    def __init__(self):
        self._estado: EstadoPastillero | None = None
        self._dispensaciones: dict[str, Dispensacion] = {}

    def guardar_estado(self, estado):
        self._estado = estado

    def obtener_estado(self):
        return self._estado

    def registrar_dispensacion(self, d):
        self._dispensaciones[d.id] = d

    def dispensaciones_de_hoy(self):
        tz = ZoneInfo(settings.TIMEZONE)
        hoy = hoy_local()
        return [d for d in self._dispensaciones.values() if d.recibida_en.astimezone(tz).date() == hoy]
