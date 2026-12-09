// CASO DE USO: alarma de la toma.
// Suena cuando (1) el reloj del teléfono llega a la hora de una dosis, o
// (2) el pastillero (gemelo digital) avisa que acaba de dispensar una dosis.
// Deja de sonar cuando la persona confirma "Ya la tomé" o pide que le recuerde más tarde.

import {
  claveDosis, debeSonarAlarma, dosisDelDia, fechaISO, type DosisDelDia,
} from '../domain/medicamentos/Medicamento';
import type { Alarma } from '../domain/ports';
import type { DosiaStore } from './DosiaStore';

const MINUTOS_DISPENSACION_RECIENTE = 10;

export class ControlAlarma {
  private activa: DosisDelDia | null = null;
  private pospuestas = new Map<string, number>(); // clave de dosis -> hasta cuándo (ms)
  private dispensacionesVistas = new Set<string>();
  private oyentes = new Set<() => void>();
  private temporizador: ReturnType<typeof setInterval> | null = null;
  private desuscribir: (() => void) | null = null;

  constructor(private store: DosiaStore, private sonido: Alarma) {}

  getActiva = () => this.activa;
  suscribir = (fn: () => void) => {
    this.oyentes.add(fn);
    return () => this.oyentes.delete(fn);
  };

  iniciar() {
    if (this.temporizador) return;
    this.temporizador = setInterval(this.evaluar, 5000);
    this.desuscribir = this.store.suscribir(this.evaluar);
    this.evaluar();
  }

  detener() {
    if (this.temporizador) clearInterval(this.temporizador);
    this.desuscribir?.();
    this.temporizador = null;
    this.apagar();
  }

  private evaluar = () => {
    const e = this.store.getEstado();
    if (!e.cargado || !e.bienvenidaVista) return;
    const ahora = new Date();
    const hoy = fechaISO(ahora);
    const dosis = dosisDelDia(e.medicamentos, e.tomas, hoy);
    const libre = (d: DosisDelDia) => (this.pospuestas.get(claveDosis(d, hoy)) ?? 0) < Date.now();

    // Si la dosis que sonaba ya se confirmó (desde cualquier pantalla), se apaga
    if (this.activa) {
      const sigue = dosis.find((d) => claveDosis(d, hoy) === claveDosis(this.activa!, hoy));
      if (!sigue || sigue.toma) this.apagar();
      return;
    }

    // Disparador 1: el pastillero acaba de dispensar
    let candidata: DosisDelDia | undefined;
    for (const disp of e.pastillero?.dispensaciones_hoy ?? []) {
      if (this.dispensacionesVistas.has(disp.id)) continue;
      this.dispensacionesVistas.add(disp.id);
      const reciente = Date.now() - new Date(disp.recibida_en).getTime() < MINUTOS_DISPENSACION_RECIENTE * 60000;
      const d = dosis.find((x) => x.medicamento.id === disp.medicamento_id && x.horario === disp.horario && !x.toma);
      if (reciente && d && libre(d)) candidata = d;
    }

    // Disparador 2: el reloj del teléfono (funciona aunque no haya internet)
    candidata ??= dosis.find((d) => debeSonarAlarma(d, ahora) && libre(d));

    if (candidata) this.encender(candidata);
  };

  private encender(d: DosisDelDia) {
    this.activa = d;
    void this.sonido.sonar();
    this.oyentes.forEach((fn) => fn());
  }

  private apagar() {
    if (!this.activa) return;
    this.activa = null;
    this.sonido.detener();
    this.oyentes.forEach((fn) => fn());
  }

  /** Botón "Ya la tomé" de la alarma. */
  confirmar() {
    if (!this.activa) return;
    const d = this.activa;
    this.apagar();
    this.store.confirmarToma(d.medicamento.id, d.horario);
  }

  /** Botón "Recordar en 10 minutos". */
  posponer(minutos = 10) {
    if (!this.activa) return;
    this.pospuestas.set(claveDosis(this.activa, fechaISO(new Date())), Date.now() + minutos * 60000);
    this.apagar();
  }
}
