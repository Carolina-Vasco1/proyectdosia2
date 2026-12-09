"""PRESENTACIÓN WEB: visor 3D del gemelo digital (Three.js servido por FastAPI).

Abrir en el navegador:  http://<IP-de-la-PC>:8000/gemelo
"""
from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

CARPETA = Path(__file__).resolve().parent
router = APIRouter()

"""Devuelve el visor 3D del gemelo digital (Three.js)."""
@router.get("/gemelo", include_in_schema=False)
def visor_3d():
    return FileResponse(CARPETA / "gemelo3d.html", media_type="text/html")

def registrar(app: FastAPI) -> None:
    # Three.js va incluido en el proyecto: el visor funciona aunque no haya internet
    app.mount("/gemelo/vendor", StaticFiles(directory=CARPETA / "vendor"), name="vendor3d")
    app.include_router(router)
