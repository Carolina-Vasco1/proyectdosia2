// PANTALLA 3 · Mi Pastillero: estado del gemelo digital (batería, conexión, compartimentos).
import {
  AlertTriangle, BatteryLow, Box, BatteryMedium, Check, Clock, Pill, Plug, Settings2, Wifi, WifiOff,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  dosisDelDia, fechaISO, horaAmigable, horaDeISO, tomasPendientes,
} from '../../domain/medicamentos/Medicamento';
import { URL_GEMELO_3D } from '../../infrastructure/contenedor';
import { resumirEstado, textoBateria, type Compartimento } from '../../domain/pastillero/Pastillero';
import { AvisoSinInternet } from '../components/Avisos';
import { BotonGrande } from '../components/BotonGrande';
import { Encabezado } from '../components/Encabezado';
import { useAhora, useDosia } from '../hooks/useDosia';
import { colores, forma, tipo } from '../theme';

const ESTILO_NIVEL = {
  ok: { fondo: colores.verdeClaro, icono: colores.primario },
  atencion: { fondo: colores.ambarIcono, icono: colores.ambarTexto },
  problema: { fondo: colores.alertaFondo, icono: colores.alertaIcono },
};

export function PastilleroScreen({ onAbrirMedicamentos }: { onAbrirMedicamentos: () => void }) {
  const insets = useSafeAreaInsets();
  const { pastillero, enLinea, medicamentos, tomas, pendientes } = useDosia();
  const ahora = useAhora();
  const faltan = tomasPendientes(dosisDelDia(medicamentos, tomas, fechaISO(ahora)));
  const resumen = resumirEstado(pastillero);
  const estilo = ESTILO_NIVEL[resumen.nivel];

  return (
    <ScrollView style={s.pantalla} contentContainerStyle={[s.contenido, { paddingTop: insets.top + 16 }]}>
      <Encabezado titulo="Mi Pastillero" />

      {!enLinea && <AvisoSinInternet />}
      {!enLinea && pendientes.length > 0 && (
        <Text style={[tipo.nav, { color: colores.ambarTextoAviso, marginTop: -8 }]}>
          Por enviar: {pendientes.length} {pendientes.length === 1 ? 'cambio' : 'cambios'}
        </Text>
      )}

      {/* ORGANISMO: estado del pastillero */}
      <View style={s.tarjeta}>
        <View style={[s.circulo, { backgroundColor: estilo.fondo }]}>
          {resumen.nivel === 'ok'
            ? <Check size={64} color={estilo.icono} strokeWidth={2.5} />
            : <AlertTriangle size={60} color={estilo.icono} strokeWidth={2} />}
        </View>
        <Text style={[tipo.titulo34, { textAlign: 'center' }]}>{resumen.titulo}</Text>
        {resumen.detalle && (
          <Text style={[tipo.cuerpo, { textAlign: 'center', color: colores.textoSecundario }]}>{resumen.detalle}</Text>
        )}
        <View style={s.separador} />
        <View style={s.datos}>
          {pastillero && pastillero.rtc && (
            <>
              <Dato icono={pastillero.bateria < 20
                ? <BatteryLow size={32} color={colores.alerta} />
                : <BatteryMedium size={32} color={colores.primario} />}
                texto={`${textoBateria(pastillero)} (${pastillero.bateria} %)`} />
              <Dato
                icono={pastillero.con_luz ? <Plug size={32} color={colores.primario} /> : <Plug size={32} color={colores.ambarTexto} />}
                texto={pastillero.con_luz ? 'Conectado a la luz' : 'Sin luz: funciona con batería'}
              />
              <Dato
                icono={pastillero.conectado ? <Wifi size={32} color={colores.primario} /> : <WifiOff size={32} color={colores.alerta} />}
                texto={pastillero.conectado ? 'Pastillero en línea' : 'Pastillero sin conexión'}
              />
              <Dato icono={<Clock size={32} color={colores.primario} />} texto={`Reloj del pastillero: ${horaDeISO(pastillero.rtc)}`} />
            </>
          )}
          <Dato
            icono={<Pill size={32} color={colores.primario} />}
            texto={faltan === 0 ? 'No faltan tomas hoy' : `Faltan ${faltan} ${faltan === 1 ? 'toma' : 'tomas'} hoy`}
          />
        </View>
      </View>

      {/* Compartimentos del gemelo digital */}
      <Text style={[tipo.titulo28, { marginTop: 8 }]}>Compartimentos</Text>
      <View style={s.grilla}>
        {(pastillero?.compartimentos?.length ? pastillero.compartimentos : compartimentosLocales(medicamentos))
          .map((c) => (
            <TarjetaCompartimento
              key={c.numero}
              c={c}
              horarios={medicamentos.find((m) => m.id === c.medicamento_id)?.horarios ?? []}
            />
          ))}
      </View>

      {pastillero?.actualizado_en && !enLinea && (
        <Text style={[tipo.nav, { color: colores.textoSecundario, textAlign: 'center' }]}>
          Último dato recibido: {horaDeISO(pastillero.actualizado_en)}
        </Text>
      )}

      <BotonGrande
        texto="Ver pastillero en 3D"
        icono={<Box size={28} color={colores.blanco} />}
        onPress={() => void Linking.openURL(URL_GEMELO_3D)}
      />

      <BotonGrande
        texto="Mis medicamentos"
        variante="contornoClaro"
        icono={<Settings2 size={28} color={colores.primario} />}
        onPress={onAbrirMedicamentos}
      />
    </ScrollView>
  );
}

