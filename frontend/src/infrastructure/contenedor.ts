// Raíz de composición de la app: une los adaptadores con los casos de uso.

import { ControlAlarma } from '../application/ControlAlarma';
import { DosiaStore } from '../application/DosiaStore';
import { AlarmaSonora } from './alarma/AlarmaSonora';
import { ApiHttp } from './api/ApiHttp';

export { URL_GEMELO_3D } from './api/ApiHttp';
import { AlmacenAsyncStorage } from './local/AlmacenAsyncStorage';
import { RecordatoriosExpo } from './notificaciones/RecordatoriosExpo';

export const store = new DosiaStore(new AlmacenAsyncStorage(), new ApiHttp(), new RecordatoriosExpo());
export const alarma = new ControlAlarma(store, new AlarmaSonora());
