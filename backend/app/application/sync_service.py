"""Caso de uso de SINCRONIZACIÓN offline.

La app guarda localmente los cambios hechos sin internet (eventos pendientes)
y, al volver la conexión, los envía en lote. Todas las operaciones son
idempotentes (se pueden repetir sin duplicar datos) porque usan el id del evento.
"""
from __future__ import annotations

from datetime import date, datetime

from app.application.medicamentos_service import MedicamentosService
from app.domain.medicamentos.entities import ReglaDeNegocioError


class SyncService:
    def __init__(self, medicamentos: MedicamentosService):
        self.medicamentos = medicamentos

    def aplicar(self, eventos: list[dict]) -> list[dict]:
        resultados = []
        for ev in eventos:
            tipo, datos = ev.get("tipo"), ev.get("datos", {})
            try:
                if tipo == "medicamento_guardado":
                    try:
                        self.medicamentos.guardar(datos, med_id=datos.get("id"))
                    except ReglaDeNegocioError as e:
                        if "compartimento" not in str(e).lower():
                            raise
                        # El teléfono eligió un compartimento que ya está ocupado en el servidor
                        # (pasa si se registró sin internet): se le asigna otro libre.
                        self.medicamentos.guardar({**datos, "compartimento": None}, med_id=datos.get("id"))
                elif tipo == "medicamento_eliminado":
                    self.medicamentos.eliminar(datos["id"])
                elif tipo == "toma_confirmada":
                    self.medicamentos.registrar_toma(
                        medicamento_id=datos["medicamento_id"],
                        horario=datos["horario"],
                        toma_id=datos["id"],
                        fecha=date.fromisoformat(datos["fecha"]),
                        confirmada_en=datetime.fromisoformat(datos["confirmada_en"].replace("Z", "+00:00")),
                    )
                elif tipo == "toma_deshecha":
                    self.medicamentos.deshacer_toma(datos["id"])
                else:
                    raise ReglaDeNegocioError(f"Tipo de evento desconocido: {tipo}")
                resultados.append({"id": ev.get("id"), "ok": True})
            except (ReglaDeNegocioError, KeyError, ValueError) as e:
                # Un evento inválido no debe bloquear la cola: se informa y se descarta.
                resultados.append({"id": ev.get("id"), "ok": False, "error": str(e)})
        return resultados
