"""Adaptador MQTT del gemelo digital (implementa el puerto Publicador)."""
from __future__ import annotations

import json
import logging
import threading
from typing import Callable

import paho.mqtt.client as mqtt

TOPIC_PROGRAMACION = "dosia/pastillero/programacion"
TOPIC_COMANDO = "dosia/pastillero/comando"
TOPIC_ESTADO = "dosia/pastillero/estado"
TOPIC_EVENTOS = "dosia/pastillero/eventos"
TOPIC_CONEXION = "dosia/pastillero/conexion"

log = logging.getLogger("gemelo.mqtt")


class MqttPublicador:
    def __init__(self, host: str, port: int, dispositivo_id: str = "dosia-01"):
        self.host, self.port = host, port
        self.client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=f"gemelo-{dispositivo_id}")
        # Last Will: si el pastillero se cae sin avisar, el broker publica "offline"
        self.client.will_set(TOPIC_CONEXION, "offline", qos=1, retain=True)
        self.client.on_connect = self._on_connect
        self.client.on_disconnect = self._on_disconnect
        self.client.on_message = self._on_message
        self.client.reconnect_delay_set(min_delay=1, max_delay=10)
        self._conectado = False
        self._red_habilitada = True
        self.on_programacion: Callable[[dict], None] = lambda d: None
        self.on_comando: Callable[[dict], None] = lambda d: None
        self.on_reconexion: Callable[[], None] = lambda: None

    @property
    def conectado(self) -> bool:
        return self._conectado and self._red_habilitada

    def iniciar(self) -> None:
        self.client.connect_async(self.host, self.port, keepalive=15)
        self.client.loop_start()

    def detener(self) -> None:
        self.client.publish(TOPIC_CONEXION, "offline", qos=1, retain=True)
        self.client.loop_stop()
        self.client.disconnect()

    # ---------- callbacks ----------
    def _on_connect(self, client, userdata, flags, reason_code, properties):
        if reason_code.is_failure:
            log.error("Conexión rechazada: %s", reason_code)
            return
        self._conectado = True
        client.publish(TOPIC_CONEXION, "online", qos=1, retain=True)
        client.subscribe([(TOPIC_PROGRAMACION, 1), (TOPIC_COMANDO, 1)])
        print(f"✅ Conectado a Mosquitto en {self.host}:{self.port}", flush=True)
        self.on_reconexion()

    def _on_disconnect(self, client, userdata, flags, reason_code, properties):
        self._conectado = False

    def _on_message(self, client, userdata, msg):
        try:
            data = json.loads(msg.payload.decode("utf-8"))
        except json.JSONDecodeError:
            return
        if msg.topic == TOPIC_PROGRAMACION:
            self.on_programacion(data)
        elif msg.topic == TOPIC_COMANDO:
            # Se ejecuta en otro hilo para no bloquear el hilo de red de MQTT
            threading.Thread(target=self.on_comando, args=(data,), daemon=True).start()

    # ---------- puerto Publicador ----------
    def publicar_estado(self, estado: dict) -> None:
        self.client.publish(TOPIC_ESTADO, json.dumps(estado), qos=0, retain=True)

    def publicar_evento(self, evento: dict) -> bool:
        if not self.conectado:
            return False
        info = self.client.publish(TOPIC_EVENTOS, json.dumps(evento), qos=1)
        return info.rc == mqtt.MQTT_ERR_SUCCESS

    def desconectar_red(self) -> None:
        """Simula que se cae el internet. Un equipo real dejaría de responder y el broker
        publicaría el Last Will tras el keepalive; aquí lo avisamos de inmediato para la demo."""
        self._red_habilitada = False  # desde ya, los eventos nuevos van a la cola
        if self._conectado:
            info = self.client.publish(TOPIC_CONEXION, "offline", qos=1, retain=True)
            try:
                info.wait_for_publish(timeout=2)
            except (RuntimeError, ValueError):
                pass
        self.client.disconnect()
        self.client.loop_stop()
        self._conectado = False

    def reconectar_red(self) -> None:
        self._red_habilitada = True
        self.client.connect_async(self.host, self.port, keepalive=15)
        self.client.loop_start()
