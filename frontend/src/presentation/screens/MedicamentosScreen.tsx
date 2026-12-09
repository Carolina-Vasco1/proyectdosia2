// PANTALLA de gestión (cuidador/a): registrar, editar y eliminar medicamentos y horarios.
import { ArrowLeft, Minus, Pencil, Plus, Trash2, X } from 'lucide-react-native';
import { useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  horaAmigable, MAX_COMPARTIMENTOS, normalizarHora, textoCantidad,
  type Medicamento, type MedicamentoForm,
} from '../../domain/medicamentos/Medicamento';
import { BotonGrande } from '../components/BotonGrande';
import { store, useDosia } from '../hooks/useDosia';
import { colores, forma, tipo } from '../theme';

const FORM_VACIO: MedicamentoForm = { nombre: '', dosis: '', cantidad: 1, horarios: ['08:00'] };

export function MedicamentosScreen({ onVolver }: { onVolver: () => void }) {
  const insets = useSafeAreaInsets();
  const { medicamentos, nombre } = useDosia();
  const [form, setForm] = useState<MedicamentoForm | null>(null);
  const [nombrePersona, setNombrePersona] = useState(nombre);

  if (form) {
    return <Formulario inicial={form} onCerrar={() => setForm(null)} medicamentos={medicamentos} />;
  }

  const eliminar = (m: Medicamento) =>
    Alert.alert('Eliminar medicamento', `¿Seguro que quieres eliminar ${m.nombre}?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => store.eliminarMedicamento(m.id) },
    ]);

  return (
    <ScrollView style={s.pantalla} contentContainerStyle={[s.contenido, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }]}>
      <Pressable onPress={onVolver} style={s.volver} accessibilityRole="button" accessibilityLabel="Volver">
        <ArrowLeft size={30} color={colores.primario} />
        <Text style={[tipo.cuerpoBold, { color: colores.primario }]}>Volver</Text>
      </Pressable>
      <Text style={tipo.titulo32} accessibilityRole="header">Mis medicamentos</Text>

      <View style={s.tarjeta}>
        <Text style={tipo.cuerpoBold}>¿Cómo se llama la persona?</Text>
        <TextInput
          value={nombrePersona}
          onChangeText={(v) => { setNombrePersona(v); store.cambiarNombre(v); }}
          placeholder="Ej: Rosa"
          placeholderTextColor={colores.textoSecundario}
          style={[tipo.cuerpo, s.input]}
        />
      </View>

      {medicamentos.length === 0 && (
        <Text style={[tipo.cuerpo, { color: colores.textoSecundario }]}>Todavía no hay medicamentos registrados.</Text>
      )}

      {[...medicamentos].sort((a, b) => a.compartimento - b.compartimento).map((m) => (
        <View key={m.id} style={s.tarjeta}>
          <View style={s.filaTitulo}>
            <View style={s.numero}><Text style={[tipo.navBold, { color: colores.blanco }]}>{m.compartimento}</Text></View>
            <Text style={[tipo.cuerpoBold, { flex: 1 }]}>{m.nombre}</Text>
          </View>
          <Text style={[tipo.cuerpo, { color: colores.textoSecundario }]}>{m.dosis} · {textoCantidad(m.cantidad)}</Text>
          <View style={s.chips}>
            {m.horarios.map((h) => (
              <View key={h} style={s.chip}><Text style={[tipo.navBold, { color: colores.primario }]}>{horaAmigable(h)}</Text></View>
            ))}
          </View>
          <View style={s.acciones}>
            <Pressable style={s.accion} onPress={() => setForm({ ...m })} accessibilityRole="button">
              <Pencil size={24} color={colores.primario} />
              <Text style={[tipo.navBold, { color: colores.primario }]}>Editar</Text>
            </Pressable>
            <Pressable style={[s.accion, { borderColor: colores.alerta }]} onPress={() => eliminar(m)} accessibilityRole="button">
              <Trash2 size={24} color={colores.alerta} />
              <Text style={[tipo.navBold, { color: colores.alerta }]}>Eliminar</Text>
            </Pressable>
          </View>
        </View>
      ))}

      {medicamentos.length < MAX_COMPARTIMENTOS && (
        <BotonGrande
          texto="Agregar medicamento"
          icono={<Plus size={30} color={colores.blanco} />}
          onPress={() => setForm({ ...FORM_VACIO, horarios: [...FORM_VACIO.horarios] })}
        />
      )}
    </ScrollView>
  );
}

function Formulario({ inicial, onCerrar, medicamentos }: {
  inicial: MedicamentoForm; onCerrar: () => void; medicamentos: Medicamento[];
}) {
  const insets = useSafeAreaInsets();
  const [f, setF] = useState<MedicamentoForm>(inicial);
  const [error, setError] = useState<string | null>(null);
  const ocupados = new Set(medicamentos.filter((m) => m.id !== f.id).map((m) => m.compartimento));

  const guardar = () => {
    const horarios = f.horarios.filter((h) => h.trim()).map(normalizarHora);
    const err = store.guardarMedicamento({ ...f, horarios });
    if (err) setError(err);
    else onCerrar();
  };

  const cambiarHorario = (i: number, valor: string) =>
    setF({ ...f, horarios: f.horarios.map((h, j) => (j === i ? valor : h)) });

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={s.pantalla}
        contentContainerStyle={[s.contenido, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable onPress={onCerrar} style={s.volver} accessibilityRole="button">
          <ArrowLeft size={30} color={colores.primario} />
          <Text style={[tipo.cuerpoBold, { color: colores.primario }]}>Cancelar</Text>
        </Pressable>
        <Text style={tipo.titulo32}>{f.id ? 'Editar medicamento' : 'Nuevo medicamento'}</Text>

        <Campo etiqueta="Nombre">
          <TextInput value={f.nombre} onChangeText={(nombre) => setF({ ...f, nombre })} placeholder="Ej: Metformina"
            placeholderTextColor={colores.textoSecundario} style={[tipo.cuerpo, s.input]} autoCapitalize="words" />
        </Campo>

        <Campo etiqueta="Dosis">
          <TextInput value={f.dosis} onChangeText={(dosis) => setF({ ...f, dosis })} placeholder="Ej: 500 mg"
            placeholderTextColor={colores.textoSecundario} style={[tipo.cuerpo, s.input]} />
        </Campo>

        <Campo etiqueta="Pastillas por toma">
          <View style={s.contador}>
            <Pressable style={s.botonContador} onPress={() => setF({ ...f, cantidad: Math.max(1, f.cantidad - 1) })}
              accessibilityLabel="Menos">
              <Minus size={30} color={colores.primario} />
            </Pressable>
            <Text style={[tipo.titulo28, { minWidth: 60, textAlign: 'center' }]}>{f.cantidad}</Text>
            <Pressable style={s.botonContador} onPress={() => setF({ ...f, cantidad: Math.min(10, f.cantidad + 1) })}
              accessibilityLabel="Más">
              <Plus size={30} color={colores.primario} />
            </Pressable>
          </View>
        </Campo>

        <Campo etiqueta="Horarios (formato 24 h, ej: 08:00 o 20:00)">
          {f.horarios.map((h, i) => (
            <View key={i} style={s.filaHorario}>
              <TextInput
                value={h}
                onChangeText={(v) => cambiarHorario(i, v)}
                onEndEditing={() => h && cambiarHorario(i, normalizarHora(h))}
                placeholder="HH:MM"
                placeholderTextColor={colores.textoSecundario}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
                style={[tipo.cuerpoBold, s.input, { flex: 1 }]}
              />
              {f.horarios.length > 1 && (
                <Pressable style={s.quitar} onPress={() => setF({ ...f, horarios: f.horarios.filter((_, j) => j !== i) })}
                  accessibilityLabel="Quitar horario">
                  <X size={26} color={colores.alerta} />
                  <Text style={[tipo.navBold, { color: colores.alerta }]}>Quitar</Text>
                </Pressable>
              )}
            </View>
          ))}
          {f.horarios.length < 6 && (
            <Pressable style={s.agregarHorario} onPress={() => setF({ ...f, horarios: [...f.horarios, ''] })}>
              <Plus size={26} color={colores.primario} />
              <Text style={[tipo.cuerpoBold, { color: colores.primario }]}>Agregar horario</Text>
            </Pressable>
          )}
        </Campo>

        <Campo etiqueta="Compartimento del pastillero">
          <View style={s.chips}>
            <Pressable onPress={() => setF({ ...f, compartimento: undefined })}
              style={[s.chipComp, !f.compartimento && s.chipSel]}>
              <Text style={[tipo.navBold, { color: !f.compartimento ? colores.blanco : colores.primario }]}>Automático</Text>
            </Pressable>
            {Array.from({ length: MAX_COMPARTIMENTOS }, (_, i) => i + 1).map((n) => {
              const sel = f.compartimento === n;
              const ocupado = ocupados.has(n);
              return (
                <Pressable key={n} disabled={ocupado} onPress={() => setF({ ...f, compartimento: n })}
                  style={[s.chipComp, sel && s.chipSel, ocupado && { opacity: 0.35 }]}>
                  <Text style={[tipo.navBold, { color: sel ? colores.blanco : colores.primario }]}>{n}</Text>
                </Pressable>
              );
            })}
          </View>
        </Campo>

        {error && (
          <View style={s.error}><Text style={[tipo.cuerpo, { color: colores.alertaTexto }]}>{error}</Text></View>
        )}

        <BotonGrande texto="Guardar" onPress={guardar} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Campo({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={tipo.cuerpoBold}>{etiqueta}</Text>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenido: { paddingHorizontal: forma.margen, gap: 16 },
  volver: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, alignSelf: 'flex-start' },
  tarjeta: {
    backgroundColor: colores.tarjeta, borderRadius: forma.radio, borderWidth: 2, borderColor: colores.borde,
    padding: 22, gap: 10,
  },
  filaTitulo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  numero: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: colores.primario, alignItems: 'center', justifyContent: 'center',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: colores.verdeClaro, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  acciones: { flexDirection: 'row', gap: 12, marginTop: 4 },
  accion: {
    flex: 1, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', minHeight: 56,
    borderRadius: 16, borderWidth: 2, borderColor: colores.primario,
  },
  input: {
    backgroundColor: colores.tarjeta, borderWidth: 2, borderColor: colores.borde, borderRadius: 16,
    paddingHorizontal: 16, minHeight: 60,
  },
  contador: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  botonContador: {
    width: 64, height: 64, borderRadius: 32, borderWidth: 2, borderColor: colores.primario,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colores.tarjeta,
  },
  filaHorario: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  quitar: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 10 },
  agregarHorario: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  chipComp: {
    minWidth: 56, height: 56, paddingHorizontal: 14, borderRadius: 16, borderWidth: 2, borderColor: colores.primario,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colores.tarjeta,
  },
  chipSel: { backgroundColor: colores.primario },
  error: { backgroundColor: colores.alertaFondo, borderRadius: 16, padding: 16, borderWidth: 2, borderColor: colores.alerta },
});
