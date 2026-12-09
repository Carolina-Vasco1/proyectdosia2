// Dominio ASISTENTE (app): tipos de la consulta farmacológica.

export interface Alerta {
  nivel: 'peligro' | 'precaucion';
  titulo: string;
  mensaje: string;
}

export interface Respuesta {
  pregunta: string;
  texto: string;
  alertas: Alerta[];
  fuentes: string[];
  aviso: string;
}

export const PREGUNTAS_RAPIDAS = [
  '¿Puedo tomar ibuprofeno?',
  '¿Qué hago si me olvidé?',
  '¿Para qué sirve mi pastilla?',
];
