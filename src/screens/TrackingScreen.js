import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import ScreenLayout from '../components/ScreenLayout';
import { commonStyles } from '../theme/commonStyles';
import { supabase } from '../config/supabase';
import { COLORS } from '../theme/colors';

const TIMELINE_STEPS = [
  {
    key: 'registered',
    title: 'Réclamation enregistrée',
    description: 'Dossier PIR ouvert et transmis aux équipes escale.',
    icon: 'document-text',
  },
  {
    key: 'located',
    title: 'Bagage localisé',
    description: 'Votre valise a été identifiée en zone bagages.',
    icon: 'search',
  },
  {
    key: 'loaded',
    title: 'Enregistré sur le vol',
    description: 'Bagage embarqué sur le prochain vol disponible.',
    icon: 'airplane',
  },
  {
    key: 'delivering',
    title: 'En cours de livraison',
    description: 'Acheminement en cours vers votre adresse de destination.',
    icon: 'car',
  },
];

const STATUS_LABELS = {
  registered: 'Enregistrée',
  located: 'Localisé',
  loaded: 'Sur le vol',
  delivering: 'En livraison',
  delivered: 'Livré',
};

export default function TrackingScreen({ navigation, route }) {
  const [claims, setClaims] = useState([]);
  const [selectedClaim, setSelectedClaim] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);

  const fetchClaims = async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData?.user?.id;

      let query = supabase
        .from('reclamations')
        .select('*')
        .order('declared_at', { ascending: false });

      if (userId) query = query.eq('passenger_id', userId);

      const { data, error } = await query;
      if (error) throw error;

      const list = data || [];
      setClaims(list);

      const targetId = route?.params?.reclamationId;
      if (targetId) {
        setSelectedClaim(list.find((c) => c.id === targetId) || list[0] || null);
      } else if (list.length > 0) {
        setSelectedClaim((prev) =>
          prev ? list.find((c) => c.id === prev.id) || list[0] : list[0]
        );
      }
    } catch (err) {
      Alert.alert('Erreur suivi', err.message || 'Impossible de charger vos dossiers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClaims();
  }, [route?.params?.reclamationId]);

  useEffect(() => {
    if (!selectedClaim?.id) return;

    const channel = supabase
      .channel(`reclamation-live-${selectedClaim.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'reclamations',
          filter: `id=eq.${selectedClaim.id}`,
        },
        (payload) => {
          const updated = payload.new;
          setSelectedClaim((prev) => ({ ...prev, ...updated }));
          setClaims((prevList) =>
            prevList.map((item) =>
              item.id === updated.id ? { ...item, ...updated } : item
            )
          );
          if (updated.status !== 'delivered') {
            Alert.alert(
              'Mise à jour Temps Réel',
              `Nouveau statut : ${STATUS_LABELS[updated.status] || updated.status}`
            );
          }
        }
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [selectedClaim?.id]);

  const handleConfirmDelivery = async () => {
    if (!selectedClaim?.id) return;
    setConfirming(true);
    try {
      const updates = {
        status: 'delivered',
        location_label: 'Bagage remis au passager · Dossier clôturé',
      };

      const { data, error } = await supabase
        .from('reclamations')
        .update(updates)
        .eq('id', selectedClaim.id)
        .select();

      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error('Mise à jour bloquée par les permissions Supabase (RLS).');
      }

      setSelectedClaim((prev) => ({ ...prev, ...data[0] }));
      setClaims((prevList) =>
        prevList.map((item) =>
          item.id === selectedClaim.id ? { ...item, ...data[0] } : item
        )
      );
      Alert.alert('Livraison confirmée', 'Votre dossier PIR est désormais clôturé.');
    } catch (err) {
      Alert.alert('Erreur', err.message || 'Confirmation impossible.');
    } finally {
      setConfirming(false);
    }
  };

  const isDelivered = selectedClaim?.status === 'delivered';
  const currentStepIndex = isDelivered
    ? TIMELINE_STEPS.length - 1
    : Math.max(
        0,
        TIMELINE_STEPS.findIndex((s) => s.key === (selectedClaim?.status || 'registered'))
      );

  const latitude = Number(selectedClaim?.current_lat) || 33.3675;
  const longitude = Number(selectedClaim?.current_lng) || -7.5898;
  const locationLabel =
    selectedClaim?.location_label || 'Aéroport Mohammed V (CMN) - Zone Tri';

  return (
    <ScreenLayout
      subtitle="Suivi Temps Réel & GPS"
      badgeText={isDelivered ? 'CLÔTURÉ' : 'LIVE GPS'}
      showLiveDot={!isDelivered}
      badgeActive={isDelivered}
      onBack={navigation?.canGoBack?.() ? () => navigation.goBack() : undefined}
    >
      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.electricIndigo} />
          <Text style={styles.mutedText}>Chargement du suivi...</Text>
        </View>
      ) : !selectedClaim ? (
        <View style={styles.centerBox}>
          <Ionicons name="briefcase-outline" size={44} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>Aucun dossier PIR actif</Text>
          <Text style={styles.mutedText}>
            Créez une réclamation pour suivre votre bagage en direct.
          </Text>
        </View>
      ) : (
        <>
          {claims.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 12 }}
              contentContainerStyle={{ gap: 8 }}
            >
              {claims.map((item) => {
                const active = item.id === selectedClaim.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.pirChip, active && styles.pirChipActive]}
                    onPress={() => setSelectedClaim(item)}
                  >
                    <Text style={[styles.pirChipText, active && { color: COLORS.white }]}>
                      {item.code_pir}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {/* CARTE RÉSUMÉ PIR */}
          <View style={styles.summaryCard}>
            <View style={styles.rowBetween}>
              <View>
                <Text style={styles.pirLabel}>DOSSIER PIR</Text>
                <Text style={styles.pirCode}>{selectedClaim.code_pir}</Text>
              </View>
              <View style={styles.statusBadge}>
                <Text style={styles.statusBadgeText}>
                  {STATUS_LABELS[selectedClaim.status] || selectedClaim.status}
                </Text>
              </View>
            </View>

            <View style={styles.metaRow}>
              <View style={styles.metaItem}>
                <Ionicons name="airplane-outline" size={14} color={COLORS.skyViolet} />
                <Text style={styles.metaText}>Vol {selectedClaim.flight_number}</Text>
              </View>
              <View style={styles.metaItem}>
                <Ionicons name="ticket-outline" size={14} color={COLORS.skyViolet} />
                <Text style={styles.metaText}>PNR {selectedClaim.pnr}</Text>
              </View>
            </View>

            <View style={[styles.metaItem, { marginTop: 8 }]}>
              <Ionicons name="home-outline" size={14} color={COLORS.mintSignal} />
              <Text style={styles.addressText} numberOfLines={1}>
                Livraison : {selectedClaim.delivery_address || 'Adresse associée au PNR'}
              </Text>
            </View>
          </View>

          {/* CARTE GPS */}
          <View style={commonStyles.card}>
            <View style={commonStyles.cardHeader}>
              <Ionicons name="location" size={18} color={COLORS.electricIndigo} />
              <Text style={commonStyles.cardTitle}>Géolocalisation du Bagage</Text>
            </View>

            <View style={styles.mapWrapper}>
              <MapView
                style={{ flex: 1 }}
                region={{
                  latitude,
                  longitude,
                  latitudeDelta: 0.04,
                  longitudeDelta: 0.04,
                }}
              >
                <Marker
                  coordinate={{ latitude, longitude }}
                  title={selectedClaim.code_pir}
                  description={locationLabel}
                  pinColor={COLORS.electricIndigo}
                />
              </MapView>
            </View>

            <View style={styles.locationFooter}>
              <Ionicons name="radio-button-on" size={14} color={COLORS.mintSignal} />
              <Text style={styles.locationText}>{locationLabel}</Text>
            </View>
          </View>

          {/* TIMELINE 4 ÉTAPES */}
          <View style={commonStyles.card}>
            <View style={commonStyles.cardHeader}>
              <Ionicons name="git-commit-outline" size={18} color={COLORS.electricIndigo} />
              <Text style={commonStyles.cardTitle}>Progression d'Acheminement</Text>
            </View>

            {TIMELINE_STEPS.map((step, index) => {
              const isCompleted = index <= currentStepIndex;
              const isCurrent = index === currentStepIndex && !isDelivered;
              const isLast = index === TIMELINE_STEPS.length - 1;

              return (
                <View key={step.key} style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ alignItems: 'center', width: 28 }}>
                    <View
                      style={[
                        styles.stepCircle,
                        isCompleted && styles.stepCircleDone,
                        isCurrent && styles.stepCircleCurrent,
                      ]}
                    >
                      <Ionicons
                        name={isCompleted ? 'checkmark' : step.icon}
                        size={14}
                        color={isCompleted ? COLORS.midnightNavy : COLORS.textMuted}
                      />
                    </View>
                    {!isLast && (
                      <View
                        style={[
                          styles.line,
                          (index < currentStepIndex || isDelivered) && styles.lineDone,
                        ]}
                      />
                    )}
                  </View>

                  <View style={{ flex: 1, paddingBottom: isLast ? 4 : 16 }}>
                    <View style={styles.rowBetween}>
                      <Text
                        style={[
                          styles.stepTitle,
                          isCompleted && { color: COLORS.midnightNavy },
                        ]}
                      >
                        {step.title}
                      </Text>
                      {isCurrent && (
                        <View style={styles.tag}>
                          <Text style={styles.tagText}>ACTUEL</Text>
                        </View>
                      )}
                      {isLast && isDelivered && (
                        <View style={[styles.tag, { backgroundColor: COLORS.mintSignal }]}>
                          <Text style={[styles.tagText, { color: COLORS.midnightNavy }]}>
                            LIVRÉ
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.stepDesc}>{step.description}</Text>
                  </View>
                </View>
              );
            })}

            {selectedClaim.status === 'delivering' && (
              <TouchableOpacity
                style={[styles.confirmBtn, confirming && commonStyles.disabledBtn]}
                onPress={handleConfirmDelivery}
                disabled={confirming}
              >
                {confirming ? (
                  <ActivityIndicator color={COLORS.midnightNavy} />
                ) : (
                  <>
                    <Ionicons
                      name="checkmark-done-circle"
                      size={20}
                      color={COLORS.midnightNavy}
                    />
                    <Text style={styles.confirmBtnText}>
                      Confirmer la réception de mon bagage
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            {isDelivered && (
              <View style={styles.closedBanner}>
                <Ionicons name="shield-checkmark" size={18} color={COLORS.midnightNavy} />
                <Text style={styles.closedText}>
                  Bagage remis au passager · Dossier PIR clôturé
                </Text>
              </View>
            )}
          </View>
        </>
      )}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  centerBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: COLORS.midnightNavy, marginTop: 10 },
  mutedText: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', marginTop: 6 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pirChip: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pirChipActive: {
    backgroundColor: COLORS.electricIndigo,
    borderColor: COLORS.electricIndigo,
  },
  pirChipText: { fontSize: 12, fontWeight: '700', color: COLORS.midnightNavy },
  summaryCard: {
    backgroundColor: COLORS.midnightNavy,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  pirLabel: { color: COLORS.skyViolet, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  pirCode: { color: COLORS.white, fontSize: 20, fontWeight: '800', marginTop: 2 },
  statusBadge: {
    backgroundColor: COLORS.mintSignal,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeText: { color: COLORS.midnightNavy, fontSize: 11, fontWeight: '800' },
  metaRow: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1E2C5E',
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { color: COLORS.cloudWhite, fontSize: 12, fontWeight: '600' },
  addressText: { color: COLORS.mintSignal, fontSize: 12, fontWeight: '600', flex: 1 },
  mapWrapper: {
    height: 185,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  locationFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    backgroundColor: COLORS.cloudWhite,
    padding: 9,
    borderRadius: 10,
  },
  locationText: { fontSize: 12, fontWeight: '700', color: COLORS.midnightNavy, flex: 1 },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.cloudWhite,
    borderWidth: 2,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepCircleDone: { backgroundColor: COLORS.mintSignal, borderColor: COLORS.mintSignal },
  stepCircleCurrent: { borderColor: COLORS.electricIndigo, borderWidth: 2.5 },
  line: { width: 2, flex: 1, backgroundColor: COLORS.border, marginVertical: 3 },
  lineDone: { backgroundColor: COLORS.mintSignal },
  stepTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textMuted },
  stepDesc: { fontSize: 12, color: COLORS.textMuted, marginTop: 3, lineHeight: 17 },
  tag: {
    backgroundColor: COLORS.electricIndigo,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tagText: { color: COLORS.white, fontSize: 9, fontWeight: '800' },
  confirmBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.mintSignal,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 12,
  },
  confirmBtnText: { color: COLORS.midnightNavy, fontWeight: '800', fontSize: 14 },
  closedBanner: {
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
  closedText: { color: COLORS.midnightNavy, fontWeight: '700', fontSize: 12 },
});