function Dato({ icono, texto }: { icono: ReactNode; texto: string }) {
  return (
    <View style={s.dato}>
      {icono}
      <Text style={[tipo.cuerpoBold, { flex: 1 }]}>{texto}</Text>
    </View>
  );
}

function TarjetaCompartimento({ c, horarios }: { c: Compartimento; horarios: string[] }) {
  const vacio = !c.medicamento_id;
  const pocas = !vacio && c.pastillas <= 3;
  return (
    <View style={[s.compartimento, vacio && s.compartimentoVacio, pocas && { borderColor: colores.acento }]}>
      <View style={[s.numero, vacio && { backgroundColor: colores.borde }]}>
        <Text style={[tipo.navBold, { color: vacio ? colores.textoSecundario : colores.blanco }]}>{c.numero}</Text>
      </View>
      {vacio ? (
        <Text style={[tipo.nav, { color: colores.textoSecundario }]}>Vacío</Text>
      ) : (
        <>
          <Text style={[tipo.cuerpoBold, { fontSize: 19, lineHeight: 24 }]} numberOfLines={2}>{c.medicamento}</Text>
          <Text style={[tipo.nav, { color: pocas ? colores.ambarTexto : colores.textoSecundario }]}>
            {c.pastillas} pastillas
          </Text>
          {horarios.length > 0 && (
            <Text style={[tipo.nav, { color: colores.textoSecundario }]}>{horarios.map(horaAmigable).join(' · ')}</Text>
          )}
        </>
      )}
    </View>
  );
}

/** Si aún no llega el estado del gemelo, se dibujan los compartimentos con los datos locales. */
function compartimentosLocales(meds: ReturnType<typeof useDosia>['medicamentos']): Compartimento[] {
  return Array.from({ length: 6 }, (_, i) => {
    const m = meds.find((x) => x.compartimento === i + 1);
    return {
      numero: i + 1, medicamento_id: m?.id ?? null, medicamento: m ? `${m.nombre} ${m.dosis}` : null,
      pastillas: m ? 28 : 0, ultima_dispensacion: null,
    };
  });
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenido: { paddingHorizontal: forma.margen, paddingBottom: 32, gap: 16 },
  tarjeta: {
    backgroundColor: colores.tarjeta, borderRadius: forma.radio, borderWidth: 2, borderColor: colores.borde,
    padding: 26, alignItems: 'center', gap: 12,
  },
  circulo: { width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center' },
  separador: { height: 2, backgroundColor: colores.borde, alignSelf: 'stretch', borderRadius: 1, marginVertical: 4 },
  datos: { alignSelf: 'stretch', gap: 14 },
  dato: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grilla: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  compartimento: {
    width: '48%', flexGrow: 1, backgroundColor: colores.tarjeta, borderRadius: 20, borderWidth: 2,
    borderColor: colores.borde, padding: 16, gap: 4, minHeight: 130,
  },
  compartimentoVacio: { backgroundColor: colores.fondo, borderStyle: 'dashed' },
  numero: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: colores.primario,
    alignItems: 'center', justifyContent: 'center', marginBottom: 4,
  },
});
