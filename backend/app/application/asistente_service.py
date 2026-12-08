"""Caso de uso del dominio Asistente: responder preguntas con RAG + reglas de seguridad."""
from __future__ import annotations

import logging

from app.domain.asistente.entities import (
    Respuesta, detectar_interacciones, normalizar, pide_diagnostico_o_cambio, sustancias_en,
)
from app.domain.asistente.ports import BuscadorConocimiento, GeneradorRespuesta
from app.domain.medicamentos.ports import MedicamentoRepository

log = logging.getLogger("dosia.asistente")


def respuesta_extractiva(contexto: list[tuple[str, str]]) -> str:
    """Respaldo sin IA: muestra los fragmentos recuperados más relevantes."""
    if not contexto:
        return ("No encontré información sobre eso en mis documentos. "
                "Pregúntale a tu médico o farmacéutico.")
    # Cada fragmento es "Título · Sección\ntexto": se muestra solo el texto
    partes = [c.split("\n", 1)[-1].strip() for c, _ in contexto[:2]]
    return "\n\n".join(partes)


class AsistenteService:
    def __init__(self, buscador: BuscadorConocimiento, generador: GeneradorRespuesta | None,
                 meds: MedicamentoRepository):
        self.buscador = buscador
        self.generador = generador
        self.meds = meds

    def preguntar(self, pregunta: str) -> Respuesta:
        pregunta = (pregunta or "").strip()
        if not pregunta:
            return Respuesta(texto="Escribe tu pregunta sobre tus pastillas.")

        mis_meds = [f"{m.nombre} {m.dosis}" for m in self.meds.listar() if m.activo]
        alertas = detectar_interacciones(pregunta, mis_meds)

        # "¿Para qué sirve mi pastilla?" -> si no nombra ningún medicamento, se usan los del usuario
        consulta = pregunta
        palabras = normalizar(pregunta).replace("?", " ").split()
        if not sustancias_en(pregunta) and {"mi", "mis"} & set(palabras):
            consulta += " " + " ".join(m.split()[0] for m in mis_meds)
        try:
            contexto = self.buscador.buscar(consulta, k=4)
        except Exception as e:  # noqa: BLE001
            log.warning("Fallo la búsqueda vectorial: %s", e)
            contexto = []

        texto = None
        if self.generador:
            try:
                texto = self.generador.responder(pregunta, contexto, mis_meds)
            except Exception as e:  # noqa: BLE001
                log.warning("Gemini no respondió, se usa respaldo: %s", e)
        if not texto:
            texto = respuesta_extractiva(contexto)

        if pide_diagnostico_o_cambio(pregunta):
            texto = ("No puedo diagnosticar ni cambiar tu tratamiento. "
                     "Eso lo decide tu médico. ") + texto

        fuentes = sorted({f for _, f in contexto})
        return Respuesta(texto=texto, alertas=alertas, fuentes=fuentes)
