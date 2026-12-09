// ADAPTADOR HTTP: implementa el puerto ApiDosia hablando con el backend FastAPI.

import type { Medicamento, Toma } from '../../domain/medicamentos/Medicamento';
import type { ApiDosia, EventoPendiente, RespuestaSync } from '../../domain/ports';
import type { EstadoPastillero } from '../../domain/pastillero/Pastillero';

const BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000').replace(/\/$/, '');

/** Visor 3D del gemelo digital (página servida por el backend). */
export const URL_GEMELO_3D = `${BASE_URL}/gemelo`;

async function pedir<T>(ruta: string, opciones: RequestInit = {}, segundos = 6): Promise<T> {
  const control = new AbortController();
  const t = setTimeout(() => control.abort(), segundos * 1000);
  try {
    const res = await fetch(`${BASE_URL}${ruta}`, {
      ...opciones,
      signal: control.signal,
      headers: { 'Content-Type': 'application/json', ...(opciones.headers ?? {}) },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

interface TomaApi { id: string; medicamento_id: string; fecha: string; horario: string; confirmada_en: string }

const aToma = (t: TomaApi): Toma => ({
  id: t.id, medicamentoId: t.medicamento_id, fecha: t.fecha, horario: t.horario, confirmadaEn: t.confirmada_en,
});

export class ApiHttp implements ApiDosia {
  async sincronizar(eventos: EventoPendiente[]): Promise<RespuestaSync> {
    const r = await pedir<{
      resultados: RespuestaSync['resultados']; medicamentos: Medicamento[]; tomas_hoy: TomaApi[]; fecha: string;
    }>('/sync', { method: 'POST', body: JSON.stringify({ eventos }) });
    return { resultados: r.resultados, medicamentos: r.medicamentos, tomasHoy: r.tomas_hoy.map(aToma), fecha: r.fecha };
  }

  estadoPastillero(): Promise<EstadoPastillero> {
    return pedir<EstadoPastillero>('/pastillero/estado', {}, 4);
  }

  preguntar(pregunta: string) {
    return pedir<{ texto: string; alertas: never[]; fuentes: string[]; aviso: string }>(
      '/asistente/preguntar', { method: 'POST', body: JSON.stringify({ pregunta }) }, 40,
    );
  }
}
