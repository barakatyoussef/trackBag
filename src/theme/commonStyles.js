import { StyleSheet } from 'react-native';
import { COLORS } from './colors';

export const commonStyles = StyleSheet.create({
  // --- LAYOUT & ALIGNEMENT ---
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  helperText: {
    fontSize: 11,
    color: COLORS.textMuted,
    lineHeight: 16,
  },

  // --- CARTES & EN-TÊTES DE SECTION ---
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  stepBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
  },
  stepBadgeText: {
    color: COLORS.electricIndigo,
    fontSize: 11,
    fontWeight: '800',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.midnightNavy,
  },

  // --- CARTE HERO PIR & STATUTS ---
  heroCard: {
    backgroundColor: COLORS.midnightNavy,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  pirLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.skyViolet,
    letterSpacing: 1,
  },
  pirCode: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.white,
    marginTop: 2,
  },
  statusBadge: {
    backgroundColor: COLORS.mintSignal,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeText: {
    color: COLORS.midnightNavy,
    fontSize: 11,
    fontWeight: '800',
  },

  // --- FORMULAIRES & INPUTS ---
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.midnightNavy,
    marginBottom: 5,
    marginTop: 8,
  },
  input: {
    backgroundColor: COLORS.cloudWhite,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.midnightNavy,
  },

  // --- BOUTONS & BANNIÈRES ---
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.electricIndigo,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 13,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.white,
    borderWidth: 1.2,
    borderColor: COLORS.skyViolet,
    paddingVertical: 11,
    borderRadius: 12,
  },
  secondaryBtnText: {
    color: COLORS.midnightNavy,
    fontSize: 13,
    fontWeight: '700',
  },
  disabledBtn: {
    opacity: 0.65,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.cloudWhite,
    borderWidth: 1,
    borderColor: COLORS.mintSignal,
    padding: 12,
    borderRadius: 12,
    marginTop: 12,
  },
  successBannerText: {
    color: COLORS.midnightNavy,
    fontWeight: '700',
    fontSize: 12,
  },
});
