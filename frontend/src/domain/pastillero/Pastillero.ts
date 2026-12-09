// Dominio PASTILLERO (app): estado del gemelo digital y reglas para mostrarlo.

export interface Compartimento {
  numero: number;
  medicamento_id: string | null;
  medicamento: string | null;
  pastillas: number;
  ultima_dispensacion: string | null;
}

/** Dosis que el pastillero DEJÓ LISTA (no significa que la persona la tomó). */
export interface Dispensacion {
  id: string;
  medicamento_id: string | null;
  compartimento: number;
  horario: string;
  rtc: string;
  recibida_en: string;
}

export interface EstadoPastillero {
  dispositivo_id: string;
  conectado: boolean;
  bateria: number;
  dias_bateria: number;
  con_luz: boolean;
  rtc: string | null;
  nivel: 'ok' | 'atencion' | 'problema';
  compartimentos: Compartimento[];
  dispensaciones_hoy: Dispensacion[];
  actualizado_en: string;
}

export type NivelVisual = 'ok' | 'atencion' | 'problema';

export interface ResumenPastillero {
  nivel: NivelVisual;
  titulo: string;
  detalle?: string;
}

export function resumirEstado(e: EstadoPastillero | null): ResumenPastillero {
  if (!e || !e.rtc) {
    return { nivel: 'atencion', titulo: 'Buscando tu pastillero', detalle: 'Enciende el gemelo digital.' };
  }
  if (!e.conectado) {
    return {
      nivel: 'problema',
      titulo: 'El pastillero no responde',
      detalle: 'Sigue dando tus pastillas con su batería. Revisa la luz o el internet de casa.',
    };
  }
  if (e.bateria < 20) return { nivel: 'atencion', titulo: 'Batería baja', detalle: 'Conecta el pastillero a la luz.' };
  const casiVacio = e.compartimentos.find((c) => c.medicamento_id && c.pastillas <= 3);
  if (casiVacio) {
    return { nivel: 'atencion', titulo: 'Quedan pocas pastillas', detalle: `Recarga el compartimento ${casiVacio.numero}.` };
  }
  return { nivel: 'ok', titulo: 'Todo está bien' };
}

export function dispensacionDe(
  e: EstadoPastillero | null, medicamentoId: string, horario: string,
): Dispensacion | undefined {
  return e?.dispensaciones_hoy.find((d) => d.medicamento_id === medicamentoId && d.horario === horario);
}

export function textoBateria(e: EstadoPastillero): string {
  const dias = e.dias_bateria;
  return dias <= 0 ? 'Batería agotada' : `Batería para ${dias} ${dias === 1 ? 'día' : 'días'}`;
}
