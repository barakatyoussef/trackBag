import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import BagTrackLogo from './BagTrackLogo';
import { COLORS } from '../theme/colors';

export default function ScreenLayout({
  subtitle,
  badgeText,
  badgeActive = false,
  showLiveDot = false,
  scrollable = true,
  keyboardAware = false,
  scrollViewRef,
  children,
}) {
  const body = scrollable ? (
    <ScrollView
      ref={scrollViewRef}
      style={styles.body}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.body, styles.scrollContent]}>{children}</View>
  );

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.midnightNavy} />

      {/* Header unifié BagTrack */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <BagTrackLogo size="md" subtitle={subtitle} />

          {badgeText ? (
            <View style={[styles.pill, badgeActive && styles.pillActive]}>
              {showLiveDot && <View style={styles.liveDot} />}
              {badgeActive && !showLiveDot && (
                <Ionicons
                  name="checkmark-circle"
                  size={13}
                  color={COLORS.midnightNavy}
                />
              )}
              <Text
                style={[styles.pillText, badgeActive && styles.pillTextActive]}
              >
                {badgeText}
              </Text>
            </View>
          ) : null}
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
    paddingBottom: 90,
  },
});
