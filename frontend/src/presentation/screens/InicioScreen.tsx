// PANTALLA 1 · Inicio (bienvenida)
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BotonGrande } from '../components/BotonGrande';
import { Logo } from '../components/Logo';
import { colores, fuentes, tipo } from '../theme';

export function InicioScreen({ onComenzar, onCuidador }: { onComenzar: () => void; onCuidador: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: colores.primario }}
      contentContainerStyle={[s.contenido, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 40 }]}
    >
      <View style={s.hero}>
        <View style={s.tile}>
          <Logo tamano={100} />
        </View>
        <Text style={[tipo.titulo34, s.blanco]}>Dosia</Text>
        <Text style={s.frase}>Tu tratamiento sigue,{'\n'}aunque se vaya la luz.</Text>
      </View>
      <View style={s.acciones}>
        <BotonGrande texto="Comenzar" variante="claro" onPress={onComenzar} />
        <BotonGrande texto="Soy cuidador/a" variante="contorno" onPress={onCuidador} />
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenido: { flexGrow: 1, paddingHorizontal: 24, justifyContent: 'space-between' },
  hero: { alignItems: 'center', gap: 20, marginBottom: 40 },
  tile: {
    width: 168, height: 168, borderRadius: 84, backgroundColor: colores.blanco,
    alignItems: 'center', justifyContent: 'center', marginBottom: 4,
  },
  blanco: { color: colores.blanco },
  frase: { fontFamily: fuentes.textoBold, fontSize: 26, lineHeight: 34, color: colores.blanco, textAlign: 'center' },
  acciones: { gap: 24 },
});
