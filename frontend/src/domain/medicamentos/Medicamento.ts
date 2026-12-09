// Dominio MEDICAMENTOS (app): entidades y reglas de negocio puras (sin React, sin red).

export const MAX_COMPARTIMENTOS = 6;

export interface Medicamento {
  id: string;
  nombre: string;
  dosis: string; // "500 mg"
  cantidad: number; // pastillas por toma
  horarios: string[]; // ["08:00", "20:00"]
  compartimento: number; // 1..6
}

/** Toma CONFIRMADA por el usuario con el botón "Ya la tomé". */
export interface Toma {
  id: string;
  medicamentoId: string;
  fecha: string; // "2026-12-04"
  horario: string; // "08:00"
  confirmadaEn: string; // ISO
}

/** Una dosis programada para un día concreto. */
export interface DosisDelDia {
  medicamento: Medicamento;
  horario: string;
  toma?: Toma;
}

export type MedicamentoForm = Omit<Medicamento, 'id' | 'compartimento'> & {
  id?: string;
  compartimento?: number;
};

const HORARIO_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function validarMedicamento(m: MedicamentoForm, existentes: Medicamento[]): string | null {
  if (!m.nombre.trim()) return 'Escribe el nombre del medicamento.';
  if (!m.dosis.trim()) return 'Escribe la dosis (por ejemplo: 500 mg).';
  if (m.cantidad < 1 || m.cantidad > 10) return 'La cantidad debe estar entre 1 y 10 pastillas.';
  if (m.horarios.length === 0) return 'Agrega al menos un horario.';
  for (const h of m.horarios) {
    if (!HORARIO_RE.test(h)) return `El horario "${h}" no es válido. Usa HH:MM, por ejemplo 08:00.`;
  }
  if (new Set(m.horarios).size !== m.horarios.length) return 'Hay horarios repetidos.';
  if (m.compartimento) {
    const ocupado = existentes.find((e) => e.id !== m.id && e.compartimento === m.compartimento);
    if (ocupado) return `El compartimento ${m.compartimento} ya lo usa ${ocupado.nombre}.`;
  }
  return null;
}

/** Regla: cada medicamento ocupa un compartimento distinto del pastillero. */
export function compartimentoLibre(existentes: Medicamento[], excluirId?: string): number | null {
  const ocupados = new Set(existentes.filter((e) => e.id !== excluirId).map((e) => e.compartimento));
  for (let n = 1; n <= MAX_COMPARTIMENTOS; n++) if (!ocupados.has(n)) return n;
  return null;
}

export function normalizarHora(texto: string): string {
  // "8" -> "08:00", "8:5" -> "08:05", "830" -> "08:30"
  const limpio = texto.trim().replace('.', ':');
  let h: string, m: string;
  if (limpio.includes(':')) [h, m] = limpio.split(':');
  else if (limpio.length > 2) [h, m] = [limpio.slice(0, -2), limpio.slice(-2)];
  else [h, m] = [limpio, '00'];
  return `${(h || '').padStart(2, '0')}:${(m || '').padStart(2, '0')}`;
}

// ---------------------------------------------------------------- Agenda del día

export function dosisDelDia(meds: Medicamento[], tomas: Toma[], fecha: string): DosisDelDia[] {
  const lista: DosisDelDia[] = [];
  for (const medicamento of meds) {
    for (const horario of medicamento.horarios) {
      const toma = tomas.find(
        (t) => t.medicamentoId === medicamento.id && t.horario === horario && t.fecha === fecha,
      );
      lista.push({ medicamento, horario, toma });
    }
  }
  return lista.sort((a, b) => a.horario.localeCompare(b.horario) || a.medicamento.nombre.localeCompare(b.medicamento.nombre));
}

/** La toma actual es la primera dosis de hoy que aún no se confirmó. */
export function tomaActual(dosis: DosisDelDia[]): DosisDelDia | undefined {
  return dosis.find((d) => !d.toma);
}

export function siguienteToma(dosis: DosisDelDia[], actual?: DosisDelDia): DosisDelDia | undefined {
  if (!actual) return undefined;
  const pendientes = dosis.filter((d) => !d.toma);
  return pendientes[pendientes.indexOf(actual) + 1];
}

/** Regla: "Es hora" desde 15 minutos antes del horario (o si ya pasó). */
export function esHora(horario: string, ahora: Date): boolean {
  const [h, m] = horario.split(':').map(Number);
  const minutosDosis = h * 60 + m;
  const minutosAhora = ahora.getHours() * 60 + ahora.getMinutes();
  return minutosAhora >= minutosDosis - 15;
}

/** Minutos transcurridos desde el horario de la dosis (negativo si aún no llega). */
export function minutosDesde(horario: string, ahora: Date): number {
  const [h, m] = horario.split(':').map(Number);
  return ahora.getHours() * 60 + ahora.getMinutes() - (h * 60 + m);
}

export const MINUTOS_ALARMA = 60;

/** Regla de la alarma: suena desde la hora exacta y durante 60 min, mientras no se confirme la toma. */
export function debeSonarAlarma(d: DosisDelDia, ahora: Date): boolean {
  const min = minutosDesde(d.horario, ahora);
  return !d.toma && min >= 0 && min <= MINUTOS_ALARMA;
}

export function claveDosis(d: DosisDelDia, fecha: string): string {
  return `${fecha}|${d.medicamento.id}|${d.horario}`;
}


export function tomasPendientes(dosis: DosisDelDia[]): number {
  return dosis.filter((d) => !d.toma).length;
}

// ---------------------------------------------------------------- Formatos para personas

export function fechaISO(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];

export function fechaLarga(d: Date): string {
  return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
}

/** "14:00" -> "2:00 p. m." */
export function horaAmigable(horario: string): string {
  const [h, m] = horario.split(':').map(Number);
  const sufijo = h < 12 ? 'a. m.' : 'p. m.';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${sufijo}`;
}

export function horaDeISO(iso: string): string {
  const d = new Date(iso);
  return horaAmigable(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
}

export function textoCantidad(cantidad: number): string {
  return `${cantidad} ${cantidad === 1 ? 'pastilla' : 'pastillas'}`;
}
