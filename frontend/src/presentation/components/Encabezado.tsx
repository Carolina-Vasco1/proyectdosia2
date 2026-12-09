// MOLÉCULA: encabezado de pantalla (logo pequeño + título).
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { tipo } from '../theme';
import { Logo } from './Logo';

export function Encabezado({ titulo, derecha }: { titulo: string; derecha?: ReactNode }) {
  return (
    <View style={s.fila}>
      <Logo tamano={52} />
      <Text style={[tipo.titulo32, s.titulo]} accessibilityRole="header">{titulo}</Text>
      {derecha}
    </View>
  );
}

const s = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 20 },
  titulo: { flex: 1 },
});
