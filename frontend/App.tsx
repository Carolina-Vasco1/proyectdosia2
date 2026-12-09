// DOSIA · App móvil — "Tu tratamiento sigue, aunque se vaya la luz".
// Se importan solo los pesos usados en el diseño (más liviano)
import { AtkinsonHyperlegible_400Regular } from '@expo-google-fonts/atkinson-hyperlegible/400Regular';
import { AtkinsonHyperlegible_700Bold } from '@expo-google-fonts/atkinson-hyperlegible/700Bold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { alarma } from './src/infrastructure/contenedor';
import { AlarmaToma } from './src/presentation/components/AlarmaToma';
import { BarraPestanas, type Pestana } from './src/presentation/components/BarraPestanas';
import { store, useDosia } from './src/presentation/hooks/useDosia';
import { HoyScreen } from './src/presentation/screens/HoyScreen';
import { InicioScreen } from './src/presentation/screens/InicioScreen';
import { MedicamentosScreen } from './src/presentation/screens/MedicamentosScreen';
import { PastilleroScreen } from './src/presentation/screens/PastilleroScreen';
import { PreguntarScreen } from './src/presentation/screens/PreguntarScreen';
import { colores } from './src/presentation/theme';


export default function App() {
  const [fuentesListas] = useFonts({
    Nunito_700Bold, Nunito_800ExtraBold, AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold,
  });
  const { cargado, bienvenidaVista } = useDosia();
  const [pestana, setPestana] = useState<Pestana>('hoy');
  const [gestion, setGestion] = useState(false);

  useEffect(() => {
    void store.iniciar().then(() => alarma.iniciar());
    return () => {
      alarma.detener();
      store.detener();
    };
  }, []);

  // Botón "atrás" de Android cierra la pantalla de medicamentos
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (gestion) { setGestion(false); return true; }
      return false;
    });
    return () => sub.remove();
  }, [gestion]);

  if (!fuentesListas || !cargado) {
    return (
      <View style={{ flex: 1, backgroundColor: colores.primario, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colores.blanco} />
      </View>
    );
  }

  const abrirGestion = () => setGestion(true);

  let contenido;
  if (!bienvenidaVista) {
    contenido = (
      <InicioScreen
        onComenzar={() => store.marcarBienvenidaVista()}
        onCuidador={() => { store.marcarBienvenidaVista(); setGestion(true); }}
      />
    );
  } else if (gestion) {
    contenido = <MedicamentosScreen onVolver={() => setGestion(false)} />;
  } else {
    contenido = (
      <View style={{ flex: 1, backgroundColor: colores.fondo }}>
        <View style={{ flex: 1 }}>
          {pestana === 'hoy' && <HoyScreen onAbrirMedicamentos={abrirGestion} />}
          {pestana === 'pastillero' && <PastilleroScreen onAbrirMedicamentos={abrirGestion} />}
          {pestana === 'preguntar' && <PreguntarScreen />}
          
        </View>
        <BarraPestanas activa={pestana} onCambiar={setPestana} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style={bienvenidaVista ? 'dark' : 'light'} />
      {contenido}
      {bienvenidaVista && <AlarmaToma />}
    </SafeAreaProvider>
  );
}
