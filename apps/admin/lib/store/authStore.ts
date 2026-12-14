import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import { Platform } from 'react-native';
import { create } from 'zustand';
import type { StaffAuthUser, StaffLoginResponse } from '@ub/shared-types';
import { apiClient, setAuthFailureListener } from '../apiClient';
import { secureTokenStorage } from '../tokenStorage';

const USER_STORAGE_KEY = 'ub-staff-user';

/**
 * Stable per-device id for the backend's single-device staff binding.
 * Android ID survives reinstalls; iOS's identifierForVendor resets if every
 * app from this vendor is uninstalled (ops can reset the binding from admin).
 */
async function getDeviceId(): Promise<string> {
  const id =
    Platform.OS === 'android'
      ? Application.getAndroidId()
      : await Application.getIosIdForVendorAsync();
  if (!id) throw new Error('Could not read a device id for this phone.');
  return id;
}

interface AuthState {
  user: StaffAuthUser | null;
  isAuthenticated: boolean;
  /** True until we've checked SecureStore for an existing session. */
  isHydrating: boolean;
  hydrate: () => Promise<void>;
  /** Exchanges a Firebase phone-auth ID token for a device-bound staff session. */
  loginWithFirebase: (idToken: string) => Promise<StaffLoginResponse>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isHydrating: true,

  hydrate: async () => {
    const [tokens, userJson] = await Promise.all([
      secureTokenStorage.getTokens(),
      AsyncStorage.getItem(USER_STORAGE_KEY),
    ]);
    set({
      user: userJson ? (JSON.parse(userJson) as StaffAuthUser) : null,
      isAuthenticated: !!tokens,
      isHydrating: false,
    });
  },

  loginWithFirebase: async (idToken) => {
    const { data } = await apiClient.post<StaffLoginResponse>('/api/v1/auth/staff/firebase-login', {
      idToken,
      deviceId: await getDeviceId(),
      platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
    });
    await secureTokenStorage.setTokens({
      accessToken: data.tokens.accessToken,
      refreshToken: data.tokens.refreshToken,
      expiresAt: Date.now() + data.tokens.expiresIn * 1000,
    });
    await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data.user));
    set({ user: data.user, isAuthenticated: true });
    return data;
  },

  logout: async () => {
    if (logoutInFlight) return logoutInFlight;

    logoutInFlight = (async () => {
      try {
        const tokens = await secureTokenStorage.getTokens();
        if (tokens?.accessToken) {
          // Best-effort server-side revoke only when we actually have a token.
          await apiClient.post('/api/v1/auth/logout', {}).catch(() => {});
        }
      } finally {
        await clearLocalSession();
        logoutInFlight = null;
      }
    })();

    return logoutInFlight;
  },
}));

let logoutInFlight: Promise<void> | null = null;

async function clearLocalSession(): Promise<void> {
  await secureTokenStorage.setTokens(null);
  await AsyncStorage.removeItem(USER_STORAGE_KEY);
  useAuthStore.setState({ user: null, isAuthenticated: false });
}

// A refresh failure in the api client (see lib/apiClient.ts) means the
// session is no longer valid — drop the app back to a logged-out state
// without calling /api/v1/auth/logout (which would 401 and re-trigger failure).
setAuthFailureListener(() => {
  void clearLocalSession();
});
