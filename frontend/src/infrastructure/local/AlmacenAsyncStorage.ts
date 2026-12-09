// ADAPTADOR LOCAL: implementa el puerto AlmacenLocal con AsyncStorage.
// Aquí viven los medicamentos, el historial de tomas y la cola de eventos pendientes.

import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AlmacenLocal, DatosLocales } from '../../domain/ports';

const CLAVE = 'dosia:datos:v1';

const VACIO: DatosLocales = {
  bienvenidaVista: false, nombre: '', medicamentos: [], tomas: [], pendientes: [],
  pastillero: null, ultimaSincronizacion: null,
};

export class AlmacenAsyncStorage implements AlmacenLocal {
  async cargar(): Promise<DatosLocales> {
    try {
      const texto = await AsyncStorage.getItem(CLAVE);
      return texto ? { ...VACIO, ...(JSON.parse(texto) as DatosLocales) } : VACIO;
    } catch {
      return VACIO;
    }
  }

  async guardar(datos: DatosLocales): Promise<void> {
    // Se guardan solo los últimos 60 días de historial para no llenar el teléfono
    const limite = Date.now() - 60 * 24 * 3600 * 1000;
    const tomas = datos.tomas.filter((t) => new Date(t.confirmadaEn).getTime() >= limite);
    await AsyncStorage.setItem(CLAVE, JSON.stringify({ ...datos, tomas }));
  }
}
