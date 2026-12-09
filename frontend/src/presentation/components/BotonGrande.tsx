// MOLÉCULA: Botón grande (80 px de alto, a todo el ancho) con 3 variantes del Figma.
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { colores, forma, tipo } from '../theme';

type Variante = 'primario' | 'claro' | 'contorno' | 'contornoClaro';

interface Props {
  texto: string;
  onPress: () => void;
  variante?: Variante;
  icono?: ReactNode;
  cargando?: boolean;
  deshabilitado?: boolean;
}

const estilos: Record<Variante, { fondo: string; texto: string; borde: string }> = {
  primario: { fondo: colores.primario, texto: colores.blanco, borde: colores.primario },
  claro: { fondo: colores.blanco, texto: colores.primario, borde: colores.blanco },
  contorno: { fondo: 'transparent', texto: colores.blanco, borde: colores.blanco }, // sobre fondo turquesa
  contornoClaro: { fondo: colores.tarjeta, texto: colores.primario, borde: colores.primario }, // sobre fondo claro
};

export function BotonGrande({ texto, onPress, variante = 'primario', icono, cargando, deshabilitado }: Props) {
  const e = estilos[variante];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      onPress={onPress}
      disabled={deshabilitado || cargando}
      style={({ pressed }) => [
        s.boton,
        { backgroundColor: e.fondo, borderColor: e.borde, opacity: deshabilitado ? 0.5 : pressed ? 0.85 : 1 },
      ]}
    >
      {cargando ? (
        <ActivityIndicator color={e.texto} size="large" />
      ) : (
        <View style={s.fila}>
          {icono}
          <Text style={[tipo.boton, { color: e.texto }]}>{texto}</Text>
        </View>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  boton: {
    height: forma.alturaBoton,
    borderRadius: forma.radio,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
