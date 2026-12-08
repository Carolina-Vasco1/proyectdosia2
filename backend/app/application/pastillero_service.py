"""Casos de uso del dominio Pastillero (gemelo digital)."""
from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone

from app.domain.medicamentos.ports import MedicamentoRepository
from app.domain.pastillero.entities import Compartimento, Dispensacion, EstadoPastillero
from app.domain.pastillero.ports import PastilleroGateway, PastilleroRepository

log = logging.getLogger("dosia.pastillero")


class PastilleroService:
    def __init__(self, repo: PastilleroRepository, meds: MedicamentoRepository,
                 gateway: PastilleroGateway | None = None):
        self.repo = repo
        self.meds = meds
        self.gateway = gateway

    # ---------- Backend -> Gemelo ----------
    def construir_programacion(self) -> dict:
        return {
            "tipo": "programacion",
            "enviado_en": datetime.now(timezone.utc).isoformat(),
            "compartimentos": [
                {
                    "numero": m.compartimento,
                    "medicamento_id": m.id,
                    "medicamento": f"{m.nombre} {m.dosis}",
                    "cantidad": m.cantidad,
                    "horarios": m.horarios,
                }
                for m in self.meds.listar() if m.activo
            ],
        }

    def publicar_programacion(self) -> None:
        if self.gateway:
            self.gateway.enviar_programacion(self.construir_programacion())

    def enviar_comando(self, comando: dict) -> None:
        if not self.gateway:
            raise RuntimeError("MQTT no está configurado.")
        self.gateway.enviar_comando(comando)

    # ---------- Gemelo -> Backend (mensajes MQTT) ----------
    def procesar_estado(self, data: dict) -> None:
        estado = EstadoPastillero(
            dispositivo_id=data.get("dispositivo_id", "dosia-01"),
            conectado=bool(data.get("conectado", True)),
            bateria=int(data.get("bateria", 100)),
            con_luz=bool(data.get("con_luz", True)),
            rtc=data.get("rtc"),
            compartimentos=[
                Compartimento(
                    numero=int(c.get("numero", 0)), medicamento_id=c.get("medicamento_id"),
                    medicamento=c.get("medicamento"), pastillas=int(c.get("pastillas", 0)),
                    ultima_dispensacion=c.get("ultima_dispensacion"),
                )
                for c in data.get("compartimentos", [])
            ],
            actualizado_en=datetime.now(timezone.utc),
        )
        self.repo.guardar_estado(estado)

    def marcar_desconectado(self) -> None:
        estado = self.repo.obtener_estado() or EstadoPastillero()
        estado.conectado = False
        estado.actualizado_en = datetime.now(timezone.utc)
        self.repo.guardar_estado(estado)

    def procesar_evento(self, data: dict) -> None:
        if data.get("tipo") == "dosis_dispensada":
            d = Dispensacion(
                id=data.get("id") or str(uuid.uuid4()),
                medicamento_id=data.get("medicamento_id"),
                compartimento=int(data.get("compartimento", 0)),
                horario=data.get("horario", ""),
                rtc=data.get("rtc", ""),
            )
            self.repo.registrar_dispensacion(d)
            log.info("Dosis dispensada: compartimento %s a las %s", d.compartimento, d.horario)
        elif data.get("tipo") == "solicita_programacion":
            self.publicar_programacion()

    # ---------- Consulta para la app ----------
    def resumen(self) -> dict:
        estado = self.repo.obtener_estado() or EstadoPastillero()
        return {
            "dispositivo_id": estado.dispositivo_id,
            "conectado": estado.conectado,
            "bateria": estado.bateria,
            "dias_bateria": estado.dias_bateria,
            "con_luz": estado.con_luz,
            "rtc": estado.rtc,
            "nivel": estado.nivel,
            "compartimentos": [c.__dict__ for c in estado.compartimentos],
            "actualizado_en": estado.actualizado_en.isoformat(),
            "dispensaciones_hoy": [
                {
                    "id": d.id, "medicamento_id": d.medicamento_id, "compartimento": d.compartimento,
                    "horario": d.horario, "rtc": d.rtc, "recibida_en": d.recibida_en.isoformat(),
                }
                for d in self.repo.dispensaciones_de_hoy()
            ],
        }
