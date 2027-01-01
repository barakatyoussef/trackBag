import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  Alert,
  ActivityIndicator,
  Switch,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { analyzeBagAndMatch } from '../services/visionService';
import { createReclamation } from '../services/reclamationService';
import { supabase } from '../config/supabase';
import { COLORS } from '../theme/colors';

export default function NewClaimScreen({ navigation, route }) {
  const [permission, requestPermission] = useCameraPermissions();
  const scrollViewRef = useRef(null);

  // États Scanner & Formulaire (Zero-Typing + Saisie Assistée)
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [scanVerified, setScanVerified] = useState(false);
  const [bagTagNumber, setBagTagNumber] = useState('');
  const [flightNumber, setFlightNumber] = useState('');
  const [pnr, setPnr] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [isTagless, setIsTagless] = useState(false);

  // États Photo & AI Visual Bag Matching
  const [photoUri, setPhotoUri] = useState(null);
  const [photoBase64, setPhotoBase64] = useState(null);
  const [bagColor, setBagColor] = useState('Noir');
  const [bagType, setBagType] = useState('Valise rigide');
  const [aiResult, setAiResult] = useState(null);
  const [analyzingAi, setAnalyzingAi] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleBarcodeScanned = ({ data }) => {
    setScanned(true);
    setScannerOpen(false);

    const raw = (data || '').trim();
    if (!raw) {
      Alert.alert(
        'Code-barres illisible',
        'Impossible de lire ce code-barres. Veuillez basculer vers la saisie assistée.'
      );
      return;
    }

    const tagMatch = raw.match(/\b\d{10}\b/);
    const flightMatch = raw.match(/\b([A-Z]{2}\s?\d{3,4})\b/i);
    const pnrMatch = raw.match(/\b([A-Z0-9]{6})\b/i);

    if (tagMatch) setBagTagNumber(tagMatch[0]);
    if (flightMatch) setFlightNumber(flightMatch[0].replace(/\s+/g, '').toUpperCase());
    if (pnrMatch && pnrMatch[0] !== tagMatch?.[0]) {
      setPnr(pnrMatch[0].toUpperCase());
    }

    if (!tagMatch && !flightMatch) {
      setBagTagNumber(raw.slice(0, 15));
    }

    setScanVerified(true);
    Alert.alert(
      'Scan validé',
      'Les informations extraites ont été pré-remplies automatiquement.'
    );
  };

  const openBarcodeScanner = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        Alert.alert(
          'Permission caméra refusée',
          'Activez la caméra ou utilisez la saisie assistée ci-dessous.'
        );
        return;
      }
    }
    setScanned(false);
    setScannerOpen(true);
  };

  const handlePickPhoto = async (useCamera = false) => {
    try {
      let result;
      if (useCamera) {
        const camPerm = await ImagePicker.requestCameraPermissionsAsync();
        if (!camPerm.granted) {
          Alert.alert('Erreur', 'Permission caméra requise pour photographier le bagage.');
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          quality: 0.7,
          base64: true,
        });
      } else {
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          quality: 0.7,
          base64: true,
        });
      }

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
    } catch (err) {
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
    setPhotoUri(null);
    setPhotoBase64(null);
    setAiResult(null);
  };

  const handleSubmit = async () => {
    if (!flightNumber.trim() || !pnr.trim()) {
      Alert.alert(
        'Champs obligatoires',
        'Veuillez renseigner le numéro de vol (ex: AT205) et votre code PNR.'
      );
      return;
    }

    if (!isTagless && !bagTagNumber.trim()) {
      Alert.alert(
        'Numéro de bagage manquant',
        'Scannez votre Bag Tag ou activez "Étiquette perdue (Tagless)".'
      );
      return;
    }

    setSubmitting(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const passengerId = userData?.user?.id || route?.params?.userId;

      if (!passengerId) {
        setSubmitting(false);
        Alert.alert(
          'Session utilisateur requise',
          'Aucune session active détectée (en attente du module Auth).'
        );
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
          color: bagColor,
          bag_type: bagType,
        },
      });

      setSubmitting(false);
      Alert.alert(
        'Réclamation enregistrée',
        `Dossier PIR créé : ${res.reclamation.code_pir}`,
        [
          {
            text: 'Nouvelle déclaration',
            style: 'cancel',
            onPress: resetForm,
          },
          {
            text: 'Suivre mon bagage',
            onPress: () => {
              if (navigation?.navigate) {
                navigation.navigate('Tracking', {
                  reclamationId: res.reclamation.id,
                });
              }
            },
          },
        ]
      );
    } catch (err) {
      setSubmitting(false);
      Alert.alert(
        'Erreur serveur API',
        err.message || 'Impossible de soumettre la réclamation. Vérifiez votre connexion.'
      );
    }
  };

  const scrollToForm = (yOffset = 140) => {
    setTimeout(() => {
      scrollViewRef.current?.scrollTo({ y: yOffset, animated: true });
    }, 150);
  };

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.midnightNavy} />

      {/* HEADER COMPACT AVEC LOGO BAGTRACK */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View style={styles.logoContainer}>
            <View style={styles.logoIconBox}>
              <Ionicons name="airplane" size={16} color={COLORS.white} />
              <View style={styles.logoDot} />
            </View>
            <View>
              <Text style={styles.logoText}>
                Bag<Text style={styles.logoAccent}>Track</Text>
              </Text>
              <Text style={styles.headerSubtitle}>Déclaration PIR Express</Text>
            </View>
          </View>

          {scanVerified ? (
            <View style={styles.verifiedPill}>
              <Ionicons name="checkmark-circle" size={13} color={COLORS.midnightNavy} />
              <Text style={styles.verifiedPillText}>TAG SCANNÉ</Text>
            </View>
          ) : (
            <View style={styles.stepPill}>
              <Text style={styles.stepPillText}>PIR · LIVE</Text>
            </View>
          )}
        </View>
      </View>

      {/* GESTION DU CLAVIER */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          ref={scrollViewRef}
          style={styles.container}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* ÉTAPE 1 : ZERO-TYPING SCANNER */}
          <View style={styles.card}>
            <View style={styles.stepHeader}>
              <View style={styles.stepBadge}>
                <Text style={styles.stepBadgeText}>01</Text>
              </View>
              <Text style={styles.sectionTitle}>Scan Rapide (Zero-Typing)</Text>
            </View>

            {scannerOpen ? (
              <View style={styles.scannerBox}>
                <CameraView
                  style={styles.camera}
                  facing="back"
                  barcodeScannerSettings={{
                    barcodeTypes: [
                      'code128',
                      'itf14',
                      'ean13',
                      'pdf417',
                      'qr',
                      'code39',
                    ],
                  }}
                  onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
                />
                <TouchableOpacity
                  style={styles.cancelScanBtn}
                  onPress={() => setScannerOpen(false)}
                >
                  <Text style={styles.cancelScanText}>Fermer la caméra</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.scanBtn} onPress={openBarcodeScanner}>
                <Ionicons name="qr-code-outline" size={18} color={COLORS.white} />
                <Text style={styles.scanBtnText}>
                  Scanner Bag Tag / Boarding Pass
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* ÉTAPE 2 : INFORMATIONS VOL & BAGAGE */}
          <View style={styles.card}>
            <View style={styles.stepHeader}>
              <View style={styles.stepBadge}>
                <Text style={styles.stepBadgeText}>02</Text>
              </View>
              <Text style={styles.sectionTitle}>Informations Vol & Bagage</Text>
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={styles.label}>Étiquette perdue (Tagless)</Text>
                <Text style={styles.smallNote}>
                  Activez si le code-barres s'est arraché
                </Text>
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
                <Text style={styles.inputLabel}>Numéro Bag Tag (10 chiffres) *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: 0147859632"
                  placeholderTextColor={COLORS.textMuted}
                  value={bagTagNumber}
                  onChangeText={setBagTagNumber}
                  keyboardType="numeric"
                  onFocus={() => scrollToForm(130)}
                />
              </>
            )}

            <View style={styles.rowInputs}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Numéro de Vol *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: AT205"
                  placeholderTextColor={COLORS.textMuted}
                  value={flightNumber}
                  onChangeText={setFlightNumber}
                  autoCapitalize="characters"
                  onFocus={() => scrollToForm(150)}
                />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Code PNR *</Text>
                <TextInput
                  style={styles.input}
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

            <Text style={styles.inputLabel}>Adresse de livraison (Domicile / Hôtel)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex: 45 Bd d'Anfa, Casablanca"
              placeholderTextColor={COLORS.textMuted}
              value={deliveryAddress}
              onChangeText={setDeliveryAddress}
              onFocus={() => scrollToForm(220)}
            />
          </View>

          {/* ÉTAPE 3 : AI VISUAL BAG MATCHING */}
          <View style={styles.card}>
            <View style={styles.stepHeader}>
              <View style={[styles.stepBadge, { backgroundColor: COLORS.skyViolet }]}>
                <Text style={[styles.stepBadgeText, { color: COLORS.midnightNavy }]}>
                  IA
                </Text>
              </View>
              <Text style={styles.sectionTitle}>AI Visual Bag Matching</Text>
            </View>

            <Text style={styles.helperText}>
              Ajoutez une photo de votre valise pour extraire ses attributs et la
              comparer aux bagages trouvés sans étiquette.
            </Text>

            <View style={styles.photoActions}>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => handlePickPhoto(true)}
              >
                <Ionicons name="camera-outline" size={18} color={COLORS.electricIndigo} />
                <Text style={styles.secondaryBtnText}>Prendre photo</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => handlePickPhoto(false)}
              >
                <Ionicons name="images-outline" size={18} color={COLORS.electricIndigo} />
                <Text style={styles.secondaryBtnText}>Galerie</Text>
              </TouchableOpacity>
            </View>

            {photoUri && (
              <View style={styles.previewWrapper}>
                <Image
                  source={{ uri: photoUri }}
                  style={styles.preview}
                  resizeMode="contain"
                />
                <TouchableOpacity
                  style={styles.removePhotoBtn}
                  onPress={handleRemovePhoto}
                  activeOpacity={0.8}
                >
                  <Ionicons name="close" size={18} color={COLORS.white} />
                </TouchableOpacity>
              </View>
            )}

            {analyzingAi && (
              <View style={styles.aiLoading}>
                <ActivityIndicator color={COLORS.electricIndigo} />
                <Text style={styles.aiLoadingText}>
                  Analyse Computer Vision en cours...
                </Text>
              </View>
            )}

            {aiResult && !analyzingAi && (
              <View style={styles.aiBox}>
                <Text style={styles.aiBoxTitle}>Attributs détectés par IA</Text>
                <View style={styles.tagsWrap}>
                  <View style={styles.aiChip}>
                    <Text style={styles.aiChipText}>
                      Couleur : {aiResult.attributes.color}
                    </Text>
                  </View>
                  <View style={styles.aiChip}>
                    <Text style={styles.aiChipText}>
                      Type : {aiResult.attributes.bag_type}
                    </Text>
                  </View>
                  <View style={styles.aiChip}>
                    <Text style={styles.aiChipText}>
                      Marque : {aiResult.attributes.brand}
                    </Text>
                  </View>
                </View>

                {aiResult.matches.length > 0 && (
                  <View style={styles.matchBanner}>
                    <Text style={styles.matchBannerText}>
                      {aiResult.matches.length} correspondance(s) détectée(s) (jusqu'à{' '}
                      {aiResult.matches[0].similarityScore}% de similarité)
                    </Text>
                  </View>
                )}
              </View>
            )}
          </View>

          {/* BOUTON DE SOUMISSION */}
          <TouchableOpacity
            style={[styles.submitBtn, submitting && styles.disabledBtn]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.submitBtnText}>Soumettre le Dossier PIR</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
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
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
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
  logoText: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.white,
    letterSpacing: 0.3,
  },
  logoAccent: {
    color: COLORS.mintSignal,
  },
  headerSubtitle: {
    fontSize: 11,
    color: COLORS.skyViolet,
    fontWeight: '600',
  },
  stepPill: {
    backgroundColor: '#192657',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.skyViolet,
  },
  stepPillText: {
    color: COLORS.skyViolet,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.mintSignal,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  verifiedPillText: {
    color: COLORS.midnightNavy,
    fontSize: 10,
    fontWeight: '800',
  },
  container: { flex: 1 },
  content: { padding: 14, paddingBottom: 120 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: COLORS.midnightNavy,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    gap: 10,
  },
  stepBadge: {
    backgroundColor: COLORS.midnightNavy,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  stepBadgeText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '800',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.midnightNavy,
  },
  scanBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.electricIndigo,
    paddingVertical: 13,
    borderRadius: 12,
  },
  scanBtnText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 14,
  },
  scannerBox: { height: 220, borderRadius: 12, overflow: 'hidden' },
  camera: { flex: 1 },
  cancelScanBtn: {
    backgroundColor: COLORS.danger,
    padding: 10,
    alignItems: 'center',
  },
  cancelScanText: { color: COLORS.white, fontWeight: '700' },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.cloudWhite,
    padding: 10,
    borderRadius: 12,
    marginBottom: 8,
  },
  label: { fontSize: 13, color: COLORS.midnightNavy, fontWeight: '700' },
  smallNote: { fontSize: 11, color: COLORS.textMuted, marginTop: 1 },
  rowInputs: { flexDirection: 'row', gap: 10 },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.midnightNavy,
    marginBottom: 4,
    marginTop: 8,
  },
  input: {
    backgroundColor: COLORS.cloudWhite,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.midnightNavy,
    fontWeight: '600',
  },
  helperText: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginBottom: 10,
    lineHeight: 17,
  },
  photoActions: { flexDirection: 'row', gap: 10 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.cloudWhite,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.skyViolet,
  },
  secondaryBtnText: {
    color: COLORS.electricIndigo,
    fontWeight: '700',
    fontSize: 13,
  },
  previewWrapper: {
    position: 'relative',
    marginTop: 12,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: COLORS.cloudWhite,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  preview: {
    width: '100%',
    height: 200,
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.danger,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },
  aiLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  aiLoadingText: {
    color: COLORS.electricIndigo,
    fontSize: 13,
    fontWeight: '600',
  },
  aiBox: {
    backgroundColor: COLORS.cloudWhite,
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: COLORS.skyViolet,
  },
  aiBoxTitle: {
    fontWeight: '700',
    color: COLORS.midnightNavy,
    marginBottom: 8,
    fontSize: 13,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  aiChip: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  aiChipText: {
    fontSize: 12,
    color: COLORS.midnightNavy,
    fontWeight: '600',
  },
  matchBanner: {
    backgroundColor: COLORS.mintSignal,
    borderRadius: 8,
    padding: 8,
    marginTop: 10,
  },
  matchBannerText: {
    color: COLORS.midnightNavy,
    fontWeight: '800',
    fontSize: 12,
  },
  submitBtn: {
    backgroundColor: COLORS.electricIndigo,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 4,
    shadowColor: COLORS.electricIndigo,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  disabledBtn: { opacity: 0.6 },
  submitBtnText: {
    color: COLORS.white,
    fontWeight: '800',
    fontSize: 15,
    letterSpacing: 0.3,
  },
});
