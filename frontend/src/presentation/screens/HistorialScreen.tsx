// PANTALLA · Historial: tomas confirmadas de los últimos días.
import { Check } from 'lucide-react-native';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fechaLarga, horaAmigable, horaDeISO } from '../../domain/medicamentos/Medicamento';
import { Encabezado } from '../components/Encabezado';
import { useDosia } from '../hooks/useDosia';
import { colores, forma, tipo } from '../theme';

export function HistorialScreen() {
  const insets = useSafeAreaInsets();
  const { tomas, medicamentos } = useDosia();

  // Agrupar las tomas por fecha, de la más reciente a la más antigua
  const fechas = [...new Set(tomas.map((t) => t.fecha))].sort().reverse();

  return (
    <ScrollView style={s.pantalla} contentContainerStyle={[s.contenido, { paddingTop: insets.top + 16 }]}>
      <Encabezado titulo="Historial" />

      {fechas.length === 0 && (
        <Text style={[tipo.cuerpo, { color: colores.textoSecundario }]}>
          Todavía no hay tomas registradas.
        </Text>
      )}

      {fechas.map((fecha) => (
        <View key={fecha} style={s.tarjeta}>
          <Text style={tipo.cuerpoBold}>{fechaLarga(new Date(`${fecha}T12:00:00`))}</Text>
          {tomas
            .filter((t) => t.fecha === fecha)
            .sort((a, b) => a.horario.localeCompare(b.horario))
            .map((t) => {
              const med = medicamentos.find((m) => m.id === t.medicamentoId);
              return (
                <View key={t.id} style={s.fila}>
                  <Check size={26} color={colores.primario} />
                  <View style={{ flex: 1 }}>
                    <Text style={tipo.cuerpoBold}>{med ? `${med.nombre} ${med.dosis}` : 'Medicamento eliminado'}</Text>
                    <Text style={[tipo.nav, { color: colores.textoSecundario }]}>
                      Programada {horaAmigable(t.horario)} · tomada {horaDeISO(t.confirmadaEn)}
                    </Text>
                  </View>
                </View>
              );
            })}
        </View>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenido: { paddingHorizontal: forma.margen, paddingBottom: 32, gap: 16 },
  tarjeta: {
    backgroundColor: colores.tarjeta, borderRadius: forma.radio, borderWidth: 2,
    borderColor: colores.borde, padding: 22, gap: 12,
  },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});