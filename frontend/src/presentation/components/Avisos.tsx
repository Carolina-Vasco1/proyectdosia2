// ORGANISMOS: aviso "sin internet" (ámbar) y alerta de interacción (rojo).
import { AlertTriangle, WifiOff } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { colores, forma, tipo } from '../theme';

export function AvisoSinInternet({ texto }: { texto?: string }) {
  return (
    <View style={[s.caja, s.ambar]} accessibilityRole="alert">
      <WifiOff size={34} color={colores.ambarTexto} strokeWidth={2} />
      <Text style={[tipo.cuerpo, s.flex, { color: colores.ambarTextoAviso }]}>
        {texto ?? 'No hay internet. No te preocupes: tus tomas se guardan y se envían solas a tu familia.'}
      </Text>
    </View>
  );
}

export function AlertaInteraccion({ titulo, mensaje, nivel = 'peligro' }: {
  titulo: string; mensaje: string; nivel?: 'peligro' | 'precaucion';
}) {
  const peligro = nivel === 'peligro';
  return (
    <View
      style={[s.caja, s.columna, peligro ? s.roja : s.ambar]}
      accessibilityRole="alert"
    >
      <View style={s.filaTitulo}>
        <AlertTriangle size={36} color={peligro ? colores.alertaIcono : colores.ambarTexto} strokeWidth={2} />
        <Text style={[tipo.cuerpoBold, s.flex, { color: peligro ? colores.alertaTexto : colores.ambarTextoAviso }]}>
          {titulo}
        </Text>
      </View>
      <Text style={[tipo.cuerpo, { color: peligro ? colores.alertaTexto : colores.ambarTextoAviso }]}>{mensaje}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  caja: {
    flexDirection: 'row',
    gap: 14,
    padding: 22,
    borderRadius: forma.radio,
    borderWidth: 2,
    marginBottom: 16,
  },
  columna: { flexDirection: 'column', gap: 8 },
  filaTitulo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ambar: { backgroundColor: colores.ambarFondo, borderColor: colores.acento },
  roja: { backgroundColor: colores.alertaFondo, borderColor: colores.alerta },
  flex: { flex: 1 },
});
