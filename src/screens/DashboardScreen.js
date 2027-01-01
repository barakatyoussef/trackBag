import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import ScreenLayout from '../components/ScreenLayout';
import { commonStyles } from '../theme/commonStyles';
import { supabase } from '../config/supabase';
import { COLORS } from '../theme/colors';

const STATUS_CONFIG = {
  registered: { label: 'Enregistrée', bg: '#EEF2FF', color: COLORS.electricIndigo },
  located: { label: 'Localisé', bg: '#E0F2FE', color: '#0369A1' },
  loaded: { label: 'Sur le vol', bg: '#FEF3C7', color: '#B45309' },
  delivering: { label: 'En livraison', bg: '#DCFCE7', color: '#15803D' },
  delivered: { label: 'Livré', bg: COLORS.mintSignal, color: COLORS.midnightNavy },
};

export default function DashboardScreen({ navigation }) {
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadClaims = async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData?.user?.id;

      let query = supabase
        .from('reclamations')
        .select('*')
        .order('declared_at', { ascending: false });

      if (userId) {
        query = query.eq('passenger_id', userId);
      }

      const { data, error } = await query;
      if (error) throw error;
      setClaims(data || []);
    } catch (err) {
      Alert.alert('Erreur', err.message || 'Impossible de charger vos dossiers PIR.');
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadClaims();
    }, [])
  );

  const activeCount = claims.filter((c) => c.status !== 'delivered').length;
  const deliveredCount = claims.filter((c) => c.status === 'delivered').length;

  return (
    <ScreenLayout
      subtitle="Espace Voyageur · Mes Litiges"
      badgeText="VOYAGEUR"
    >
      {/* COMPTEURS RAPIDES */}
      <View style={styles.statsRow}>
        <View style={[styles.statBox, { backgroundColor: COLORS.midnightNavy }]}>
          <Text style={styles.statNumber}>{activeCount}</Text>
          <Text style={styles.statLabelLight}>Dossiers actifs</Text>
        </View>
        <View style={[styles.statBox, styles.statBoxLight]}>
          <Text style={[styles.statNumber, { color: COLORS.midnightNavy }]}>
            {deliveredCount}
          </Text>
          <Text style={styles.statLabelDark}>Bagages livrés</Text>
        </View>
      </View>

      {/* ACTIONS RAPIDES */}
      <TouchableOpacity
        style={[commonStyles.primaryBtn, { marginBottom: 10 }]}
        onPress={() => navigation.navigate('NewClaim')}
        activeOpacity={0.85}
      >
        <Ionicons name="add-circle-outline" size={20} color={COLORS.white} />
        <Text style={commonStyles.primaryBtnText}>
          Déclarer un Bagage Perdu (PIR)
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.voucherCard}
        onPress={() => navigation.navigate('Compensation')}
        activeOpacity={0.8}
      >
        <View style={styles.voucherIcon}>
          <Ionicons name="qr-code" size={20} color={COLORS.electricIndigo} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.voucherTitle}>Smart Dédommagement (&gt; 24h)</Text>
          <Text style={styles.voucherSub}>
            Générer un Voucher QR Code ou soumettre un reçu d'urgence
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
      </TouchableOpacity>

      {/* LISTE DES RÉCLAMATIONS */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Mes Réclamations ({claims.length})</Text>
        <TouchableOpacity onPress={loadClaims}>
          <Ionicons name="refresh" size={18} color={COLORS.electricIndigo} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator
          size="large"
          color={COLORS.electricIndigo}
          style={{ marginTop: 30 }}
        />
      ) : claims.length === 0 ? (
        <View style={[commonStyles.card, { alignItems: 'center', paddingVertical: 30 }]}>
          <Ionicons name="briefcase-outline" size={40} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>Aucun dossier PIR enregistré</Text>
          <Text style={styles.emptySub}>
            Appuyez sur le bouton ci-dessus pour déclarer un bagage manquant.
          </Text>
        </View>
      ) : (
        claims.map((item) => {
          const st = STATUS_CONFIG[item.status] || STATUS_CONFIG.registered;
          return (
            <TouchableOpacity
              key={item.id}
              style={commonStyles.card}
              onPress={() =>
                navigation.navigate('Tracking', { reclamationId: item.id })
              }
              activeOpacity={0.85}
            >
              <View style={styles.cardTop}>
                <View>
                  <Text style={styles.pirLabel}>DOSSIER PIR</Text>
                  <Text style={styles.pirCode}>{item.code_pir}</Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
                  <Text style={[styles.statusText, { color: st.color }]}>
                    {st.label}
                  </Text>
                </View>
              </View>

              <View style={styles.metaRow}>
                <View style={styles.metaItem}>
                  <Ionicons
                    name="airplane-outline"
                    size={14}
                    color={COLORS.electricIndigo}
                  />
                  <Text style={styles.metaText}>Vol {item.flight_number}</Text>
                </View>
                <View style={styles.metaItem}>
                  <Ionicons
                    name="ticket-outline"
                    size={14}
                    color={COLORS.electricIndigo}
                  />
                  <Text style={styles.metaText}>PNR {item.pnr}</Text>
                </View>
              </View>

              <View style={styles.cardFooter}>
                <View style={[styles.metaItem, { flex: 1 }]}>
                  <Ionicons
                    name="location-outline"
                    size={14}
                    color={COLORS.textMuted}
                  />
                  <Text style={styles.locText} numberOfLines={1}>
                    {item.location_label || 'Aéroport Mohammed V (CMN)'}
                  </Text>
                </View>
                <Text style={styles.trackLink}>Suivre GPS →</Text>
              </View>
            </TouchableOpacity>
          );
        })
      )}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  statBox: {
    flex: 1,
    borderRadius: 16,
    padding: 15,
  },
  statBoxLight: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statNumber: { fontSize: 26, fontWeight: '800', color: COLORS.mintSignal },
  statLabelLight: {
    fontSize: 12,
    color: COLORS.cloudWhite,
    fontWeight: '600',
    marginTop: 2,
  },
  statLabelDark: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '600',
    marginTop: 2,
  },
  voucherCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 13,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  voucherIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  voucherTitle: { fontSize: 13, fontWeight: '700', color: COLORS.midnightNavy },
  voucherSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.midnightNavy },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.midnightNavy,
    marginTop: 10,
  },
  emptySub: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: 20,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pirLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textMuted,
    letterSpacing: 0.8,
  },
  pirCode: { fontSize: 17, fontWeight: '800', color: COLORS.midnightNavy },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  statusText: { fontSize: 11, fontWeight: '800' },
  metaRow: { flexDirection: 'row', gap: 16, marginTop: 10 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 12, fontWeight: '600', color: COLORS.midnightNavy },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  locText: { fontSize: 11, color: COLORS.textMuted, flex: 1 },
  trackLink: { fontSize: 12, fontWeight: '800', color: COLORS.electricIndigo },
});
