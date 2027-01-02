import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme/colors';

const FRAME_SIZE = 250;

export default function QrScannerFrame({
  onClose,
  torchOn = false,
  onToggleTorch,
  hint = 'Placez le QR code ou code-barres bagage dans le cadre',
}) {
  const insets = useSafeAreaInsets();
  const scanAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanAnim, {
          toValue: FRAME_SIZE - 16,
          duration: 1800,
          useNativeDriver: true,
        }),
        Animated.timing(scanAnim, {
          toValue: 0,
          duration: 1800,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [scanAnim]);

  return (
    <View style={StyleSheet.absoluteFillObject} pointerEvents="box-none">
      {/* Zone sombre haute + barre d'actions */}
      <View style={[styles.maskTop, { paddingTop: Math.max(insets.top + 10, 40) }]}>
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={onClose}
            activeOpacity={0.8}
          >
            <Ionicons name="close" size={22} color={COLORS.white} />
            <Text style={styles.iconBtnText}>Fermer</Text>
          </TouchableOpacity>

          {onToggleTorch && (
            <TouchableOpacity
              style={[styles.iconBtn, torchOn && styles.iconBtnActive]}
              onPress={onToggleTorch}
              activeOpacity={0.8}
            >
              <Ionicons
                name={torchOn ? 'flash' : 'flash-outline'}
                size={20}
                color={torchOn ? COLORS.midnightNavy : COLORS.white}
              />
              <Text
                style={[
                  styles.iconBtnText,
                  torchOn && { color: COLORS.midnightNavy },
                ]}
              >
                Flash
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.title}>Scan Étiquette Bagage</Text>
      </View>

      {/* Rangée centrale : masque gauche + cadre transparent + masque droit */}
      <View style={styles.middleRow}>
        <View style={styles.maskSide} />

        <View style={styles.cutout}>
          {/* 4 coins lumineux façon scanner natif */}
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />

          {/* Ligne de scan animée */}
          <Animated.View
            style={[
              styles.scanLine,
              { transform: [{ translateY: scanAnim }] },
            ]}
          />
        </View>

        <View style={styles.maskSide} />
      </View>

      {/* Zone sombre basse + instruction */}
      <View style={[styles.maskBottom, { paddingBottom: Math.max(insets.bottom + 20, 40) }]}>
        <View style={styles.hintPill}>
          <Ionicons name="qr-code-outline" size={16} color={COLORS.mintSignal} />
          <Text style={styles.hintText}>{hint}</Text>
        </View>
      </View>
    </View>
  );
}

const MASK_COLOR = 'rgba(10, 15, 36, 0.72)';

const styles = StyleSheet.create({
  maskTop: {
    flex: 1,
    backgroundColor: MASK_COLOR,
    paddingHorizontal: 18,
    justifyContent: 'space-between',
    paddingBottom: 22,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  iconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  iconBtnActive: {
    backgroundColor: COLORS.mintSignal,
  },
  iconBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  title: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  middleRow: {
    flexDirection: 'row',
    height: FRAME_SIZE,
  },
  maskSide: {
    flex: 1,
    backgroundColor: MASK_COLOR,
  },
  cutout: {
    width: FRAME_SIZE,
    height: FRAME_SIZE,
    position: 'relative',
    overflow: 'hidden',
  },
  corner: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderColor: COLORS.mintSignal,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 14,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 14,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 14,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 14,
  },
  scanLine: {
    position: 'absolute',
    top: 8,
    left: 14,
    right: 14,
    height: 2.5,
    backgroundColor: COLORS.mintSignal,
    borderRadius: 2,
    shadowColor: COLORS.mintSignal,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
    elevation: 4,
  },
  maskBottom: {
    flex: 1,
    backgroundColor: MASK_COLOR,
    alignItems: 'center',
    paddingTop: 26,
    paddingHorizontal: 20,
  },
  hintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
  },
  hintText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'center',
  },
});
