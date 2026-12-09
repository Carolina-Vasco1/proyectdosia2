// ORGANISMO: barra de pestañas inferior (Hoy · Pastillero · Preguntar).
import { Mic, Pill, Sun } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colores, tipo } from '../theme';

export type Pestana = 'hoy' | 'pastillero' | 'preguntar';

const PESTANAS = [
  { id: 'hoy' as const, texto: 'Hoy', Icono: Sun },
  { id: 'pastillero' as const, texto: 'Pastillero', Icono: Pill },
  { id: 'preguntar' as const, texto: 'Preguntar', Icono: Mic },
];

export function BarraPestanas({ activa, onCambiar }: { activa: Pestana; onCambiar: (p: Pestana) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.barra, { paddingBottom: Math.max(insets.bottom, 12) }]} accessibilityRole="tablist">
      {PESTANAS.map(({ id, texto, Icono }) => {
        const sel = id === activa;
        const color = sel ? colores.primario : colores.textoSecundario;
        return (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: sel }}
            accessibilityLabel={texto}
            onPress={() => onCambiar(id)}
            style={[s.pestana, sel && s.activa]}
          >
            <Icono size={30} color={color} strokeWidth={2} />
            <Text style={[sel ? tipo.navBold : tipo.nav, { color }]}>{texto}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  barra: {
    flexDirection: 'row',
    backgroundColor: colores.tarjeta,
    borderTopWidth: 1,
    borderTopColor: colores.borde,
    paddingTop: 10,
    paddingHorizontal: 8,
    gap: 6,
  },
  pestana: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 18,
    minHeight: 72,
  },
  activa: { backgroundColor: colores.verdeClaro },
});
