// Logo DOSIA: corazón partido en dos mitades (turquesa y ámbar), como una cápsula.
import Svg, { Path } from 'react-native-svg';

import { colores } from '../theme';

export function Logo({ tamano = 52 }: { tamano?: number }) {
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 100 100" accessibilityLabel="Logo de Dosia">
      <Path d="M47 27 C39 13 25 9 15 15 C3 23 3 42 11 54 C19 66 33 78 47 89 Z" fill={colores.primario} />
      <Path d="M53 27 C61 13 75 9 85 15 C97 23 97 42 89 54 C81 66 67 78 53 89 Z" fill={colores.acento} />
    </Svg>
  );
}
