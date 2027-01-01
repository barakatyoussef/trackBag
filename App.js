import React, { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import TrackingScreen from './src/screens/TrackingScreen';
import NewClaimScreen from './src/screens/NewClaimScreen';
import { supabase } from './src/config/supabase';

export default function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    async function initSession() {
      await supabase.auth.signInWithPassword({
        email: 'test@bagtrack.ma',
        password: 'Password123!',
      });
      setReady(true);
    }
    initSession();
  }, []);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <NewClaimScreen />
    </SafeAreaProvider>
  );
}
