from __future__ import annotations

from typing import Protocol


class BuscadorConocimiento(Protocol):
    """Recupera fragmentos de documentos farmacológicos (la 'R' de RAG)."""
    def buscar(self, consulta: str, k: int = 4) -> list[tuple[str, str]]:
        """Devuelve [(contenido, fuente)]."""
        ...


class GeneradorRespuesta(Protocol):
    """Redacta la respuesta usando solo el contexto recuperado (la 'G' de RAG)."""
    def responder(self, pregunta: str, contexto: list[tuple[str, str]], medicamentos: list[str]) -> str: ...
