// Conecta React con el store de la capa de aplicación.
import { useEffect, useState, useSyncExternalStore } from 'react';

import { store } from '../../infrastructure/contenedor';

export function useDosia() {
  return useSyncExternalStore(store.suscribir, store.getEstado);
}

/** Reloj que se actualiza cada 30 s para refrescar "Es hora de tu pastilla". */
export function useAhora(ms = 30000) {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return ahora;
}

export { store };
