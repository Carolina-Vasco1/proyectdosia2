"""Gemelo digital del pastillero DOSIA.

Ejecutar desde la carpeta digital_twin:
    python main.py                 # reloj en tiempo real
    python main.py --velocidad 60  # 1 segundo real = 1 minuto simulado
    python main.py --hora 07:58    # empieza el RTC a esa hora
"""
from __future__ import annotations

import argparse
import logging
import os
import signal
import threading
from datetime import datetime

from dotenv import load_dotenv

from application.simulador import Simulador
from domain.pastillero import Pastillero
from domain.rtc import RelojRTC
from infrastructure.mqtt_adapter import MqttPublicador
from infrastructure.zumbador import sonar_zumbador
from presentation.consola import dibujar, iniciar_consola


def main() -> None:
    load_dotenv()
    parser = argparse.ArgumentParser(description="Gemelo digital del pastillero DOSIA")
    parser.add_argument("--velocidad", type=float, default=float(os.getenv("RTC_VELOCIDAD", "1")))
    parser.add_argument("--hora", type=str, default=None, help="Hora inicial del RTC (HH:MM)")
    args = parser.parse_args()
    logging.basicConfig(level=logging.WARNING)

    inicio = datetime.now()
    if args.hora:
        h, m = map(int, args.hora.split(":"))
        inicio = inicio.replace(hour=h, minute=m, second=0)

    pastillero = Pastillero(dispositivo_id=os.getenv("DISPOSITIVO_ID", "dosia-01"))
    rtc = RelojRTC(inicio, velocidad=args.velocidad)
    mqtt = MqttPublicador(os.getenv("MQTT_HOST", "localhost"), int(os.getenv("MQTT_PORT", "1883")),
                          pastillero.dispositivo_id)
    sim = Simulador(pastillero, rtc, mqtt)

    # Conectar adaptador -> casos de uso
    mqtt.on_programacion = sim.aplicar_programacion
    mqtt.on_comando = sim.ejecutar_comando
    mqtt.on_reconexion = sim.vaciar_cola
    sim.on_alarma = lambda _evento: sonar_zumbador()

    print("🩺 DOSIA · Gemelo digital del pastillero")
    print("   «Tu tratamiento sigue, aunque se vaya la luz»")
    mqtt.iniciar()

    detener = threading.Event()

    def salir(*_):
        detener.set()

    signal.signal(signal.SIGINT, salir)
    iniciar_consola(sim, salir)

    while not detener.is_set():
        sim.tick()
        detener.wait(1)

    print(dibujar(sim))
    mqtt.detener()
    print("Gemelo detenido.")


if __name__ == "__main__":
    main()
