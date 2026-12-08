"""Casos de uso del dominio Medicamentos."""
from __future__ import annotations

import uuid
from datetime import date, datetime, timezone

from app.config import hoy_local
from app.domain.medicamentos.entities import (
    Medicamento, ReglaDeNegocioError, Toma, compartimento_libre, validar_compartimento_unico,
)
from app.domain.medicamentos.ports import MedicamentoRepository, TomaRepository


class MedicamentosService:
    def __init__(self, meds: MedicamentoRepository, tomas: TomaRepository, al_cambiar=None):
        self.meds = meds
        self.tomas = tomas
        # Callback para avisar al pastillero (se envía la nueva programación por MQTT)
        self.al_cambiar = al_cambiar or (lambda: None)

    # ---------- Medicamentos ----------
    def listar(self) -> list[Medicamento]:
        return sorted(self.meds.listar(), key=lambda m: (m.horarios[0] if m.horarios else "", m.nombre))

    def guardar(self, datos: dict, med_id: str | None = None) -> Medicamento:
        """Crea o actualiza (upsert). Acepta un id generado por la app para funcionar offline."""
        med_id = med_id or datos.get("id") or str(uuid.uuid4())
        existentes = self.meds.listar()
        compartimento = datos.get("compartimento") or compartimento_libre(existentes, excluir_id=med_id)
        med = Medicamento(
            id=med_id,
            nombre=datos.get("nombre", ""),
            dosis=datos.get("dosis", ""),
            cantidad=int(datos.get("cantidad", 1)),
            horarios=list(datos.get("horarios", [])),
            compartimento=int(compartimento),
            activo=True,
            actualizado_en=datetime.now(timezone.utc),
        )
        med.validar()
        validar_compartimento_unico(med, existentes)
        guardado = self.meds.guardar(med)
        self.al_cambiar()
        return guardado

    def eliminar(self, med_id: str) -> None:
        self.meds.eliminar(med_id)
        self.al_cambiar()

    # ---------- Tomas confirmadas por el usuario ----------
    def registrar_toma(self, medicamento_id: str, horario: str, toma_id: str | None = None,
                       fecha: date | None = None, confirmada_en: datetime | None = None) -> Toma:
        if self.meds.obtener(medicamento_id) is None:
            raise ReglaDeNegocioError("El medicamento no existe.")
        toma = Toma(
            id=toma_id or str(uuid.uuid4()),
            medicamento_id=medicamento_id,
            fecha=fecha or hoy_local(),
            horario=horario,
            confirmada_en=confirmada_en or datetime.now(timezone.utc),
        )
        return self.tomas.registrar(toma)

    def deshacer_toma(self, toma_id: str) -> None:
        self.tomas.eliminar(toma_id)

    def tomas_de(self, fecha: date) -> list[Toma]:
        return self.tomas.listar_por_fecha(fecha)
