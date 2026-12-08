"""Consola interactiva para controlar el gemelo digital durante la demo."""
from __future__ import annotations

import threading

from application.simulador import Simulador

AYUDA = """
Comandos del gemelo digital DOSIA:
  estado          Ver el pastillero (reloj, batería, compartimentos)
  d <n>           Dispensar ahora el compartimento n           (ej: d 1)
  h <HH:MM>       Ajustar el reloj RTC                          (ej: h 07:59)
  v <factor>      Velocidad del reloj (1 = real, 60 = 1 min/seg) (ej: v 60)
  b <0-100>       Fijar nivel de batería                        (ej: b 15)
  corte [seg]     Se va la luz y el internet (vuelve sola si das segundos)
  vuelve          Vuelve la luz y la conexión
  ayuda           Mostrar esta ayuda
  salir           Terminar
"""


def dibujar(sim: Simulador) -> str:
    e = sim.estado()
    lineas = [
        "",
        f"🕒 RTC: {e['rtc'].replace('T', ' ')}   (x{e['velocidad']:g})",
        f"🔋 Batería: {e['bateria']}%   {'💡 con luz' if e['con_luz'] else '🔌 SIN LUZ'}   "
        f"{'📶 conectado' if e['conectado'] else '🚫 sin conexión'}   cola: {e['eventos_en_cola']}",
        "┌────┬───────────────────────────────┬──────────┬──────────────┐",
        "│ N° │ Medicamento                   │ Pastillas│ Horarios     │",
        "├────┼───────────────────────────────┼──────────┼──────────────┤",
    ]
    for c in sim.p.compartimentos.values():
        lineas.append(
            f"│ {c.numero:>2} │ {(c.medicamento or '— vacío —')[:29]:<29} │ {c.pastillas:>8} │ "
            f"{', '.join(c.horarios)[:12]:<12} │"
        )
    lineas.append("└────┴───────────────────────────────┴──────────┴──────────────┘")
    return "\n".join(lineas)


def iniciar_consola(sim: Simulador, al_salir) -> threading.Thread:
    def bucle():
        print(AYUDA, flush=True)
        while True:
            try:
                linea = input("gemelo> ").strip()
            except EOFError:
                return  # sin terminal interactiva (por ejemplo, en segundo plano)
            if not linea:
                continue
            cmd, *args = linea.split()
            try:
                if cmd == "estado":
                    print(dibujar(sim), flush=True)
                elif cmd == "d":
                    sim.dispensar_ahora(int(args[0]))
                elif cmd == "h":
                    sim.poner_hora(args[0])
                elif cmd == "v":
                    sim.rtc.cambiar_velocidad(float(args[0]))
                    print(f"Velocidad del reloj: x{args[0]}")
                elif cmd == "b":
                    sim.poner_bateria(float(args[0]))
                    print(f"Batería: {args[0]}%")
                elif cmd == "corte":
                    sim.cortar_luz(float(args[0]) if args else None)
                elif cmd == "vuelve":
                    sim.volver_luz()
                elif cmd == "salir":
                    al_salir()
                    return
                else:
                    print(AYUDA)
            except (IndexError, ValueError) as e:
                print(f"Comando incompleto o inválido ({e}). Escribe 'ayuda'.")

    hilo = threading.Thread(target=bucle, daemon=True)
    hilo.start()
    return hilo
