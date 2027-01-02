import React, { useEffect, useState, useRef } from 'react';
import { View, ActivityIndicator } from 'react-native';
import AppNavigator from './src/navigation/AppNavigator';
import { supabase } from './src/config/supabase';
import { COLORS } from './src/theme/colors';
import {
  initNotifications,
  notifyClaimStatusUpdate,
} from './src/services/notificationService';

export default function App() {
  const [ready, setReady] = useState(false);
  const lastNotifiedStatus = useRef({});

  useEffect(() => {
    const initApp = async () => {
      await initNotifications();

      const { data } = await supabase.auth.getSession();
      if (!data?.session) {
        await supabase.auth.signInWithPassword({
          email: 'test@bagtrack.ma',
          password: 'Password123!',
        });
      }
      setReady(true);
    };

    initApp();
  }, []);

  // Écoute globale Supabase Realtime -> Notification système (TC-05)
  useEffect(() => {
    if (!ready) return;

    const channel = supabase
      .channel('global-reclamations-notifications')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'reclamations' },
        (payload) => {
          const updated = payload.new;
          if (!updated?.id || !updated?.status) return;

          // Évite les doublons si le statut n'a pas changé
          if (lastNotifiedStatus.current[updated.id] === updated.status) return;
          lastNotifiedStatus.current[updated.id] = updated.status;

          notifyClaimStatusUpdate(updated);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [ready]);

  if (!ready) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: COLORS.midnightNavy,
        }}
      >
        <ActivityIndicator size="large" color={COLORS.mintSignal} />
      </View>
    );
  }

  return <AppNavigator />;
}
