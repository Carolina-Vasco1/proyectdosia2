// PANTALLA 4 · Preguntar: asistente farmacológico con RAG (LangChain + Gemini).
import { Mic, Send } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PREGUNTAS_RAPIDAS, type Respuesta } from '../../domain/asistente/Consulta';
import { AlertaInteraccion, AvisoSinInternet } from '../components/Avisos';
import { Encabezado } from '../components/Encabezado';
import { store, useDosia } from '../hooks/useDosia';
import { colores, forma, tipo } from '../theme';

export function PreguntarScreen() {
  const insets = useSafeAreaInsets();
  const { enLinea } = useDosia();
  const [texto, setTexto] = useState('');
  const [cargando, setCargando] = useState(false);
  const [respuesta, setRespuesta] = useState<Respuesta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const entrada = useRef<ComponentRef<typeof TextInput>>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const enviar = async (pregunta: string) => {
    const q = pregunta.trim();
    if (!q || cargando) return;
    setCargando(true);
    setError(null);
    try {
      setRespuesta(await store.preguntar(q));
      setTexto('');
      scroll.current?.scrollTo({ y: 0, animated: true });
    } catch {
      setError('No pude conectarme con el asistente. Revisa el internet e inténtalo otra vez.');
    } finally {
      setCargando(false);
    }
  };

  const compacto = respuesta !== null || cargando;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        ref={scroll}
        style={s.pantalla}
        contentContainerStyle={[s.contenido, { paddingTop: insets.top + 16 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Encabezado titulo="Preguntar" />

        {!enLinea && <AvisoSinInternet texto="No hay internet. Para preguntar al asistente necesitas conexión." />}

        {respuesta?.alertas.map((a, i) => (
          <AlertaInteraccion key={i} titulo={a.titulo} mensaje={a.mensaje} nivel={a.nivel} />
        ))}

        {respuesta && (
          <View style={s.respuesta}>
            <Text style={[tipo.navBold, { color: colores.textoSecundario }]}>Preguntaste: {respuesta.pregunta}</Text>
            <Text style={tipo.cuerpo}>{respuesta.texto}</Text>
            <Text style={[tipo.nav, { color: colores.textoSecundario }]}>{respuesta.aviso}</Text>
          </View>
        )}

        {error && <AlertaInteraccion titulo="Sin respuesta" mensaje={error} nivel="precaucion" />}

        {/* ORGANISMO: micrófono. Abre el teclado: usa el micrófono del teclado para dictar. */}
        <View style={s.microfono}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Hacer una pregunta"
            onPress={() => entrada.current?.focus()}
            style={({ pressed }) => [
              s.botonMic,
              compacto && s.botonMicChico,
              { opacity: pressed ? 0.85 : 1 },
            ]}
          >
            {cargando
              ? <ActivityIndicator size="large" color={colores.blanco} />
              : <Mic size={compacto ? 56 : 80} color={colores.blanco} strokeWidth={2} />}
          </Pressable>
          <Text style={[tipo.cuerpoBold, { textAlign: 'center' }]}>
            {cargando ? 'Buscando información…' : 'Toca y pregunta sobre tus pastillas'}
          </Text>
        </View>

        <View style={s.filaEntrada}>
          <TextInput
            ref={entrada}
            value={texto}
            onChangeText={setTexto}
            placeholder="Escribe tu pregunta"
            placeholderTextColor={colores.textoSecundario}
            style={[tipo.cuerpo, s.entrada]}
            multiline
            returnKeyType="send"
            submitBehavior="blurAndSubmit"
            onSubmitEditing={() => void enviar(texto)}
            accessibilityLabel="Escribe tu pregunta"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Enviar pregunta"
            onPress={() => void enviar(texto)}
            disabled={!texto.trim() || cargando}
            style={[s.enviar, (!texto.trim() || cargando) && { opacity: 0.5 }]}
          >
            <Send size={30} color={colores.blanco} />
            <Text style={[tipo.navBold, { color: colores.blanco }]}>Enviar</Text>
          </Pressable>
        </View>

        <Text style={tipo.cuerpoBold}>Preguntas rápidas</Text>
        {PREGUNTAS_RAPIDAS.filter((p) => p !== respuesta?.pregunta).map((p) => (
          <Pressable
            key={p}
            accessibilityRole="button"
            onPress={() => void enviar(p)}
            style={({ pressed }) => [s.rapida, pressed && { backgroundColor: colores.verdeClaro }]}
          >
            <Text style={tipo.cuerpo}>{p}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenido: { paddingHorizontal: forma.margen, paddingBottom: 32, gap: 12 },
  respuesta: {
    backgroundColor: colores.tarjeta, borderRadius: forma.radio, borderWidth: 2, borderColor: colores.borde,
    padding: 22, gap: 10, marginBottom: 8,
  },
  microfono: { alignItems: 'center', gap: 12, marginVertical: 8 },
  botonMic: {
    width: 160, height: 160, borderRadius: 80, backgroundColor: colores.primario,
    alignItems: 'center', justifyContent: 'center',
  },
  botonMicChico: { width: 112, height: 112, borderRadius: 56 },
  filaEntrada: { flexDirection: 'row', gap: 10, alignItems: 'stretch', marginBottom: 8 },
  entrada: {
    flex: 1, minHeight: 66, backgroundColor: colores.tarjeta, borderRadius: 20, borderWidth: 2,
    borderColor: colores.borde, paddingHorizontal: 18, paddingVertical: 14,
  },
  enviar: {
    width: 92, borderRadius: 20, backgroundColor: colores.primario, alignItems: 'center', justifyContent: 'center', gap: 2,
  },
  rapida: {
    minHeight: 66, backgroundColor: colores.tarjeta, borderRadius: 20, borderWidth: 2, borderColor: colores.borde,
    paddingHorizontal: 22, justifyContent: 'center', paddingVertical: 14,
  },
});
