import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import * as SplashScreen from 'expo-splash-screen';
import { SplashScreen as SplashScreenView, ThemeProvider, ToastProvider } from '@ub/ui';
import { queryClient } from '../lib/queryClient';
import { useAuthStore } from '../lib/store/authStore';
import { useOtaUpdates } from '../lib/useOtaUpdates';

SplashScreen.preventAutoHideAsync().catch(() => {
  // no-op: fails harmlessly if already hidden
});

export default function RootLayout() {
  const hydrate = useAuthStore((state) => state.hydrate);
  useOtaUpdates();
  const isHydrating = useAuthStore((state) => state.isHydrating);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!isHydrating) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isHydrating]);

  if (isHydrating) {
    return <SplashScreenView logo={require('../assets/splash-icon.png')} loading />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <SafeAreaProvider>
          <ThemeProvider>
            <ToastProvider>
              <QueryClientProvider client={queryClient}>
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Protected guard={isAuthenticated}>
                    <Stack.Screen name="(tabs)" />
                    <Stack.Screen name="job-detail" />
                    <Stack.Screen name="kyc" />
                  </Stack.Protected>
                  <Stack.Protected guard={!isAuthenticated}>
                    <Stack.Screen name="login" />
                  </Stack.Protected>
                </Stack>
                <StatusBar style="dark" />
              </QueryClientProvider>
            </ToastProvider>
          </ThemeProvider>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
