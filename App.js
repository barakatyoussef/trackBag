import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import NewClaimScreen from './src/screens/NewClaimScreen';
import { supabase } from './src/config/supabase';

export default function App() {
  useEffect(() => {
    async function initTestUser() {
      const credentials = {
        email: 'test@bagtrack.ma',
        password: 'Password123!',
      };

      const { error } = await supabase.auth.signInWithPassword(credentials);

      // si on a pas de compte on va le creer juste pour le test
      if (error) {
        await supabase.auth.signUp({
          ...credentials,
          options: {
            data: { full_name: 'Youssef Test', role: 'passenger' },
          },
        });
      }
    }

    initTestUser();
  }, []);

  return (
    <SafeAreaProvider>
      <NewClaimScreen />
    </SafeAreaProvider>
  );
}
