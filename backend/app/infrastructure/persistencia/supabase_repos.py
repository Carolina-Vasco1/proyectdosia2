"""Adaptadores de SUPABASE (PostgreSQL) para los puertos del dominio."""
from __future__ import annotations

import logging
import time
from datetime import date, datetime, time as dtime
from zoneinfo import ZoneInfo

from supabase import Client, create_client

from app.config import hoy_local, settings
from app.domain.medicamentos.entities import Medicamento, Toma
from app.domain.pastillero.entities import Compartimento, Dispensacion, EstadoPastillero

log = logging.getLogger("dosia.supabase")

_cliente: Client | None = None


def cliente_supabase() -> Client:
    global _cliente
    if _cliente is None:
        _cliente = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
    return _cliente


def _dt(valor: str | None) -> datetime:
    return datetime.fromisoformat(valor.replace("Z", "+00:00")) if valor else datetime.now()


# ------------------------------------------------------------------ Medicamentos
class MedicamentoRepoSupabase:
    tabla = "medicamentos"

    def __init__(self, client: Client):
        self.db = client

    @staticmethod
    def _a_entidad(r: dict) -> Medicamento:
        return Medicamento(
            id=r["id"], nombre=r["nombre"], dosis=r["dosis"], cantidad=r["cantidad"],
            horarios=r["horarios"] or [], compartimento=r["compartimento"],
            activo=r.get("activo", True), actualizado_en=_dt(r.get("actualizado_en")),
        )

    def listar(self):
        filas = self.db.table(self.tabla).select("*").eq("activo", True).execute().data
        return [self._a_entidad(r) for r in filas]

    def obtener(self, med_id):
        filas = self.db.table(self.tabla).select("*").eq("id", med_id).limit(1).execute().data
        return self._a_entidad(filas[0]) if filas else None

    def guardar(self, med):
        self.db.table(self.tabla).upsert({
            "id": med.id, "nombre": med.nombre, "dosis": med.dosis, "cantidad": med.cantidad,
            "horarios": med.horarios, "compartimento": med.compartimento, "activo": med.activo,
            "actualizado_en": med.actualizado_en.isoformat(),
        }).execute()
        return med

    def eliminar(self, med_id):
        # Borrado lógico: se conserva el historial de tomas
        self.db.table(self.tabla).update({"activo": False}).eq("id", med_id).execute()


# ------------------------------------------------------------------ Tomas
class TomaRepoSupabase:
    tabla = "tomas"

    def __init__(self, client: Client):
        self.db = client

    def registrar(self, toma):
        self.db.table(self.tabla).upsert({
            "id": toma.id, "medicamento_id": toma.medicamento_id, "fecha": toma.fecha.isoformat(),
            "horario": toma.horario, "confirmada_en": toma.confirmada_en.isoformat(),
        }).execute()
        return toma

    def eliminar(self, toma_id):
        self.db.table(self.tabla).delete().eq("id", toma_id).execute()

    def listar_por_fecha(self, fecha: date):
        filas = self.db.table(self.tabla).select("*").eq("fecha", fecha.isoformat()).execute().data
        return [
            Toma(id=r["id"], medicamento_id=r["medicamento_id"], fecha=date.fromisoformat(r["fecha"]),
                 horario=r["horario"], confirmada_en=_dt(r["confirmada_en"]))
            for r in filas
        ]


# ------------------------------------------------------------------ Pastillero
class PastilleroRepoSupabase:
    """Guarda el último estado en memoria (lecturas rápidas) y lo persiste en
    Supabase como máximo cada 15 s o cuando cambia la conexión."""

    def __init__(self, client: Client):
        self.db = client
        self._estado: EstadoPastillero | None = None
        self._ultimo_guardado = 0.0

    def guardar_estado(self, estado):
        anterior = self._estado
        self._estado = estado
        cambio_conexion = anterior is None or anterior.conectado != estado.conectado
        if cambio_conexion or time.monotonic() - self._ultimo_guardado > 15:
            self._ultimo_guardado = time.monotonic()
            try:
                self.db.table("pastillero_estado").upsert({
                    "dispositivo_id": estado.dispositivo_id, "conectado": estado.conectado,
                    "bateria": estado.bateria, "con_luz": estado.con_luz, "rtc": estado.rtc,
                    "compartimentos": [c.__dict__ for c in estado.compartimentos],
                    "actualizado_en": estado.actualizado_en.isoformat(),
                }).execute()
            except Exception as e:  # noqa: BLE001
                log.warning("No se pudo guardar el estado del pastillero: %s", e)

    def obtener_estado(self):
        if self._estado is None:
            filas = self.db.table("pastillero_estado").select("*").limit(1).execute().data
            if filas:
                r = filas[0]
                self._estado = EstadoPastillero(
                    dispositivo_id=r["dispositivo_id"], conectado=False, bateria=r["bateria"],
                    con_luz=r["con_luz"], rtc=r["rtc"],
                    compartimentos=[Compartimento(**c) for c in r["compartimentos"] or []],
                    actualizado_en=_dt(r["actualizado_en"]),
                )
        return self._estado

    def registrar_dispensacion(self, d):
        self.db.table("dispensaciones").upsert({
            "id": d.id, "medicamento_id": d.medicamento_id, "compartimento": d.compartimento,
            "horario": d.horario, "rtc": d.rtc, "recibida_en": d.recibida_en.isoformat(),
        }).execute()

    def dispensaciones_de_hoy(self):
        tz = ZoneInfo(settings.TIMEZONE)
        inicio = datetime.combine(hoy_local(), dtime.min, tzinfo=tz)
        filas = (self.db.table("dispensaciones").select("*")
                 .gte("recibida_en", inicio.isoformat()).execute().data)
        return [
            Dispensacion(id=r["id"], medicamento_id=r["medicamento_id"], compartimento=r["compartimento"],
                         horario=r["horario"], rtc=r["rtc"], recibida_en=_dt(r["recibida_en"]))
            for r in filas
        ]
