import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';

const isExpoGo =
  Constants.executionEnvironment === 'storeClient' ||
  Constants.appOwnership === 'expo';

// Configuration moderne sans shouldShowAlert (évite le warning deprecated)
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const STATUS_MESSAGES = {
  registered: {
    title: 'Réclamation PIR enregistrée',
    body: 'Votre dossier est ouvert et transmis aux équipes escale.',
  },
  located: {
    title: 'Bagage localisé',
    body: 'Bonne nouvelle : votre valise a été identifiée en zone bagages.',
  },
  loaded: {
    title: 'Bagage enregistré sur le vol',
    body: 'Votre valise est embarquée sur le prochain vol disponible.',
  },
  delivering: {
    title: 'Bagage en cours de livraison',
    body: 'Votre bagage est en route vers votre adresse de livraison.',
  },
  delivered: {
    title: 'Bagage livré · Dossier clôturé',
    body: 'Merci d’avoir confirmé la réception de votre bagage.',
  },
};

export async function initNotifications() {
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') return null;

    if (Platform.OS === 'android') {
      try {
        await Notifications.setNotificationChannelAsync('bagtrack-updates', {
          name: 'Suivi Bagages BagTrack',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#4F46E5',
        });
      } catch (_) {
        // Ignoré proprement dans Expo Go Android (actif dans l'APK)
      }
    }

    try {
      const projectId =
        Constants?.expoConfig?.extra?.eas?.projectId ??
        Constants?.easConfig?.projectId;
      const tokenRes = await Notifications.getExpoPushTokenAsync(
        projectId ? { projectId } : undefined
      );
      return tokenRes?.data || null;
    } catch (_) {
      return null;
    }
  } catch (err) {
    console.warn('Notifications init :', err.message);
    return null;
  }
}

// Notification locale immédiate déclenchée par Supabase Realtime (TC-05)
export async function notifyClaimStatusUpdate(reclamation) {
  if (!reclamation?.status) return;

  const info = STATUS_MESSAGES[reclamation.status] || {
    title: 'Mise à jour dossier PIR',
    body: `Nouveau statut : ${reclamation.status}`,
  };

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `${info.title} (${reclamation.code_pir})`,
        body: reclamation.location_label
          ? `${info.body}\nLieu : ${reclamation.location_label}`
          : info.body,
        data: { reclamationId: reclamation.id },
        sound: true,
        ...(!isExpoGo ? { channelId: 'bagtrack-updates' } : {}),
      },
      trigger: null,
    });
  } catch (err) {
    console.warn('Erreur affichage notification :', err.message);
  }
}

// Envoi Remote Push via Expo API (actif dans l'APK même app fermée)
export async function sendRemotePushNotification(expoPushToken, reclamation) {
  if (!expoPushToken || !reclamation?.status) return;

  const info = STATUS_MESSAGES[reclamation.status] || {
    title: 'Mise à jour dossier PIR',
    body: `Nouveau statut : ${reclamation.status}`,
  };

  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: expoPushToken,
        sound: 'default',
        channelId: 'bagtrack-updates',
        priority: 'high',
        title: `${info.title} (${reclamation.code_pir})`,
        body: reclamation.location_label
          ? `${info.body} — ${reclamation.location_label}`
          : info.body,
        data: { reclamationId: reclamation.id },
      }),
    });
  } catch (err) {
    console.warn('Envoi Remote Push :', err.message);
  }
}
