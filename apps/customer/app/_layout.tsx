import { ServicePickerProvider } from '../components/ServicePicker';
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  Manrope_200ExtraLight,
  Manrope_300Light,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import {
  RobotoSlab_200ExtraLight,
  RobotoSlab_300Light,
  RobotoSlab_400Regular,
  RobotoSlab_500Medium,
  RobotoSlab_600SemiBold,
  RobotoSlab_700Bold,
  RobotoSlab_800ExtraBold,
} from '@expo-google-fonts/roboto-slab';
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

  const [fontsLoaded] = useFonts({
    Manrope_200ExtraLight,
    Manrope_300Light,
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
    RobotoSlab_200ExtraLight,
    RobotoSlab_300Light,
    RobotoSlab_400Regular,
    RobotoSlab_500Medium,
    RobotoSlab_600SemiBold,
    RobotoSlab_700Bold,
    RobotoSlab_800ExtraBold,
  });
  const isReady = !isHydrating && fontsLoaded;

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (isReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isReady]);

  if (!isReady) {
    return <SplashScreenView logo={require('../assets/splash-icon.png')} loading />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <SafeAreaProvider>
          <ThemeProvider>
            <ToastProvider>
              <QueryClientProvider client={queryClient}>
                <ServicePickerProvider>
                  <Stack screenOptions={{ headerShown: false }} />
                </ServicePickerProvider>
                <StatusBar style="dark" />
              </QueryClientProvider>
            </ToastProvider>
          </ThemeProvider>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
