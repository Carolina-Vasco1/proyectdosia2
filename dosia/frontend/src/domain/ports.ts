// PUERTOS: contratos que la capa de infraestructura debe cumplir.
// La aplicación depende de estas interfaces, nunca de AsyncStorage, fetch o Expo directamente.

import type { Respuesta } from './asistente/Consulta';
import type { Medicamento, Toma } from './medicamentos/Medicamento';
import type { EstadoPastillero } from './pastillero/Pastillero';

/** Cambio hecho en el teléfono que debe llegar a Supabase (cola offline). */
export interface EventoPendiente {
  id: string;
  tipo: 'medicamento_guardado' | 'medicamento_eliminado' | 'toma_confirmada' | 'toma_deshecha';
  datos: Record<string, unknown>;
  creado_en: string;
}

/** Todo lo que se guarda en el teléfono para funcionar sin internet. */
export interface DatosLocales {
  bienvenidaVista: boolean;
  nombre: string;
  medicamentos: Medicamento[];
  tomas: Toma[]; // historial de tomas confirmadas
  pendientes: EventoPendiente[];
  pastillero: EstadoPastillero | null;
  ultimaSincronizacion: string | null;
}

export interface AlmacenLocal {
  cargar(): Promise<DatosLocales>;
  guardar(datos: DatosLocales): Promise<void>;
}

export interface RespuestaSync {
  resultados: { id: string; ok: boolean; error?: string }[];
  medicamentos: Medicamento[];
  tomasHoy: Toma[];
  fecha: string;
}

export interface ApiDosia {
  sincronizar(eventos: EventoPendiente[]): Promise<RespuestaSync>;
  estadoPastillero(): Promise<EstadoPastillero>;
  preguntar(pregunta: string): Promise<Omit<Respuesta, 'pregunta'>>;
}

/** Alarma sonora del teléfono (sonido + vibración). */
export interface Alarma {
  sonar(): Promise<void>;
  detener(): void;
}

export interface Notificador {
  programarRecordatorios(meds: Medicamento[]): Promise<void>;
}
