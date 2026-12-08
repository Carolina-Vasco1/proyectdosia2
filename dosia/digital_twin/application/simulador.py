"""Casos de uso del gemelo digital.

El simulador avanza el reloj RTC, dispensa cuando llega el horario, gasta o
carga la batería y publica estado/eventos. Si no hay conexión, guarda los
eventos en una cola y los envía al reconectarse (resiliencia).
"""
from __future__ import annotations

import logging
import threading
import time
from datetime import datetime, timedelta
from typing import Protocol

from domain.pastillero import Pastillero
from domain.rtc import RelojRTC

log = logging.getLogger("gemelo")


class Publicador(Protocol):
    """Puerto de salida: hacia el broker MQTT."""
    @property
    def conectado(self) -> bool: ...
    def publicar_estado(self, estado: dict) -> None: ...
    def publicar_evento(self, evento: dict) -> bool: ...
    def desconectar_red(self) -> None: ...
    def reconectar_red(self) -> None: ...


class Simulador:
    def __init__(self, pastillero: Pastillero, rtc: RelojRTC, publicador: Publicador):
        self.p = pastillero
        self.rtc = rtc
        self.pub = publicador
        self.cola: list[dict] = []          # eventos pendientes sin conexión
        self._ultimo_minuto = rtc.ahora().replace(second=0, microsecond=0)
        self._ultimo_rtc = rtc.ahora()
        self._ultimo_estado = 0.0
        self._lock = threading.RLock()
        self.on_mensaje = lambda texto: print(texto, flush=True)
        self.on_alarma = lambda evento: None   # zumbador del pastillero

    # ---------- bucle principal (1 vez por segundo real) ----------
    def tick(self) -> None:
        with self._lock:
            ahora = self.rtc.ahora()
            minutos = max(0.0, (ahora - self._ultimo_rtc).total_seconds() / 60)
            self._ultimo_rtc = ahora
            self.p.actualizar_bateria(minutos)

            # Revisar cada minuto transcurrido (con velocidad alta pueden pasar varios por tick)
            minuto = self._ultimo_minuto + timedelta(minutes=1)
            actual = ahora.replace(second=0, microsecond=0)
            pasos = 0
            while minuto <= actual and pasos < 1440:
                self._revisar_horarios(minuto)
                minuto += timedelta(minutes=1)
                pasos += 1
            self._ultimo_minuto = actual

            if self.pub.conectado and time.monotonic() - self._ultimo_estado >= 3:
                self.publicar_estado()

    def _revisar_horarios(self, momento: datetime) -> None:
        if not self.p.funcionando:
            return
        for comp, hhmm in self.p.dosis_que_tocan(momento):
            self._dispensar(comp.numero, hhmm, momento)

    def _dispensar(self, numero: int, horario: str, momento: datetime) -> None:
        try:
            evento = self.p.dispensar(numero, horario, momento)
        except ValueError as e:
            self.on_mensaje(f"⚠️  {e}")
            return
        modo = "con luz" if self.p.con_luz else "CON BATERÍA (sin luz)"
        self.on_mensaje(
            f"💊 [{momento:%H:%M}] Dispensado compartimento {numero}: {evento['medicamento']} ({modo})"
        )
        self.on_mensaje("🔔 ¡Bip, bip! Alarma del pastillero: es hora de tomar la pastilla")
        self.on_alarma(evento)
        self._enviar_o_encolar(evento)

    def _enviar_o_encolar(self, evento: dict) -> None:
        if self.pub.conectado and self.pub.publicar_evento(evento):
            return
        self.cola.append(evento)
        self.on_mensaje(f"📦 Sin conexión: evento guardado en cola ({len(self.cola)} pendientes)")

    def vaciar_cola(self) -> None:
        with self._lock:
            enviados = 0
            while self.cola and self.pub.conectado:
                if not self.pub.publicar_evento(self.cola[0]):
                    break
                self.cola.pop(0)
                enviados += 1
            if enviados:
                self.on_mensaje(f"📤 Conexión recuperada: {enviados} eventos sincronizados")
            self.publicar_estado()

    # ---------- estado ----------
    def estado(self) -> dict:
        return {
            "dispositivo_id": self.p.dispositivo_id,
            "conectado": self.pub.conectado,
            "bateria": round(self.p.bateria),
            "con_luz": self.p.con_luz,
            "rtc": self.rtc.ahora().isoformat(timespec="seconds"),
            "velocidad": self.rtc.velocidad,
            "eventos_en_cola": len(self.cola),
            "compartimentos": [c.a_dict() for c in self.p.compartimentos.values()],
        }

    def publicar_estado(self) -> None:
        self._ultimo_estado = time.monotonic()
        if self.pub.conectado:
            self.pub.publicar_estado(self.estado())

    # ---------- casos de uso disparados por backend o consola ----------
    def aplicar_programacion(self, data: dict) -> None:
        with self._lock:
            self.p.aplicar_programacion(data.get("compartimentos", []))
            self.on_mensaje(f"📥 Programación recibida: {len(data.get('compartimentos', []))} medicamentos")
            self.publicar_estado()

    def dispensar_ahora(self, numero: int) -> None:
        with self._lock:
            ahora = self.rtc.ahora()
            comp = self.p.compartimentos.get(numero)
            # Se usa el horario programado más cercano para que la app lo asocie a la toma correcta
            horario = _horario_mas_cercano(comp.horarios, ahora) if comp and comp.horarios else ahora.strftime("%H:%M")
            self._dispensar(numero, horario, ahora)
            self.publicar_estado()

    def cortar_luz(self, segundos: float | None = None) -> None:
        """Se va la luz: el router se apaga (sin red) y el pastillero sigue con batería + RTC."""
        with self._lock:
            self.p.con_luz = False
        self.on_mensaje("🔌 Se fue la luz: el pastillero sigue funcionando con batería y RTC.")
        self.pub.desconectar_red()
        if segundos:
            threading.Timer(segundos, self.volver_luz).start()

    def volver_luz(self) -> None:
        with self._lock:
            self.p.con_luz = True
        self.on_mensaje("💡 Volvió la luz: reconectando...")
        self.pub.reconectar_red()

    def poner_bateria(self, valor: float) -> None:
        with self._lock:
            self.p.bateria = max(0.0, min(100.0, valor))
            self.publicar_estado()

    def poner_hora(self, hhmm: str) -> None:
        with self._lock:
            self.rtc.ajustar_hora(hhmm)
            self._ultimo_minuto = self.rtc.ahora().replace(second=0, microsecond=0) - timedelta(minutes=1)
            self._ultimo_rtc = self.rtc.ahora()
        self.on_mensaje(f"🕒 Reloj RTC ajustado a {hhmm}")

    def ejecutar_comando(self, cmd: dict) -> None:
        accion, valor = cmd.get("accion"), cmd.get("valor")
        if accion == "dispensar":
            self.dispensar_ahora(int(valor or 1))
        elif accion == "cortar_luz":
            self.cortar_luz(float(valor) if valor else 30)
        elif accion == "volver_luz":
            self.volver_luz()
        elif accion == "bateria":
            self.poner_bateria(float(valor))
        elif accion == "hora":
            self.poner_hora(str(valor))
        elif accion == "velocidad":
            self.rtc.cambiar_velocidad(float(valor))
        else:
            self.on_mensaje(f"Comando desconocido: {cmd}")


def _horario_mas_cercano(horarios: list[str], ahora: datetime) -> str:
    def distancia(h: str) -> int:
        hh, mm = map(int, h.split(":"))
        return abs((hh * 60 + mm) - (ahora.hour * 60 + ahora.minute))
    return min(horarios, key=distancia)
