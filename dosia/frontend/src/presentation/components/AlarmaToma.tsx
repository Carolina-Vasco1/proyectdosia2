// ORGANISMO: pantalla de alarma a pantalla completa ("¡Es hora de tu pastilla!").
import { BellRing, CircleCheck, Clock } from 'lucide-react-native';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Animated, Easing, Modal, StyleSheet, Text, View } from 'react-native';

import { horaAmigable, textoCantidad } from '../../domain/medicamentos/Medicamento';
import { dispensacionDe } from '../../domain/pastillero/Pastillero';
import { alarma } from '../../infrastructure/contenedor';
import { useDosia } from '../hooks/useDosia';
import { colores, forma, tipo } from '../theme';
import { BotonGrande } from './BotonGrande';

export function AlarmaToma() {
  const activa = useSyncExternalStore(alarma.suscribir, alarma.getActiva);
  const { pastillero } = useDosia();

  // Campana que "late" mientras suena la alarma
  const escala = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!activa) return;
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(escala, { toValue: 1.15, duration: 400, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(escala, { toValue: 1, duration: 400, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [activa, escala]);

  if (!activa) return null;
  const disp = dispensacionDe(pastillero, activa.medicamento.id, activa.horario);

  return (
    <Modal visible animationType="fade" statusBarTranslucent onRequestClose={() => alarma.posponer()}>
      <View style={s.fondo}>
        <View style={s.tarjeta} accessibilityRole="alert" accessibilityLiveRegion="assertive">
          <Animated.View style={[s.circulo, { transform: [{ scale: escala }] }]}>
            <BellRing size={64} color={colores.ambarTexto} strokeWidth={2} />
          </Animated.View>
          <Text style={[tipo.titulo32, s.centro]}>¡Es hora de tu pastilla!</Text>
          <Text style={[tipo.titulo28, s.centro]}>{activa.medicamento.nombre}</Text>
          <Text style={[tipo.cuerpo, s.centro, { color: colores.textoSecundario }]}>
            {activa.medicamento.dosis} · {textoCantidad(activa.medicamento.cantidad)}
          </Text>
          <View style={s.fila}>
            <Clock size={28} color={colores.primario} />
            <Text style={[tipo.cuerpoBold, { color: colores.primario }]}>{horaAmigable(activa.horario)}</Text>
          </View>
          {disp && (
            <View style={s.lista}>
              <CircleCheck size={26} color={colores.primario} />
              <Text style={[tipo.cuerpo, { color: colores.primario, flex: 1, fontSize: 20, lineHeight: 26 }]}>
                Está lista en el compartimento {disp.compartimento}
              </Text>
            </View>
          )}
        </View>
        <View style={s.botones}>
          <BotonGrande texto="Ya la tomé" variante="claro" onPress={() => alarma.confirmar()} />
          <BotonGrande texto="Recordar en 10 minutos" variante="contorno" onPress={() => alarma.posponer(10)} />
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.primario, padding: forma.margen, justifyContent: 'center', gap: 28 },
  tarjeta: {
    backgroundColor: colores.tarjeta, borderRadius: forma.radio, borderWidth: 3, borderColor: colores.acento,
    padding: 26, alignItems: 'center', gap: 10,
  },
  circulo: {
    width: 120, height: 120, borderRadius: 60, backgroundColor: colores.ambarIcono,
    alignItems: 'center', justifyContent: 'center', marginBottom: 6,
  },
  centro: { textAlign: 'center' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lista: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6, alignSelf: 'stretch',
    backgroundColor: colores.verdeClaro, borderRadius: 16, padding: 12,
  },
  botones: { gap: 18 },
});
