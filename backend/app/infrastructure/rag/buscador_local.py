"""Buscador de RESPALDO por palabras clave (sin internet ni claves).

Implementa el puerto BuscadorConocimiento. Se usa si Supabase/Gemini no están
configurados, para que la demo del asistente funcione siempre.
"""
from __future__ import annotations

import math
import re
from collections import Counter

from app.domain.asistente.entities import normalizar

from .documentos import cargar_fragmentos

VACIAS = set("""de la el los las un una y o que en para por con sin mi mis tu tus se es son
puedo puede como cual cuales hacer si me te lo le al del esta este estos estas tomar
pastilla pastillas medicamento medicamentos
""".split())


def _tokens(texto: str) -> list[str]:
    # Raíz simple: las primeras 5 letras ("olvidé" y "olvido" -> "olvid")
    return [t[:5] for t in re.findall(r"[a-z0-9]+", normalizar(texto)) if t not in VACIAS and len(t) > 2]


class BuscadorLocal:
    def __init__(self):
        self.fragmentos = cargar_fragmentos()
        self.tokens = [Counter(_tokens(t)) for t, _ in self.fragmentos]
        n = len(self.fragmentos) or 1
        df = Counter(tok for c in self.tokens for tok in c)
        self.idf = {tok: math.log(1 + n / f) for tok, f in df.items()}

    def buscar(self, consulta: str, k: int = 4) -> list[tuple[str, str]]:
        q = _tokens(consulta)
        puntajes = []
        for i, c in enumerate(self.tokens):
            s = sum(self.idf.get(t, 0) * (1 + math.log(c[t])) for t in q if c[t])
            if s > 0:
                puntajes.append((s, i))
        puntajes.sort(reverse=True)
        return [self.fragmentos[i] for _, i in puntajes[:k]]
