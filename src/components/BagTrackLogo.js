import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Rect,
  Path,
  Line,
  G,
} from 'react-native-svg';
import { COLORS } from '../theme/colors';

export default function BagTrackLogo({
  size = 'md',
  showText = true,
  subtitle,
}) {
  const isLarge = size === 'lg';
  const iconDim = isLarge ? 86 : 42;

  return (
    <View style={[styles.wrapper, isLarge && styles.wrapperVertical]}>
      <Svg width={iconDim} height={iconDim} viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id="bagGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={COLORS.skyViolet} />
            <Stop offset="45%" stopColor={COLORS.electricIndigo} />
            <Stop offset="100%" stopColor={COLORS.midnightNavy} />
          </LinearGradient>

          <LinearGradient id="bagBodyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={COLORS.white} />
            <Stop offset="72%" stopColor={COLORS.white} />
            <Stop offset="100%" stopColor={COLORS.skyViolet} />
          </LinearGradient>
        </Defs>

        {/* Fond carré arrondi dégradé */}
        <Rect
          x="2"
          y="2"
          width="96"
          height="96"
          rx="24"
          fill="url(#bagGrad)"
          stroke={COLORS.skyViolet}
          strokeWidth="1.5"
          strokeOpacity="0.45"
        />

        {/* 3 lignes de vitesse à gauche */}
        <Line
          x1="18"
          y1="38"
          x2="28"
          y2="38"
          stroke={COLORS.white}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <Line
          x1="12"
          y1="46"
          x2="28"
          y2="46"
          stroke={COLORS.white}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <Line
          x1="12"
          y1="54"
          x2="26"
          y2="54"
          stroke={COLORS.white}
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* Poignée supérieure de la valise */}
        <Path
          d="M44 21 V14 C44 11.8 45.8 10 48 10 H60 C62.2 10 64 11.8 64 14 V21"
          fill="none"
          stroke={COLORS.white}
          strokeWidth="4.2"
          strokeLinecap="round"
        />

        {/* Corps principal de la valise */}
        <Rect
          x="33"
          y="21"
          width="42"
          height="56"
          rx="10"
          fill="url(#bagBodyGrad)"
        />

        {/* Rainure verticale gauche de la valise */}
        <Path
          d="M42 21.5 C38 24 37.5 28 37.5 32 V66 C37.5 70 38 74 42 76.5"
          fill="none"
          stroke={COLORS.electricIndigo}
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        {/* Avion incliné au centre de la valise */}
        <G transform="translate(57, 46) rotate(-35) scale(0.82)">
          <Path
            d="M16 0 L4 -3 L-6 -14 L-10 -14 L-4 -3 L-13 -2 L-17 -6 L-20 -6 L-17 0 L-20 6 L-17 6 L-13 2 L-4 3 L-10 14 L-6 14 L4 3 L16 0 Z"
            fill={COLORS.electricIndigo}
          />
        </G>

        {/* Anneau orbital (Madar) passant devant le bas de la valise */}
        <Path
          d="M31 55 C20 63 22 74 37 76 C55 78 82 65 86 49 C88 41 83 36 77 35 C81 38 82 43 79 49 C73 61 49 71 35 69 C26 68 25 61 31 55 Z"
          fill={COLORS.white}
        />

        {/* Point signal GPS Mint sur l'orbite */}
        <Path
          d="M78 35 A3.5 3.5 0 1 1 77.9 35"
          stroke={COLORS.mintSignal}
          strokeWidth="5"
          strokeLinecap="round"
        />
      </Svg>

      {showText && (
        <View style={isLarge && { alignItems: 'center', marginTop: 8 }}>
          <Text style={[styles.brandText, isLarge && { fontSize: 28 }]}>
            Bag<Text style={styles.brandAccent}>Track</Text>
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, isLarge && { fontSize: 13 }]}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  wrapperVertical: {
    flexDirection: 'column',
    justifyContent: 'center',
  },
  brandText: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.white,
    letterSpacing: 0.3,
  },
  brandAccent: {
    color: COLORS.skyViolet,
  },
  subtitle: {
    fontSize: 11,
    color: COLORS.mintSignal,
    fontWeight: '600',
    marginTop: 1,
  },
});
