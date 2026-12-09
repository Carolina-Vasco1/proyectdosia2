// PANTALLA 2 · Hoy: la toma actual, el botón "Ya la tomé" y la siguiente dosis.
import { Check, CircleCheck, Clock, Pill, Undo2 } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  dosisDelDia, esHora, fechaISO, fechaLarga, horaAmigable, horaDeISO, siguienteToma, textoCantidad, tomaActual,
  type DosisDelDia, type Toma,
} from '../../domain/medicamentos/Medicamento';
import { dispensacionDe } from '../../domain/pastillero/Pastillero';
import { BotonGrande } from '../components/BotonGrande';
import { Logo } from '../components/Logo';
import { store, useAhora, useDosia } from '../hooks/useDosia';
import { colores, forma, tipo } from '../theme';

const SEGUNDOS_DESHACER = 5;

export function HoyScreen({ onAbrirMedicamentos }: { onAbrirMedicamentos: () => void }) {
  const insets = useSafeAreaInsets();
  const { medicamentos, tomas, pastillero, nombre } = useDosia();
  const ahora = useAhora();
  const dosis = dosisDelDia(medicamentos, tomas, fechaISO(ahora));

  // Estado 2b del Figma: toma recién registrada con opción "Deshacer" durante 5 s
  const [reciente, setReciente] = useState<{ toma: Toma; dosis: DosisDelDia } | null>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (temporizador.current) clearTimeout(temporizador.current); }, []);

  const actual = reciente?.dosis ?? tomaActual(dosis);
  const siguiente = reciente ? tomaActual(dosis) : siguienteToma(dosis, actual);

  const confirmar = () => {
    if (!actual) return;
    const toma = store.confirmarToma(actual.medicamento.id, actual.horario);
    setReciente({ toma, dosis: actual });
    temporizador.current = setTimeout(() => setReciente(null), SEGUNDOS_DESHACER * 1000);
  };

  const deshacer = () => {
    if (!reciente) return;
    if (temporizador.current) clearTimeout(temporizador.current);
    store.deshacerToma(reciente.toma.id);
    setReciente(null);
  };

  return (
    <ScrollView style={s.pantalla} contentContainerStyle={[s.contenido, { paddingTop: insets.top + 24 }]}>
      {/* Encabezado: logo + saludo */}
      <View style={s.encabezado}>
        <Logo tamano={52} />
        <View style={{ flex: 1 }}>
          <Text style={tipo.titulo34} accessibilityRole="header">{nombre ? `Hola, ${nombre}` : 'Hola'}</Text>
          <Text style={[tipo.cuerpo, { color: colores.textoSecundario }]}>{fechaLarga(ahora)}</Text>
        </View>
      </View>

      {medicamentos.length === 0 ? (
        <View style={[s.tarjeta, s.tarjetaNeutra]}>
          <Text style={tipo.titulo28}>Aún no hay pastillas</Text>
          <Text style={[tipo.cuerpo, { color: colores.textoSecundario }]}>
            Pide a tu cuidador/a que registre tus medicamentos y horarios.
          </Text>
          <View style={{ height: 8 }} />
          <BotonGrande texto="Agregar medicamentos" onPress={onAbrirMedicamentos} />
        </View>
      ) : !actual ? (
        <View style={[s.tarjeta, s.tarjetaNeutra, { alignItems: 'center' }]}>
          <View style={s.circuloCheck}><Check size={48} color={colores.primario} strokeWidth={2.5} /></View>
          <Text style={[tipo.titulo28, { textAlign: 'center' }]}>¡Listo por hoy!</Text>
          <Text style={[tipo.cuerpo, { color: colores.textoSecundario, textAlign: 'center' }]}>
            Tomaste todas tus pastillas. Mañana te aviso.
          </Text>
        </View>
      ) : (
        <>
          <TarjetaToma dosis={actual} ahora={ahora} dispensadaEn={dispensacionDe(pastillero, actual.medicamento.id, actual.horario)?.compartimento} />

          {reciente ? (
            <>
              <View style={s.registrada} accessibilityLiveRegion="polite">
                <Check size={36} color={colores.primario} strokeWidth={2.5} />
                <Text style={[tipo.boton, { color: colores.primario }]}>Toma registrada</Text>
              </View>
              <Pressable onPress={deshacer} style={s.deshacer} accessibilityRole="button" accessibilityLabel="Deshacer">
                <Undo2 size={28} color={colores.primario} />
                <Text style={[tipo.cuerpoBold, s.subrayado]}>Deshacer</Text>
              </Pressable>
            </>
          ) : (
            <BotonGrande texto="Ya la tomé" onPress={confirmar} />
          )}

          {siguiente && (
            <View style={s.siguiente}>
              <Clock size={28} color={colores.textoSecundario} />
              <Text style={[tipo.cuerpo, { color: colores.textoSecundario, flex: 1 }]}>
                Siguiente: {horaAmigable(siguiente.horario)} · {siguiente.medicamento.nombre} {siguiente.medicamento.dosis}
              </Text>
            </View>
          )}
        </>
      )}

      {dosis.length > 0 && <Historial dosis={dosis} pastillero={pastillero} />}
    </ScrollView>
  );
}

