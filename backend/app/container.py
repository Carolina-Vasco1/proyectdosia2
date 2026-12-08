"""Raíz de composición: aquí se "enchufan" los adaptadores a los puertos.

Es el único lugar que decide si se usa Supabase o memoria, Gemini o el
buscador local. Cambiar de tecnología = cambiar este archivo.
"""
from __future__ import annotations

import logging

from app.application.asistente_service import AsistenteService
from app.application.medicamentos_service import MedicamentosService
from app.application.pastillero_service import PastilleroService
from app.application.sync_service import SyncService
from app.config import settings
from app.infrastructure.rag.buscador_local import BuscadorLocal

log = logging.getLogger("dosia")


class Container:
    def __init__(self):
        # ---------- Persistencia ----------
        if settings.usa_supabase:
            from app.infrastructure.persistencia.supabase_repos import (
                MedicamentoRepoSupabase, PastilleroRepoSupabase, TomaRepoSupabase, cliente_supabase,
            )
            db = cliente_supabase()
            self.med_repo = MedicamentoRepoSupabase(db)
            self.toma_repo = TomaRepoSupabase(db)
            self.pastillero_repo = PastilleroRepoSupabase(db)
            log.info("Persistencia: Supabase")
        else:
            from app.infrastructure.persistencia.memoria import (
                MedicamentoRepoMemoria, PastilleroRepoMemoria, TomaRepoMemoria,
            )
            self.med_repo = MedicamentoRepoMemoria()
            self.toma_repo = TomaRepoMemoria()
            self.pastillero_repo = PastilleroRepoMemoria()
            log.warning("Persistencia: MEMORIA (modo demo). Configura SUPABASE_URL y SUPABASE_KEY.")

        # ---------- MQTT ----------
        self.mqtt = None
        if settings.MQTT_ENABLED:
            from app.infrastructure.mqtt.mqtt_gateway import MqttPastilleroGateway
            self.mqtt = MqttPastilleroGateway()

        # ---------- Casos de uso ----------
        self.pastillero = PastilleroService(self.pastillero_repo, self.med_repo, self.mqtt)
        self.medicamentos = MedicamentosService(
            self.med_repo, self.toma_repo, al_cambiar=self.pastillero.publicar_programacion
        )
        self.sync = SyncService(self.medicamentos)

        # ---------- RAG ----------
        buscador, generador = BuscadorLocal(), None
        if settings.usa_gemini:
            from app.infrastructure.rag.rag_gemini import BuscadorVectorialSupabase, GeneradorGemini
            generador = GeneradorGemini()
            if settings.usa_supabase:
                from app.infrastructure.persistencia.supabase_repos import cliente_supabase
                buscador = _BuscadorConRespaldo(BuscadorVectorialSupabase(cliente_supabase()), buscador)
            log.info("Asistente: Gemini (%s)", settings.GEMINI_MODEL)
        else:
            log.warning("Asistente: sin GOOGLE_API_KEY, se usará respuesta extractiva local.")
        self.asistente = AsistenteService(buscador, generador, self.med_repo)

        # Conectar callbacks MQTT -> casos de uso
        if self.mqtt:
            self.mqtt.on_estado = self.pastillero.procesar_estado
            self.mqtt.on_evento = self.pastillero.procesar_evento
            self.mqtt.on_desconexion_gemelo = self.pastillero.marcar_desconectado
            self.mqtt.on_conectado = self.pastillero.publicar_programacion


class _BuscadorConRespaldo:
    """Usa pgvector; si falla o no devuelve nada, usa el buscador local."""

    def __init__(self, principal, respaldo):
        self.principal, self.respaldo = principal, respaldo

    def buscar(self, consulta, k=4):
        try:
            r = self.principal.buscar(consulta, k)
            if r:
                return r
        except Exception as e:  # noqa: BLE001
            log.warning("pgvector no disponible (%s); uso buscador local", e)
        return self.respaldo.buscar(consulta, k)


container = Container()
