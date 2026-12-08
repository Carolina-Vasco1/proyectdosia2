"""Adaptador MQTT (paho-mqtt + Mosquitto).

- Implementa el puerto PastilleroGateway (backend -> gemelo).
- Escucha los tópicos del gemelo y llama al caso de uso correspondiente (gemelo -> backend).
"""
from __future__ import annotations

import json
import logging
from typing import Callable

import paho.mqtt.client as mqtt

from app.config import (
    TOPIC_COMANDO, TOPIC_CONEXION, TOPIC_ESTADO, TOPIC_EVENTOS, TOPIC_PROGRAMACION, settings,
)

log = logging.getLogger("dosia.mqtt")


class MqttPastilleroGateway:
    def __init__(self):
        self.client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id="dosia-backend")
        self.client.on_connect = self._on_connect
        self.client.on_message = self._on_message
        self.client.on_disconnect = lambda *a: log.warning("Desconectado del broker MQTT")
        self.client.reconnect_delay_set(min_delay=1, max_delay=10)
        self.on_estado: Callable[[dict], None] = lambda d: None
        self.on_evento: Callable[[dict], None] = lambda d: None
        self.on_desconexion_gemelo: Callable[[], None] = lambda: None
        self.on_conectado: Callable[[], None] = lambda: None
        self.conectado = False

    # ---------- ciclo de vida ----------
    def iniciar(self) -> None:
        log.info("Conectando a MQTT %s:%s ...", settings.MQTT_HOST, settings.MQTT_PORT)
        self.client.connect_async(settings.MQTT_HOST, settings.MQTT_PORT, keepalive=30)
        self.client.loop_start()

    def detener(self) -> None:
        self.client.loop_stop()
        self.client.disconnect()

    def _on_connect(self, client, userdata, flags, reason_code, properties):
        if reason_code.is_failure:
            log.error("MQTT rechazó la conexión: %s", reason_code)
            return
        self.conectado = True
        log.info("Conectado a Mosquitto")
        client.subscribe([(TOPIC_ESTADO, 1), (TOPIC_EVENTOS, 1), (TOPIC_CONEXION, 1)])
        self.on_conectado()

    def _on_message(self, client, userdata, msg):
        try:
            texto = msg.payload.decode("utf-8")
            if msg.topic == TOPIC_CONEXION:
                if texto.strip().strip('"') == "offline":
                    self.on_desconexion_gemelo()
                return
            data = json.loads(texto)
            if msg.topic == TOPIC_ESTADO:
                self.on_estado(data)
            elif msg.topic == TOPIC_EVENTOS:
                self.on_evento(data)
        except Exception as e:  # noqa: BLE001
            log.exception("Error procesando mensaje MQTT en %s: %s", msg.topic, e)

    # ---------- puerto PastilleroGateway ----------
    def enviar_programacion(self, programacion: dict) -> None:
        # retain=True: si el gemelo se conecta después, recibe la última programación
        self.client.publish(TOPIC_PROGRAMACION, json.dumps(programacion), qos=1, retain=True)
        log.info("Programación enviada (%d compartimentos)", len(programacion["compartimentos"]))

    def enviar_comando(self, comando: dict) -> None:
        self.client.publish(TOPIC_COMANDO, json.dumps(comando), qos=1)
