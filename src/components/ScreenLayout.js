import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import BagTrackLogo from './BagTrackLogo';
import { COLORS } from '../theme/colors';

export default function ScreenLayout({
  subtitle,
  badgeText,
  badgeActive = false,
  showLiveDot = false,
  onBack,
  onBadgePress,
  scrollable = true,
  keyboardAware = false,
  scrollViewRef,
  children,
}) {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom + 28, 95);

  const body = scrollable ? (
    <ScrollView
      ref={scrollViewRef}
      style={styles.body}
      contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPad }]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.body, styles.scrollContent, { paddingBottom: bottomPad }]}>
      {children}
    </View>
  );

  const badgeContent = badgeText ? (
    <View style={[styles.pill, badgeActive && styles.pillActive]}>
      {showLiveDot && <View style={styles.liveDot} />}
      {badgeActive && !showLiveDot && (
        <Ionicons
          name="checkmark-circle"
          size={13}
          color={COLORS.midnightNavy}
        />
      )}
      <Text style={[styles.pillText, badgeActive && styles.pillTextActive]}>
        {badgeText}
      </Text>
    </View>
  ) : null;

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.midnightNavy} />

      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={styles.leftGroup}>
            {onBack && (
              <TouchableOpacity
                style={styles.backBtn}
                onPress={onBack}
                activeOpacity={0.75}
              >
                <Ionicons name="chevron-back" size={20} color={COLORS.white} />
              </TouchableOpacity>
            )}
            <BagTrackLogo size="md" subtitle={subtitle} />
          </View>

          {onBadgePress ? (
            <TouchableOpacity onPress={onBadgePress} activeOpacity={0.8}>
              {badgeContent}
            </TouchableOpacity>
          ) : (
            badgeContent
          )}
        </View>
      </View>

      {keyboardAware ? (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
          {body}
        </KeyboardAvoidingView>
      ) : (
        body
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.cloudWhite,
  },
  header: {
    backgroundColor: COLORS.midnightNavy,
    paddingTop: 40,
    paddingBottom: 15,
    paddingHorizontal: 18,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#192657',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2A3B7A',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#192657',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.skyViolet,
  },
  pillActive: {
    backgroundColor: COLORS.mintSignal,
    borderColor: COLORS.mintSignal,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: COLORS.mintSignal,
  },
  pillText: {
    color: COLORS.skyViolet,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  pillTextActive: {
    color: COLORS.midnightNavy,
  },
  body: {
    flex: 1,
  },
  scrollContent: {
    padding: 14,
  },
});
