"""Zumbador (buzzer) simulado del pastillero.

Un pastillero real tendría un buzzer piezoeléctrico que pita al dispensar.
En Windows se usa winsound (incluido en Python); en otros sistemas, la
campana de la terminal.
"""
from __future__ import annotations

import threading
import time


def sonar_zumbador(repeticiones: int = 3) -> None:
    def _pitar():
        try:
            import winsound  # solo existe en Windows

            for _ in range(repeticiones):
                winsound.Beep(880, 180)
                winsound.Beep(1047, 180)
                winsound.Beep(1319, 280)
                time.sleep(0.5)
        except (ImportError, RuntimeError):
            for _ in range(repeticiones):
                print("\a", end="", flush=True)
                time.sleep(0.8)

    # En otro hilo para no detener el reloj del pastillero mientras suena
    threading.Thread(target=_pitar, daemon=True).start()
