import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
  Alert,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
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

export default function TrackingScreen({ route }) {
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

      if (userId) {
        query = query.eq('passenger_id', userId);
      }

      const { data, error } = await query;
      if (error) throw error;

      const list = data || [];
      setClaims(list);

      const targetId = route?.params?.reclamationId;
      if (targetId) {
        const found = list.find((c) => c.id === targetId);
        setSelectedClaim(found || list[0] || null);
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
  }, []);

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

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedClaim?.id]);

  const handleConfirmDelivery = async () => {
    if (!selectedClaim?.id) return;
    setConfirming(true);
    try {
      const updates = {
        status: 'delivered',
        location_label: 'Bagage remis au passager · Dossier clôturé',
      };

      const { error } = await supabase
        .from('reclamations')
        .update(updates)
        .eq('id', selectedClaim.id);

      if (error) throw error;

      setSelectedClaim((prev) => ({ ...prev, ...updates }));
      setClaims((prevList) =>
        prevList.map((item) =>
          item.id === selectedClaim.id ? { ...item, ...updates } : item
        )
      );

      Alert.alert(
        'Livraison confirmée',
        'Merci ! La réception de votre bagage est enregistrée et le dossier PIR est clôturé.'
      );
    } catch (err) {
      Alert.alert(
        'Erreur',
        err.message || 'Impossible de confirmer la réception pour le moment.'
      );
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
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.midnightNavy} />

      {/* HEADER COMPACT */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View style={styles.logoContainer}>
            <View style={styles.logoIconBox}>
              <Ionicons name="navigate" size={16} color={COLORS.white} />
              <View style={styles.logoDot} />
            </View>
            <View>
              <Text style={styles.logoText}>
                Bag<Text style={styles.logoAccent}>Track</Text>
              </Text>
              <Text style={styles.headerSubtitle}>Suivi Temps Réel & GPS</Text>
            </View>
          </View>

          <View style={styles.livePill}>
            <View style={styles.livePulse} />
            <Text style={styles.livePillText}>
              {isDelivered ? 'CLÔTURÉ' : 'LIVE GPS'}
            </Text>
          </View>
        </View>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.electricIndigo} />
          <Text style={styles.loadingText}>Chargement du suivi en direct...</Text>
        </View>
      ) : !selectedClaim ? (
        <View style={styles.centerBox}>
          <Ionicons name="briefcase-outline" size={44} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>Aucun dossier PIR actif</Text>
          <Text style={styles.emptySub}>
            Créez une réclamation pour suivre votre bagage en temps réel.
          </Text>
        </View>
      ) : (
        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* SÉLECTEUR DE DOSSIERS PIR */}
          {claims.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.pirSelectorRow}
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
                    <Text
                      style={[
                        styles.pirChipText,
                        active && styles.pirChipTextActive,
                      ]}
                    >
                      {item.code_pir}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {/* CARTE RÉSUMÉ DU DOSSIER PIR */}
          <View style={styles.summaryCard}>
            <View style={styles.summaryTop}>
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

            <View style={styles.addressRow}>
              <Ionicons name="home-outline" size={14} color={COLORS.mintSignal} />
              <Text style={styles.addressText} numberOfLines={1}>
                Livraison : {selectedClaim.delivery_address || 'Adresse associée au PNR'}
              </Text>
            </View>
          </View>

          {/* BLOC 1 : CARTE GPS TEMPS RÉEL */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="location" size={18} color={COLORS.electricIndigo} />
              <Text style={styles.cardTitle}>Géolocalisation du Bagage</Text>
            </View>

            <View style={styles.mapWrapper}>
              <MapView
                style={styles.map}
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

          {/* BLOC 2 : TIMELINE INTERACTIVE EN 4 ÉTAPES */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="git-commit-outline" size={18} color={COLORS.electricIndigo} />
              <Text style={styles.cardTitle}>Progression d'Acheminement</Text>
            </View>

            {TIMELINE_STEPS.map((step, index) => {
              const isCompleted = index <= currentStepIndex;
              const isCurrent = index === currentStepIndex && !isDelivered;
              const isLast = index === TIMELINE_STEPS.length - 1;

              return (
                <View key={step.key} style={styles.timelineRow}>
                  <View style={styles.timelineLeft}>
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
                          styles.verticalLine,
                          (index < currentStepIndex || isDelivered) &&
                            styles.verticalLineDone,
                        ]}
                      />
                    )}
                  </View>

                  <View style={[styles.stepContent, isLast && { paddingBottom: 4 }]}>
                    <View style={styles.stepTitleRow}>
                      <Text
                        style={[
                          styles.stepTitle,
                          isCompleted && styles.stepTitleDone,
                        ]}
                      >
                        {step.title}
                      </Text>
                      {isCurrent && (
                        <View style={styles.currentTag}>
                          <Text style={styles.currentTagText}>ACTUEL</Text>
                        </View>
                      )}
                      {isLast && isDelivered && (
                        <View style={styles.deliveredTag}>
                          <Text style={styles.deliveredTagText}>LIVRÉ</Text>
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
                style={[styles.confirmBtn, confirming && { opacity: 0.6 }]}
                onPress={handleConfirmDelivery}
                disabled={confirming}
                activeOpacity={0.85}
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
                <Text style={styles.closedBannerText}>
                  Bagage remis au passager · Dossier PIR clôturé
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.cloudWhite },
  header: {
    backgroundColor: COLORS.midnightNavy,
    paddingTop: 38,
    paddingBottom: 14,
    paddingHorizontal: 18,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logoContainer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.electricIndigo,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  logoDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.mintSignal,
    position: 'absolute',
    top: 5,
    right: 5,
  },
  logoText: { fontSize: 19, fontWeight: '800', color: COLORS.white },
  logoAccent: { color: COLORS.mintSignal },
  headerSubtitle: { fontSize: 11, color: COLORS.skyViolet, fontWeight: '600' },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#192657',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.mintSignal,
  },
  livePulse: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.mintSignal,
  },
  livePillText: {
    color: COLORS.mintSignal,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: { marginTop: 10, color: COLORS.textMuted, fontWeight: '600' },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.midnightNavy,
    marginTop: 12,
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 6,
  },
  container: { flex: 1 },
  content: { padding: 14, paddingBottom: 40 },
  pirSelectorRow: { marginBottom: 12 },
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
  pirChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.midnightNavy,
  },
  pirChipTextActive: { color: COLORS.white },
  summaryCard: {
    backgroundColor: COLORS.midnightNavy,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pirLabel: {
    color: COLORS.skyViolet,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  pirCode: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: '800',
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
  metaRow: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1E2C5E',
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { color: COLORS.cloudWhite, fontSize: 12, fontWeight: '600' },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  addressText: {
    color: COLORS.mintSignal,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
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
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.midnightNavy,
  },
  mapWrapper: {
    height: 190,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  map: { flex: 1 },
  locationFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    backgroundColor: COLORS.cloudWhite,
    padding: 9,
    borderRadius: 10,
  },
  locationText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.midnightNavy,
    flex: 1,
  },
  timelineRow: { flexDirection: 'row', gap: 12 },
  timelineLeft: { alignItems: 'center', width: 28 },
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
  stepCircleDone: {
    backgroundColor: COLORS.mintSignal,
    borderColor: COLORS.mintSignal,
  },
  stepCircleCurrent: {
    borderColor: COLORS.electricIndigo,
    borderWidth: 2.5,
  },
  verticalLine: {
    width: 2,
    flex: 1,
    backgroundColor: COLORS.border,
    marginVertical: 3,
  },
  verticalLineDone: { backgroundColor: COLORS.mintSignal },
  stepContent: { flex: 1, paddingBottom: 18 },
  stepTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  stepTitleDone: { color: COLORS.midnightNavy },
  currentTag: {
    backgroundColor: COLORS.electricIndigo,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  currentTagText: { color: COLORS.white, fontSize: 9, fontWeight: '800' },
  deliveredTag: {
    backgroundColor: COLORS.mintSignal,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  deliveredTagText: { color: COLORS.midnightNavy, fontSize: 9, fontWeight: '800' },
  stepDesc: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 3,
    lineHeight: 17,
  },
  confirmBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.mintSignal,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 14,
    shadowColor: COLORS.midnightNavy,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  confirmBtnText: {
    color: COLORS.midnightNavy,
    fontWeight: '800',
    fontSize: 14,
  },
  closedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.cloudWhite,
    borderWidth: 1,
    borderColor: COLORS.mintSignal,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    marginTop: 14,
  },
  closedBannerText: {
    color: COLORS.midnightNavy,
    fontWeight: '700',
    fontSize: 12,
  },
});
