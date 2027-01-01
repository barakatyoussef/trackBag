import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import AppNavigator from './src/navigation/AppNavigator';
import { supabase } from './src/config/supabase';
import { COLORS } from './src/theme/colors';

export default function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const initSession = async () => {
      const { data } = await supabase.auth.getSession();
      if (!data?.session) {
        await supabase.auth.signInWithPassword({
          email: 'test@bagtrack.ma',
          password: 'Password123!',
        });
      }
      setReady(true);
    };
    initSession();
  }, []);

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
