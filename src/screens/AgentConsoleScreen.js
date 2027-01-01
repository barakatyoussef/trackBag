import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import ScreenLayout from '../components/ScreenLayout';
import { commonStyles } from '../theme/commonStyles';
import { COLORS } from '../theme/colors';
import { supabase } from '../config/supabase';
import {
  matchFoundBagWithClaims,
  validateAiSuggestion,
} from '../services/visionService';

const NEXT_STATUS = {
  registered: {
    next: 'located',
    label: 'Marquer : Bagage localisé',
    lat: 33.3675,
    lng: -7.5898,
    location: 'Aéroport Mohammed V (CMN) - Zone Bagages',
  },
  located: {
    next: 'loaded',
    label: 'Marquer : Enregistré sur le vol',
    lat: 33.3692,
    lng: -7.5855,
    location: 'Aéroport Mohammed V (CMN) - Embarquement Vol',
  },
  loaded: {
    next: 'delivering',
    label: 'Marquer : En cours de livraison',
    lat: 33.5731,
    lng: -7.5898,
    location: 'Casablanca - En cours de livraison vers adresse',
  },
};

const STATUS_LABELS = {
  registered: 'Enregistrée',
  located: 'Localisé',
  loaded: 'Sur le vol',
  delivering: 'En livraison',
  delivered: 'Livré',
};

