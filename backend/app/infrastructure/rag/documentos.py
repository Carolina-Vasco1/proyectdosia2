"""Carga los documentos farmacológicos (data/farmacos/*.md) y los divide en fragmentos."""
from __future__ import annotations

from pathlib import Path

CARPETA = Path(__file__).resolve().parents[3] / "data" / "farmacos"


def cargar_fragmentos() -> list[tuple[str, str]]:
    """Devuelve [(texto, fuente)]. Cada sección '## ' de un archivo es un fragmento."""
    fragmentos: list[tuple[str, str]] = []
    for archivo in sorted(CARPETA.glob("*.md")):
        texto = archivo.read_text(encoding="utf-8")
        titulo = texto.splitlines()[0].lstrip("# ").strip() if texto else archivo.stem
        for seccion in texto.split("\n## ")[1:]:
            encabezado, _, cuerpo = seccion.strip().partition("\n")
            fragmentos.append((f"{titulo} · {encabezado.strip()}\n{cuerpo.strip()}", archivo.name))
    return fragmentos
