import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  Alert,
  ActivityIndicator,
  Switch,
  BackHandler,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import ScreenLayout from '../components/ScreenLayout';
import QrScannerFrame from '../components/QrScannerFrame';
import { commonStyles } from '../theme/commonStyles';
import { analyzeBagAndMatch } from '../services/visionService';
import { createReclamation } from '../services/reclamationService';
import { supabase } from '../config/supabase';
import { COLORS } from '../theme/colors';

export default function NewClaimScreen({ navigation, route }) {
  const [permission, requestPermission] = useCameraPermissions();
  const scrollViewRef = useRef(null);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [scanVerified, setScanVerified] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [bagTagNumber, setBagTagNumber] = useState('');
  const [flightNumber, setFlightNumber] = useState('');
  const [pnr, setPnr] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [isTagless, setIsTagless] = useState(false);

  const [photoUri, setPhotoUri] = useState(null);
  const [photoBase64, setPhotoBase64] = useState(null);
  const [bagColor, setBagColor] = useState('');
  const [bagType, setBagType] = useState('');
  const [aiResult, setAiResult] = useState(null);
  const [analyzingAi, setAnalyzingAi] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleBarcodeScanned = ({ data }) => {
    setScanned(true);
    setScannerOpen(false);
    setTorchOn(false);
    const raw = (data || '').trim();
    if (!raw) {
      Alert.alert('Code-barres illisible', 'Veuillez basculer vers la saisie assistée.');
      return;
    }

    // Réinitialiser les champs à vide pour éviter de garder un ancien scan erroné
    let nextTag = '';
    let nextFlight = '';
    let nextPnr = '';

    const tagMatch = raw.match(/\b\d{10}\b/);
    if (tagMatch) {
      nextTag = tagMatch[0];
    }

    const flightMatch = raw.match(/\b([A-Z]{2}\s?\d{3,4})\b/i);
    if (flightMatch) {
      nextFlight = flightMatch[0].replace(/\s+/g, '').toUpperCase();
    }

    const tokens = raw.toUpperCase().split(/[\s,;|/-]+/);
    const foundPnr = tokens.find(
      (t) => /^[A-Z0-9]{6}$/.test(t) && t !== nextFlight && t !== nextTag
    );
    if (foundPnr) {
      nextPnr = foundPnr;
    }

    if (!nextTag && !nextFlight && !nextPnr) {
      nextTag = raw.slice(0, 15);
    }

    setBagTagNumber(nextTag);
    setFlightNumber(nextFlight);
    setPnr(nextPnr);
    setIsTagless(false);
    setScanVerified(true);
    Alert.alert('Scan validé', 'Informations extraites automatiquement.');
  };

  const openBarcodeScanner = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        Alert.alert('Permission caméra refusée', 'Utilisez la saisie assistée ci-dessous.');
        return;
      }
    }
    setScanned(false);
    setTorchOn(false);
    setScannerOpen(true);
  };

  useEffect(() => {
    if (!scannerOpen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setTorchOn(false);
      setScannerOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [scannerOpen]);

  const handlePickPhoto = async (useCamera = false) => {
    try {
      if (useCamera) {
        const camPerm = await ImagePicker.requestCameraPermissionsAsync();
        if (!camPerm.granted) {
          Alert.alert('Erreur', 'Permission caméra requise.');
          return;
        }
      }

      const pickerFn = useCamera
        ? ImagePicker.launchCameraAsync
        : ImagePicker.launchImageLibraryAsync;

      const result = await pickerFn({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        setPhotoUri(asset.uri);
        setPhotoBase64(asset.base64);
        setAnalyzingAi(true);

        const analysis = await analyzeBagAndMatch(asset.base64, {
          color: bagColor,
          bag_type: bagType,
        });
        setAiResult(analysis);
        if (analysis.attributes?.color) setBagColor(analysis.attributes.color);
        if (analysis.attributes?.bag_type) setBagType(analysis.attributes.bag_type);
        setAnalyzingAi(false);
      }
    } catch {
      setAnalyzingAi(false);
      Alert.alert('Photo invalide', "Impossible de traiter l'image sélectionnée.");
    }
  };

  const handleRemovePhoto = () => {
    setPhotoUri(null);
    setPhotoBase64(null);
    setAiResult(null);
  };

  const resetForm = () => {
    setBagTagNumber('');
    setFlightNumber('');
    setPnr('');
    setDeliveryAddress('');
    setIsTagless(false);
    setScanVerified(false);
    handleRemovePhoto();
  };

  const handleSubmit = async () => {
    if (!flightNumber.trim() || !pnr.trim()) {
      Alert.alert('Champs obligatoires', 'Renseignez le numéro de vol et votre PNR.');
      return;
    }
    if (!isTagless && !bagTagNumber.trim()) {
      Alert.alert('Bag Tag manquant', 'Scannez votre étiquette ou activez Tagless.');
      return;
    }

    setSubmitting(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const passengerId = userData?.user?.id || route?.params?.userId;
      if (!passengerId) {
        setSubmitting(false);
        Alert.alert('Session requise', 'Aucune session active détectée.');
        return;
      }

      const res = await createReclamation({
        passengerId,
        flightNumber,
        pnr,
        bagTagNumber,
        isTagless,
        deliveryAddress,
        photoBase64,
        aiAttributes: aiResult?.attributes || {
          color: bagColor || 'Non précisée',
          bag_type: bagType || 'Valise',
          brand: 'Non identifiée',
        },
      });

      setSubmitting(false);
      Alert.alert('Réclamation enregistrée', `Dossier PIR : ${res.reclamation.code_pir}`, [
        { text: 'Nouvelle déclaration', style: 'cancel', onPress: resetForm },
        {
          text: 'Suivre mon bagage',
          onPress: () => {
            const targetId = res.reclamation.id;
            resetForm();
            navigation?.navigate('Tracking', { reclamationId: targetId });
          },
        },
      ]);
    } catch (err) {
      setSubmitting(false);
      Alert.alert('Erreur serveur', err.message || 'Impossible de soumettre le dossier.');
    }
  };

  const scrollToForm = (y = 140) => {
    setTimeout(() => scrollViewRef.current?.scrollTo({ y, animated: true }), 150);
  };

  if (scannerOpen) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torchOn}
          barcodeScannerSettings={{
            barcodeTypes: ['code128', 'itf14', 'ean13', 'pdf417', 'qr', 'code39'],
          }}
          onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
        />
        <QrScannerFrame
          onClose={() => {
            setTorchOn(false);
            setScannerOpen(false);
          }}
          torchOn={torchOn}
          onToggleTorch={() => setTorchOn((prev) => !prev)}
        />
      </View>
    );
  }

  return (
    <ScreenLayout
      subtitle="Déclaration PIR Express"
      badgeText={scanVerified ? 'TAG SCANNÉ' : 'PIR · LIVE'}
      badgeActive={scanVerified}
      keyboardAware
      scrollViewRef={scrollViewRef}
      onBack={navigation?.canGoBack?.() ? () => navigation.goBack() : undefined}
    >
      {/* ÉTAPE 01 : SCANNER */}
      <View style={commonStyles.card}>
        <View style={commonStyles.cardHeader}>
          <View style={commonStyles.stepBadge}>
            <Text style={commonStyles.stepBadgeText}>01</Text>
          </View>
          <Text style={commonStyles.cardTitle}>Scan Rapide (Zero-Typing)</Text>
        </View>

        <TouchableOpacity style={commonStyles.primaryBtn} onPress={openBarcodeScanner}>
          <Ionicons name="qr-code-outline" size={18} color={COLORS.white} />
          <Text style={commonStyles.primaryBtnText}>
            Scanner Bag Tag / Boarding Pass
          </Text>
        </TouchableOpacity>
      </View>

      {/* ÉTAPE 02 : INFOS VOL & BAGAGE */}
      <View style={commonStyles.card}>
        <View style={commonStyles.cardHeader}>
          <View style={commonStyles.stepBadge}>
            <Text style={commonStyles.stepBadgeText}>02</Text>
          </View>
          <Text style={commonStyles.cardTitle}>Informations Vol & Bagage</Text>
        </View>

        <View style={styles.switchRow}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={styles.switchLabel}>Étiquette perdue (Tagless)</Text>
            <Text style={styles.helper}>Activez si le code-barres s'est arraché</Text>
          </View>
          <Switch
            value={isTagless}
            onValueChange={setIsTagless}
            trackColor={{ false: COLORS.border, true: COLORS.skyViolet }}
            thumbColor={isTagless ? COLORS.electricIndigo : COLORS.white}
          />
        </View>

        {!isTagless && (
          <>
            <Text style={commonStyles.inputLabel}>Numéro Bag Tag (10 chiffres) *</Text>
            <TextInput
              style={commonStyles.input}
              placeholder="Ex: 0147859632"
              placeholderTextColor={COLORS.textMuted}
              value={bagTagNumber}
              onChangeText={setBagTagNumber}
              keyboardType="numeric"
              onFocus={() => scrollToForm(130)}
            />
          </>
        )}

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={commonStyles.inputLabel}>Numéro de Vol *</Text>
            <TextInput
              style={commonStyles.input}
              placeholder="Ex: AT205"
              placeholderTextColor={COLORS.textMuted}
              value={flightNumber}
              onChangeText={setFlightNumber}
              autoCapitalize="characters"
              onFocus={() => scrollToForm(150)}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={commonStyles.inputLabel}>Code PNR *</Text>
            <TextInput
              style={commonStyles.input}
              placeholder="Ex: X7K9LP"
              placeholderTextColor={COLORS.textMuted}
              value={pnr}
              onChangeText={setPnr}
              autoCapitalize="characters"
              maxLength={6}
              onFocus={() => scrollToForm(150)}
            />
          </View>
        </View>

        <Text style={commonStyles.inputLabel}>Adresse de livraison (Domicile / Hôtel)</Text>
        <TextInput
          style={commonStyles.input}
          placeholder="Ex: 45 Bd d'Anfa, Casablanca"
          placeholderTextColor={COLORS.textMuted}
          value={deliveryAddress}
          onChangeText={setDeliveryAddress}
          onFocus={() => scrollToForm(220)}
        />
      </View>

      {/* ÉTAPE 03 : AI VISUAL BAG MATCHING */}
      <View style={commonStyles.card}>
        <View style={commonStyles.cardHeader}>
          <View style={[commonStyles.stepBadge, { backgroundColor: COLORS.skyViolet }]}>
            <Text style={[commonStyles.stepBadgeText, { color: COLORS.midnightNavy }]}>
              IA
            </Text>
          </View>
          <Text style={commonStyles.cardTitle}>AI Visual Bag Matching</Text>
        </View>

        <Text style={[styles.helper, { marginBottom: 10 }]}>
          Ajoutez une photo de votre valise pour extraire ses attributs par IA.
        </Text>

        <View style={styles.row}>
          <TouchableOpacity
            style={commonStyles.secondaryBtn}
            onPress={() => handlePickPhoto(true)}
          >
            <Ionicons name="camera-outline" size={18} color={COLORS.electricIndigo} />
            <Text style={commonStyles.secondaryBtnText}>Prendre photo</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={commonStyles.secondaryBtn}
            onPress={() => handlePickPhoto(false)}
          >
            <Ionicons name="images-outline" size={18} color={COLORS.electricIndigo} />
            <Text style={commonStyles.secondaryBtnText}>Galerie</Text>
          </TouchableOpacity>
        </View>

        {photoUri && (
          <View style={styles.previewWrapper}>
            <Image source={{ uri: photoUri }} style={styles.preview} resizeMode="contain" />
            <TouchableOpacity style={styles.removeBtn} onPress={handleRemovePhoto}>
              <Ionicons name="close" size={17} color={COLORS.white} />
            </TouchableOpacity>
          </View>
        )}

        {analyzingAi && (
          <View style={styles.aiLoading}>
            <ActivityIndicator color={COLORS.electricIndigo} />
            <Text style={styles.aiLoadingText}>Analyse Computer Vision...</Text>
          </View>
        )}

        {aiResult && !analyzingAi && (
          <View style={styles.aiBox}>
            <Text style={styles.aiTitle}>Attributs détectés par IA</Text>
            <View style={styles.chipsWrap}>
              <View style={styles.chip}>
                <Text style={styles.chipText}>
                  Couleur : {aiResult.attributes.color}
                </Text>
              </View>
              <View style={styles.chip}>
                <Text style={styles.chipText}>
                  Type : {aiResult.attributes.bag_type}
                </Text>
              </View>
              <View style={styles.chip}>
                <Text style={styles.chipText}>
                  Marque : {aiResult.attributes.brand}
                </Text>
              </View>
            </View>

            {aiResult.matches.length > 0 ? (
              <View style={styles.matchBanner}>
                <Text style={styles.matchText}>
                  {aiResult.matches.length} correspondance(s) détectée(s) (jusqu'à{' '}
                  {aiResult.matches[0].similarityScore}% de similarité)
                </Text>
                <Text style={styles.matchSubText}>
                  {aiResult.matches[0].brand} · {aiResult.matches[0].color} —{' '}
                  {aiResult.matches[0].found_at}
                </Text>
              </View>
            ) : (
              <Text style={styles.noMatchText}>
                Aucune correspondance immédiate en magasin · Profil visuel indexé pour le matching IA.
              </Text>
            )}
          </View>
        )}
      </View>

      <TouchableOpacity
        style={[commonStyles.primaryBtn, submitting && commonStyles.disabledBtn]}
        onPress={handleSubmit}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator color={COLORS.white} />
        ) : (
          <Text style={commonStyles.primaryBtnText}>Soumettre le Dossier PIR</Text>
        )}
      </TouchableOpacity>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.cloudWhite,
    padding: 10,
    borderRadius: 12,
    marginBottom: 6,
  },
  switchLabel: { fontSize: 13, color: COLORS.midnightNavy, fontWeight: '700' },
  helper: { fontSize: 11, color: COLORS.textMuted, lineHeight: 16 },
  previewWrapper: {
    position: 'relative',
    marginTop: 12,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: COLORS.cloudWhite,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  preview: { width: '100%', height: 190 },
  removeBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.danger,
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiLoading: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  aiLoadingText: { color: COLORS.electricIndigo, fontSize: 13, fontWeight: '600' },
  aiBox: {
    backgroundColor: COLORS.cloudWhite,
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: COLORS.skyViolet,
  },
  aiTitle: { fontWeight: '700', color: COLORS.midnightNavy, marginBottom: 8, fontSize: 13 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipText: { fontSize: 12, color: COLORS.midnightNavy, fontWeight: '600' },
  matchBanner: {
    backgroundColor: COLORS.mintSignal,
    borderRadius: 8,
    padding: 8,
    marginTop: 10,
  },
  matchText: { color: COLORS.midnightNavy, fontWeight: '800', fontSize: 12 },
  matchSubText: {
    color: COLORS.midnightNavy,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 3,
  },
  noMatchText: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 10,
    fontStyle: 'italic',
  },
});
