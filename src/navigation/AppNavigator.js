import React from 'react';
import { View, Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import DashboardScreen from '../screens/DashboardScreen';
import NewClaimScreen from '../screens/NewClaimScreen';
import TrackingScreen from '../screens/TrackingScreen';
import AgentConsoleScreen from '../screens/AgentConsoleScreen';
import ScreenLayout from '../components/ScreenLayout';
import { commonStyles } from '../theme/commonStyles';
import { COLORS } from '../theme/colors';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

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
  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="PassengerHome"
        screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
      >
        {/* Écran 1 (AuthScreen de Houssam) viendra ici comme initialRouteName et redirigera selon role */}
        <Stack.Screen name="PassengerHome" component={PassengerTabs} />
        <Stack.Screen name="AgentConsole" component={AgentConsoleScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
