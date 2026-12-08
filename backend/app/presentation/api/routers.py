"""Capa de PRESENTACIÓN del backend: endpoints HTTP (adaptador de entrada)."""
from __future__ import annotations

from datetime import date

from fastapi import APIRouter, HTTPException

from app.config import hoy_local
from app.container import container
from app.domain.medicamentos.entities import Medicamento, Toma

from .schemas import ComandoIn, MedicamentoIn, MedicamentoOut, PreguntaIn, SyncIn, TomaIn, TomaOut

router = APIRouter()


def med_out(m: Medicamento) -> dict:
    return MedicamentoOut(id=m.id, nombre=m.nombre, dosis=m.dosis, cantidad=m.cantidad,
                          horarios=m.horarios, compartimento=m.compartimento).model_dump()


def toma_out(t: Toma) -> dict:
    return TomaOut(id=t.id, medicamento_id=t.medicamento_id, fecha=t.fecha, horario=t.horario,
                   confirmada_en=t.confirmada_en.isoformat()).model_dump(mode="json")


# ------------------------------------------------------------------ General
@router.get("/health", tags=["General"])
def health():
    return {"ok": True, "mqtt": bool(container.mqtt and container.mqtt.conectado)}


# ------------------------------------------------------------------ Medicamentos
@router.get("/medicamentos", tags=["Medicamentos"])
def listar_medicamentos():
    return [med_out(m) for m in container.medicamentos.listar()]


@router.post("/medicamentos", tags=["Medicamentos"], status_code=201)
def crear_medicamento(body: MedicamentoIn):
    return med_out(container.medicamentos.guardar(body.model_dump()))


@router.put("/medicamentos/{med_id}", tags=["Medicamentos"])
def actualizar_medicamento(med_id: str, body: MedicamentoIn):
    if container.med_repo.obtener(med_id) is None:
        raise HTTPException(404, "Medicamento no encontrado")
    return med_out(container.medicamentos.guardar(body.model_dump(), med_id=med_id))


@router.delete("/medicamentos/{med_id}", tags=["Medicamentos"], status_code=204)
def eliminar_medicamento(med_id: str):
    container.medicamentos.eliminar(med_id)


# ------------------------------------------------------------------ Tomas (confirmadas)
@router.get("/tomas", tags=["Tomas"])
def listar_tomas(fecha: date | None = None):
    return [toma_out(t) for t in container.medicamentos.tomas_de(fecha or hoy_local())]


@router.post("/tomas", tags=["Tomas"], status_code=201)
def registrar_toma(body: TomaIn):
    return toma_out(container.medicamentos.registrar_toma(
        body.medicamento_id, body.horario, toma_id=body.id, fecha=body.fecha))


@router.delete("/tomas/{toma_id}", tags=["Tomas"], status_code=204)
def deshacer_toma(toma_id: str):
    container.medicamentos.deshacer_toma(toma_id)


# ------------------------------------------------------------------ Pastillero (gemelo digital)
@router.get("/pastillero/estado", tags=["Pastillero"])
def estado_pastillero():
    return container.pastillero.resumen()


@router.post("/pastillero/comando", tags=["Pastillero"])
def comando_pastillero(body: ComandoIn):
    try:
        container.pastillero.enviar_comando(body.model_dump())
    except RuntimeError as e:
        raise HTTPException(503, str(e)) from e
    return {"enviado": True}


@router.get("/pastillero/programacion", tags=["Pastillero"])
def ver_programacion():
    return container.pastillero.construir_programacion()


# ------------------------------------------------------------------ Asistente RAG
@router.post("/asistente/preguntar", tags=["Asistente"])
def preguntar(body: PreguntaIn):
    r = container.asistente.preguntar(body.pregunta)
    return {
        "texto": r.texto,
        "alertas": [a.__dict__ for a in r.alertas],
        "fuentes": r.fuentes,
        "aviso": r.aviso,
    }


# ------------------------------------------------------------------ Sincronización offline
@router.post("/sync", tags=["Sincronización"])
def sincronizar(body: SyncIn):
    resultados = container.sync.aplicar([e.model_dump() for e in body.eventos])
    return {
        "resultados": resultados,
        "medicamentos": [med_out(m) for m in container.medicamentos.listar()],
        "tomas_hoy": [toma_out(t) for t in container.medicamentos.tomas_de(hoy_local())],
        "fecha": hoy_local().isoformat(),
    }
