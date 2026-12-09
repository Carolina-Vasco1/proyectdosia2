// CAPA DE APLICACIÓN: casos de uso de la app y estado global.
// Funciona "offline first": todo cambio se aplica primero en el teléfono,
// se guarda como evento pendiente y se envía al backend cuando hay internet.

import type { Respuesta } from '../domain/asistente/Consulta';
import {
  compartimentoLibre, fechaISO, validarMedicamento,
  type Medicamento, type MedicamentoForm, type Toma,
} from '../domain/medicamentos/Medicamento';
import type {
  AlmacenLocal, ApiDosia, DatosLocales, EventoPendiente, Notificador,
} from '../domain/ports';
import { nuevoId } from './ids';

export interface EstadoApp extends DatosLocales {
  cargado: boolean;
  enLinea: boolean;
  sincronizando: boolean;
}

const INICIAL: EstadoApp = {
  cargado: false, enLinea: true, sincronizando: false,
  bienvenidaVista: false, nombre: '', medicamentos: [], tomas: [], pendientes: [],
  pastillero: null, ultimaSincronizacion: null,
};

export class DosiaStore {
  private estado: EstadoApp = INICIAL;
  private oyentes = new Set<() => void>();
  private temporizadores: ReturnType<typeof setInterval>[] = [];

  constructor(
    private local: AlmacenLocal,
    private api: ApiDosia,
    private notificador: Notificador,
  ) {}

  // ---------- suscripción (la usa React con useSyncExternalStore) ----------
  getEstado = () => this.estado;
  suscribir = (fn: () => void) => {
    this.oyentes.add(fn);
    return () => this.oyentes.delete(fn);
  };

  private actualizar(cambios: Partial<EstadoApp>, persistir = true) {
    this.estado = { ...this.estado, ...cambios };
    this.oyentes.forEach((fn) => fn());
    if (persistir) {
      const { cargado, enLinea, sincronizando, ...datos } = this.estado;
      void this.local.guardar(datos);
    }
  }

  // ---------- ciclo de vida ----------
  async iniciar() {
    const datos = await this.local.cargar();
    this.actualizar({ ...datos, cargado: true }, false);
    void this.notificador.programarRecordatorios(datos.medicamentos);
    void this.sincronizar();
    void this.refrescarPastillero();
    this.temporizadores.push(setInterval(() => void this.refrescarPastillero(), 4000));
    this.temporizadores.push(setInterval(() => void this.sincronizar(), 15000));
  }

  detener() {
    this.temporizadores.forEach(clearInterval);
    this.temporizadores = [];
  }

  marcarBienvenidaVista() {
    this.actualizar({ bienvenidaVista: true });
  }

  cambiarNombre(nombre: string) {
    this.actualizar({ nombre: nombre.trim() });
  }

  // ---------- caso de uso: gestionar medicamentos ----------
  guardarMedicamento(form: MedicamentoForm): string | null {
    const existentes = this.estado.medicamentos;
    const horarios = [...form.horarios].sort();
    const compartimento = form.compartimento || compartimentoLibre(existentes, form.id);
    if (!compartimento) return 'El pastillero ya no tiene compartimentos libres (máximo 6).';
    const error = validarMedicamento({ ...form, horarios, compartimento }, existentes);
    if (error) return error;

    const med: Medicamento = {
      id: form.id ?? nuevoId(),
      nombre: form.nombre.trim(),
      dosis: form.dosis.trim(),
      cantidad: form.cantidad,
      horarios,
      compartimento,
    };
    const medicamentos = form.id
      ? existentes.map((m) => (m.id === med.id ? med : m))
      : [...existentes, med];
    this.encolar('medicamento_guardado', { ...med });
    this.actualizar({ medicamentos });
    void this.notificador.programarRecordatorios(medicamentos);
    void this.sincronizar();
    return null;
  }

  eliminarMedicamento(id: string) {
    const medicamentos = this.estado.medicamentos.filter((m) => m.id !== id);
    this.encolar('medicamento_eliminado', { id });
    this.actualizar({ medicamentos });
    void this.notificador.programarRecordatorios(medicamentos);
    void this.sincronizar();
  }

  // ---------- caso de uso: confirmar toma ("Ya la tomé") ----------
  confirmarToma(medicamentoId: string, horario: string): Toma {
    const toma: Toma = {
      id: nuevoId(),
      medicamentoId,
      horario,
      fecha: fechaISO(new Date()),
      confirmadaEn: new Date().toISOString(),
    };
    this.encolar('toma_confirmada', {
      id: toma.id, medicamento_id: medicamentoId, horario, fecha: toma.fecha, confirmada_en: toma.confirmadaEn,
    });
    this.actualizar({ tomas: [...this.estado.tomas, toma] });
    void this.sincronizar();
    return toma;
  }

  deshacerToma(tomaId: string) {
    this.encolar('toma_deshecha', { id: tomaId });
    this.actualizar({ tomas: this.estado.tomas.filter((t) => t.id !== tomaId) });
    void this.sincronizar();
  }

  private encolar(tipo: EventoPendiente['tipo'], datos: Record<string, unknown>) {
    const evento: EventoPendiente = { id: nuevoId(), tipo, datos, creado_en: new Date().toISOString() };
    this.estado = { ...this.estado, pendientes: [...this.estado.pendientes, evento] };
  }

  // ---------- caso de uso: sincronizar con Supabase (vía FastAPI) ----------
  async sincronizar() {
    if (this.estado.sincronizando) return;
    const enviados = this.estado.pendientes;
    this.actualizar({ sincronizando: true }, false);
    try {
      const r = await this.api.sincronizar(enviados);
      const idsEnviados = new Set(enviados.map((e) => e.id));
      const pendientes = this.estado.pendientes.filter((e) => !idsEnviados.has(e.id));
      const cambios: Partial<EstadoApp> = {
        pendientes, enLinea: true, sincronizando: false, ultimaSincronizacion: new Date().toISOString(),
      };
      // Solo se reemplaza lo local si no se hicieron cambios nuevos mientras tanto
      if (pendientes.length === 0) {
        cambios.medicamentos = r.medicamentos;
        const otrasFechas = this.estado.tomas.filter((t) => t.fecha !== r.fecha);
        cambios.tomas = [...otrasFechas, ...r.tomasHoy];
        void this.notificador.programarRecordatorios(r.medicamentos);
      }
      this.actualizar(cambios);
      // Llegaron cambios nuevos mientras se enviaba: se envían enseguida
      if (pendientes.length > 0) setTimeout(() => void this.sincronizar(), 300);
    } catch {
      this.actualizar({ enLinea: false, sincronizando: false }, false);
    }
  }

  // ---------- caso de uso: ver el gemelo digital ----------
  async refrescarPastillero() {
    try {
      const pastillero = await this.api.estadoPastillero();
      const volvioInternet = !this.estado.enLinea;
      this.actualizar({ pastillero, enLinea: true });
      if (volvioInternet) void this.sincronizar();
    } catch {
      if (this.estado.enLinea) this.actualizar({ enLinea: false }, false);
    }
  }

  // ---------- caso de uso: preguntar al asistente RAG ----------
  async preguntar(pregunta: string): Promise<Respuesta> {
    const r = await this.api.preguntar(pregunta);
    return { pregunta, ...r };
  }
}