export default function AgentConsoleScreen({ navigation }) {
  const [photoUri, setPhotoUri] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const [validatingId, setValidatingId] = useState(null);

  const [claims, setClaims] = useState([]);
  const [loadingClaims, setLoadingClaims] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);

  const loadOpenClaims = async () => {
    try {
      const { data, error } = await supabase
        .from('reclamations')
        .select('*')
        .neq('status', 'delivered')
        .order('declared_at', { ascending: false });

      if (error) throw error;
      setClaims(data || []);
    } catch (err) {
      Alert.alert('Erreur', err.message || 'Impossible de charger les dossiers PIR.');
    } finally {
      setLoadingClaims(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadOpenClaims();
    }, [])
  );

  // TC-04 : Photo d'un bagage trouvé sans étiquette -> calcul score de similarité
  const handleScanFoundBag = async (useCamera = false) => {
    try {
      if (useCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Permission requise', 'Autorisez la caméra.');
          return;
        }
      }

      const picker = useCamera
        ? ImagePicker.launchCameraAsync
        : ImagePicker.launchImageLibraryAsync;

      const res = await picker({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.7,
        base64: true,
      });

      if (!res.canceled && res.assets?.[0]) {
        const asset = res.assets[0];
        setPhotoUri(asset.uri);
        setAnalyzing(true);
        setScanResult(null);

        const matchOutput = await matchFoundBagWithClaims(asset.base64);
        setScanResult(matchOutput);
        setAnalyzing(false);
      }
    } catch (err) {
      setAnalyzing(false);
      Alert.alert('Erreur IA', err.message || 'Analyse impossible.');
    }
  };

  // Validation de la suggestion IA par l'Agent d'Escale
  const handleValidateSuggestion = async (suggestion) => {
    setValidatingId(suggestion.reclamationId);
    try {
      await validateAiSuggestion({
        reclamationId: suggestion.reclamationId,
        foundAttributes: scanResult?.attributes,
      });

      Alert.alert(
        'Correspondance validée',
        `Dossier ${suggestion.codePir} passé à "Bagage localisé".`
      );
      setScanResult(null);
      setPhotoUri(null);
      loadOpenClaims();
    } catch (err) {
      Alert.alert('Erreur', err.message);
    } finally {
      setValidatingId(null);
    }
  };

  // TC-05 : Mise à jour des étapes de livraison par l'Agent
  const handleAdvanceStatus = async (claim) => {
    const step = NEXT_STATUS[claim.status];
    if (!step) return;

    setUpdatingId(claim.id);
    try {
      const { error } = await supabase
        .from('reclamations')
        .update({
          status: step.next,
          current_lat: step.lat,
          current_lng: step.lng,
          location_label: step.location,
        })
        .eq('id', claim.id);

      if (error) throw error;
      loadOpenClaims();
    } catch (err) {
      Alert.alert('Erreur', err.message || 'Mise à jour impossible.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <ScreenLayout
      subtitle="Console Agent d'Escale"
      badgeText="ADMIN"
      badgeActive
      onBack={navigation?.canGoBack?.() ? () => navigation.goBack() : undefined}
    >
      {/* SECTION 1 : IDENTIFICATION BAGAGE TROUVÉ SANS ÉTIQUETTE (TC-04) */}
      <View style={commonStyles.card}>
        <View style={commonStyles.cardHeader}>
          <View style={commonStyles.stepBadge}>
            <Text style={commonStyles.stepBadgeText}>IA</Text>
          </View>
          <Text style={commonStyles.cardTitle}>Bagage Trouvé sans Étiquette</Text>
        </View>

        <Text style={[commonStyles.helperText, { marginBottom: 10 }]}>
          Photographiez un bagage trouvé en zone escale pour calculer son score de similarité avec les dossiers PIR ouverts.
        </Text>

        <View style={commonStyles.row}>
          <TouchableOpacity
            style={commonStyles.secondaryBtn}
            onPress={() => handleScanFoundBag(true)}
          >
            <Ionicons name="camera-outline" size={18} color={COLORS.electricIndigo} />
            <Text style={commonStyles.secondaryBtnText}>Caméra</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={commonStyles.secondaryBtn}
            onPress={() => handleScanFoundBag(false)}
          >
            <Ionicons name="images-outline" size={18} color={COLORS.electricIndigo} />
            <Text style={commonStyles.secondaryBtnText}>Galerie</Text>
          </TouchableOpacity>
        </View>

        {photoUri && (
          <Image source={{ uri: photoUri }} style={styles.preview} resizeMode="contain" />
        )}

        {analyzing && (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={COLORS.electricIndigo} />
            <Text style={styles.loadingText}>Calcul des scores de similarité...</Text>
          </View>
        )}

        {scanResult && !analyzing && (
          <View style={styles.resultBox}>
            <Text style={styles.subTitle}>
              Attributs détectés : {scanResult.attributes.color} ·{' '}
              {scanResult.attributes.bag_type} · {scanResult.attributes.brand}
            </Text>

            {scanResult.suggestions.length === 0 ? (
              <Text style={commonStyles.helperText}>
                Aucune suggestion de correspondance (&ge; 50%) parmi les dossiers ouverts.
              </Text>
            ) : (
              scanResult.suggestions.map((sug) => (
                <View key={sug.reclamationId} style={styles.suggestionCard}>
                  <View style={commonStyles.rowBetween}>
                    <Text style={styles.sugPir}>{sug.codePir}</Text>
                    <View style={commonStyles.statusBadge}>
                      <Text style={commonStyles.statusBadgeText}>
                        {sug.similarityScore}% similarité
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.sugMeta}>
                    Vol {sug.flightNumber} · PNR {sug.pnr} ({sug.matchedColor} ·{' '}
                    {sug.matchedType})
                  </Text>

                  <TouchableOpacity
                    style={[commonStyles.primaryBtn, { marginTop: 8, paddingVertical: 10 }]}
                    onPress={() => handleValidateSuggestion(sug)}
                    disabled={validatingId === sug.reclamationId}
                  >
                    {validatingId === sug.reclamationId ? (
                      <ActivityIndicator color={COLORS.white} />
                    ) : (
                      <Text style={commonStyles.primaryBtnText}>
                        Valider la correspondance
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>
        )}
      </View>

      {/* SECTION 2 : MISE À JOUR DES STATUTS (TC-05) */}
      <View style={commonStyles.card}>
        <View style={commonStyles.rowBetween}>
          <Text style={commonStyles.cardTitle}>
            Dossiers PIR Actifs ({claims.length})
          </Text>
          <TouchableOpacity onPress={loadOpenClaims}>
            <Ionicons name="refresh" size={18} color={COLORS.electricIndigo} />
          </TouchableOpacity>
        </View>

        {loadingClaims ? (
          <ActivityIndicator
            color={COLORS.electricIndigo}
            style={{ marginVertical: 20 }}
          />
        ) : claims.length === 0 ? (
          <Text style={[commonStyles.helperText, { marginTop: 8 }]}>
            Aucun dossier PIR actif.
          </Text>
        ) : (
          claims.map((claim) => {
            const nextAction = NEXT_STATUS[claim.status];
            return (
              <View key={claim.id} style={styles.claimRow}>
                <View style={commonStyles.rowBetween}>
                  <Text style={styles.sugPir}>{claim.code_pir}</Text>
                  <View style={styles.statusPill}>
                    <Text style={styles.statusPillText}>
                      {STATUS_LABELS[claim.status] || claim.status}
                    </Text>
                  </View>
                </View>

                <Text style={styles.sugMeta}>
                  Vol {claim.flight_number} · PNR {claim.pnr}
                </Text>

                {nextAction && (
                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => handleAdvanceStatus(claim)}
                    disabled={updatingId === claim.id}
                  >
                    {updatingId === claim.id ? (
                      <ActivityIndicator size="small" color={COLORS.midnightNavy} />
                    ) : (
                      <Text style={styles.stepBtnText}>{nextAction.label} →</Text>
                    )}
                  </TouchableOpacity>
                )}
              </View>
            );
          })
        )}
      </View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  preview: {
    width: '100%',
    height: 165,
    marginTop: 10,
    borderRadius: 12,
    backgroundColor: COLORS.cloudWhite,
  },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  loadingText: { fontSize: 12, fontWeight: '600', color: COLORS.electricIndigo },
  resultBox: { marginTop: 12 },
  subTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.midnightNavy,
    marginBottom: 8,
  },
  suggestionCard: {
    backgroundColor: COLORS.cloudWhite,
    borderRadius: 12,
    padding: 11,
    marginTop: 8,
    borderWidth: 1,
    borderColor: COLORS.skyViolet,
  },
  sugPir: { fontSize: 15, fontWeight: '800', color: COLORS.midnightNavy },
  sugMeta: { fontSize: 12, color: COLORS.textMuted, marginTop: 4 },
  claimRow: {
    paddingTop: 12,
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  statusPill: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusPillText: { fontSize: 11, fontWeight: '800', color: COLORS.electricIndigo },
  stepBtn: {
    backgroundColor: COLORS.mintSignal,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  stepBtnText: { color: COLORS.midnightNavy, fontSize: 12, fontWeight: '800' },
});
