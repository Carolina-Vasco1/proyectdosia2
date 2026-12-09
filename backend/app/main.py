"""Punto de entrada del backend DOSIA.

Ejecutar:  uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
"""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.container import container
from app.domain.medicamentos.entities import ReglaDeNegocioError
from app.presentation.api.routers import router
from app.presentation.web import rutas as web

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")


@asynccontextmanager
async def lifespan(_: FastAPI):
    if container.mqtt:
        container.mqtt.iniciar()
    yield
    if container.mqtt:
        container.mqtt.detener()


app = FastAPI(
    title="DOSIA API",
    description="Tu tratamiento sigue, aunque se vaya la luz.",
    version="1.0.0",
    lifespan=lifespan,
)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


@app.exception_handler(ReglaDeNegocioError)
async def regla_handler(_: Request, exc: ReglaDeNegocioError):
    return JSONResponse(status_code=422, content={"detail": str(exc)})


app.include_router(router)
web.registrar(app)  # visor 3D: http://localhost:8000/gemelo
