// ÁTOMOS del sistema de diseño DOSIA (tomados del Figma "Dosia – App Pastillero Inteligente").

export const colores = {
  primario: '#0F6E6E', // turquesa: botones, pestaña activa, mitad del logo
  acento: '#F2A541', // ámbar: toma actual, mitad del logo
  fondo: '#F4F7F6',
  tarjeta: '#FFFFFF',
  texto: '#16263A', // azul oscuro
  textoSecundario: '#4A5A6C',
  borde: '#E3E9E7',
  verdeClaro: '#DDEFEC', // "todo bien" y pestaña activa
  ambarIcono: '#FCE9CC',
  ambarFondo: '#FDF3E3',
  ambarTexto: '#8A5509',
  ambarTextoAviso: '#6B4106',
  alerta: '#D64545', // rojo: solo riesgos reales
  alertaFondo: '#FBE9E9',
  alertaTexto: '#7A1A1A',
  alertaIcono: '#9B2222',
  blanco: '#FFFFFF',
};

export const fuentes = {
  tituloExtra: 'Nunito_800ExtraBold',
  titulo: 'Nunito_700Bold',
  texto: 'AtkinsonHyperlegible_400Regular',
  textoBold: 'AtkinsonHyperlegible_700Bold',
};

// Escala tipográfica (estilos de texto del archivo de Figma)
export const tipo = {
  titulo34: { fontFamily: fuentes.tituloExtra, fontSize: 34, lineHeight: 41, color: colores.texto },
  titulo32: { fontFamily: fuentes.tituloExtra, fontSize: 32, lineHeight: 38, color: colores.texto },
  titulo28: { fontFamily: fuentes.titulo, fontSize: 28, lineHeight: 34, color: colores.texto },
  cuerpoBold: { fontFamily: fuentes.textoBold, fontSize: 22, lineHeight: 30, color: colores.texto },
  cuerpo: { fontFamily: fuentes.texto, fontSize: 22, lineHeight: 30, color: colores.texto },
  boton: { fontFamily: fuentes.textoBold, fontSize: 24, lineHeight: 29 },
  nav: { fontFamily: fuentes.texto, fontSize: 18, lineHeight: 22 },
  navBold: { fontFamily: fuentes.textoBold, fontSize: 18, lineHeight: 22 },
} as const;

export const forma = {
  radio: 24,
  margen: 24,
  alturaBoton: 80,
};