// ORGANISMO: tarjeta de toma actual
function TarjetaToma({ dosis, ahora, dispensadaEn }: { dosis: DosisDelDia; ahora: Date; dispensadaEn?: number }) {
  const toca = esHora(dosis.horario, ahora);
  return (
    <View style={[s.tarjeta, toca ? s.tarjetaActual : s.tarjetaNeutra]}>
      <View style={s.filaEtiqueta}>
        <View style={s.circuloPastilla}><Pill size={30} color={colores.ambarTexto} strokeWidth={2} /></View>
        <Text style={[tipo.cuerpoBold, { color: colores.ambarTexto }]}>{toca ? 'Toma actual' : 'Próxima toma'}</Text>
      </View>
      <Text style={tipo.titulo28}>{toca ? 'Es hora de tu pastilla' : 'Tu próxima pastilla'}</Text>
      <Text style={tipo.cuerpoBold}>{dosis.medicamento.nombre}</Text>
      <Text style={[tipo.cuerpo, { color: colores.textoSecundario }]}>
        {dosis.medicamento.dosis} · {textoCantidad(dosis.medicamento.cantidad)}
      </Text>
      <View style={s.filaHora}>
        <Clock size={28} color={colores.primario} />
        <Text style={[tipo.cuerpoBold, { color: colores.primario }]}>{horaAmigable(dosis.horario)}</Text>
      </View>
      {dispensadaEn !== undefined && !dosis.toma && (
        <View style={s.dispensada}>
          <CircleCheck size={26} color={colores.primario} />
          <Text style={[tipo.cuerpo, { color: colores.primario, flex: 1, fontSize: 19, lineHeight: 25 }]}>
            El pastillero ya la dejó lista en el compartimento {dispensadaEn}
          </Text>
        </View>
      )}
    </View>
  );
}

// Historial del día: diferencia "dispensada por el pastillero" de "confirmada por ti"
function Historial({ dosis, pastillero }: { dosis: DosisDelDia[]; pastillero: ReturnType<typeof useDosia>['pastillero'] }) {
  return (
    <View style={s.historial}>
      <Text style={[tipo.cuerpoBold, { marginBottom: 4 }]}>Tus pastillas de hoy</Text>
      {dosis.map((d) => {
        const disp = dispensacionDe(pastillero, d.medicamento.id, d.horario);
        const estado = d.toma
          ? { texto: `Tomada · ${horaDeISO(d.toma.confirmadaEn)}`, color: colores.primario, fondo: colores.verdeClaro }
          : disp
            ? { texto: 'Lista en el pastillero', color: colores.ambarTexto, fondo: colores.ambarIcono }
            : { texto: 'Pendiente', color: colores.textoSecundario, fondo: colores.fondo };
        return (
          <View key={`${d.medicamento.id}-${d.horario}`} style={s.filaHistorial}>
            <View style={{ flex: 1 }}>
              <Text style={[tipo.cuerpoBold, { fontSize: 20 }]}>{horaAmigable(d.horario)}</Text>
              <Text style={[tipo.cuerpo, { fontSize: 20, color: colores.textoSecundario }]}>
                {d.medicamento.nombre} {d.medicamento.dosis}
              </Text>
            </View>
            <View style={[s.chip, { backgroundColor: estado.fondo }]}>
              <Text style={[tipo.navBold, { color: estado.color }]}>{estado.texto}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenido: { paddingHorizontal: forma.margen, paddingBottom: 32, gap: 20 },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  tarjeta: { backgroundColor: colores.tarjeta, borderRadius: forma.radio, borderWidth: 2, padding: 26, gap: 10 },
  tarjetaActual: { borderColor: colores.acento },
  tarjetaNeutra: { borderColor: colores.borde },
  filaEtiqueta: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 4 },
  circuloPastilla: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: colores.ambarIcono,
    alignItems: 'center', justifyContent: 'center',
  },
  filaHora: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dispensada: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6,
    backgroundColor: colores.verdeClaro, borderRadius: 16, padding: 12,
  },
  circuloCheck: {
    width: 96, height: 96, borderRadius: 48, backgroundColor: colores.verdeClaro,
    alignItems: 'center', justifyContent: 'center',
  },
  registrada: {
    height: forma.alturaBoton, borderRadius: forma.radio, backgroundColor: colores.verdeClaro,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12,
  },
  deshacer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 6 },
  subrayado: { color: colores.primario, textDecorationLine: 'underline' },
  siguiente: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  historial: {
    backgroundColor: colores.tarjeta, borderRadius: forma.radio, borderWidth: 2, borderColor: colores.borde,
    padding: 22, gap: 12, marginTop: 4,
  },
  filaHistorial: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chip: { borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, maxWidth: 170 },
});
