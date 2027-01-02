import React, { useEffect, useRef } from 'react';
import { View, Text, AppState } from 'react-native';
import {
  NavigationContainer,
  createNavigationContainerRef,
  CommonActions,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';

import DashboardScreen from '../screens/DashboardScreen';
import NewClaimScreen from '../screens/NewClaimScreen';
import TrackingScreen from '../screens/TrackingScreen';
import AgentConsoleScreen from '../screens/AgentConsoleScreen';
import ScreenLayout from '../components/ScreenLayout';
import { commonStyles } from '../theme/commonStyles';
import { COLORS } from '../theme/colors';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
export const navigationRef = createNavigationContainerRef();

function CompensationPlaceholder() {
  return (
    <ScreenLayout subtitle="Smart Dédommagement > 24h" badgeText="ÉCRAN 5">
      <View style={commonStyles.card}>
        <Text style={commonStyles.cardTitle}>Kit d'Urgence & Voucher QR Code</Text>
        <Text style={{ color: COLORS.textMuted, fontSize: 13, marginTop: 6 }}>
          Génération du Voucher QR Code (&gt; 24h de retard) et téléversement des reçus.
        </Text>
      </View>
    </ScreenLayout>
  );
}

function PassengerTabs() {
  const insets = useSafeAreaInsets();
  const bottomSpace = Math.max(insets.bottom, 10);

  return (
    <Tab.Navigator
      initialRouteName="Dashboard"
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.electricIndigo,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: COLORS.white,
          borderTopWidth: 1,
          borderTopColor: COLORS.border,
          height: 58 + bottomSpace,
          paddingBottom: bottomSpace,
          paddingTop: 6,
          elevation: 10,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
        tabBarIcon: ({ focused, color, size }) => {
          const icons = {
            Dashboard: focused ? 'briefcase' : 'briefcase-outline',
            NewClaim: focused ? 'add-circle' : 'add-circle-outline',
            Tracking: focused ? 'location' : 'location-outline',
            Compensation: focused ? 'qr-code' : 'qr-code-outline',
          };
          return <Ionicons name={icons[route.name]} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{ title: 'Mes Litiges' }}
      />
      <Tab.Screen
        name="NewClaim"
        component={NewClaimScreen}
        options={{ title: 'Déclarer' }}
      />
      <Tab.Screen
        name="Tracking"
        component={TrackingScreen}
        options={{ title: 'Suivi GPS' }}
      />
      <Tab.Screen
        name="Compensation"
        component={CompensationPlaceholder}
        options={{ title: 'Voucher 24h' }}
      />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const pendingReclamationId = useRef(null);

  const flushPendingNavigation = () => {
    const targetId = pendingReclamationId.current;
    if (!targetId || !navigationRef.isReady()) return;

    pendingReclamationId.current = null;
    navigationRef.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [
          {
            name: 'PassengerHome',
            state: {
              index: 2,
              routes: [
                { name: 'Dashboard' },
                { name: 'NewClaim' },
                { name: 'Tracking', params: { reclamationId: targetId } },
                { name: 'Compensation' },
              ],
            },
          },
        ],
      })
    );
  };

  useEffect(() => {
    // 1. Clic sur notification (app ouverte ou reprise depuis arrière-plan)
    const sub = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const recId =
          response?.notification?.request?.content?.data?.reclamationId;
        if (recId) {
          pendingReclamationId.current = recId;
          flushPendingNavigation();
        }
      }
    );

    // 2. Si l'app revient au premier plan après un clic notification
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        flushPendingNavigation();
      }
    });

    return () => {
      sub.remove();
      appStateSub.remove();
    };
  }, []);

  return (
    <NavigationContainer
      ref={navigationRef}
      onReady={async () => {
        const lastResponse =
          await Notifications.getLastNotificationResponseAsync();
        const recId =
          lastResponse?.notification?.request?.content?.data?.reclamationId;
        if (recId) {
          pendingReclamationId.current = recId;
        }
        flushPendingNavigation();
      }}
    >
      <Stack.Navigator
        initialRouteName="PassengerHome"
        screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
      >
        <Stack.Screen name="PassengerHome" component={PassengerTabs} />
        <Stack.Screen name="AgentConsole" component={AgentConsoleScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
