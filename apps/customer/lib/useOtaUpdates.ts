import { useEffect, useRef } from 'react';
import { Alert, AppState } from 'react-native';
import * as Updates from 'expo-updates';

/**
 * Over-the-air updates (EAS Update). Checks on launch and whenever the app
 * returns to the foreground, downloads a newer JS bundle for this build's
 * runtime in the background, then offers to restart into it. A "Later"
 * choice is fine: expo-updates also applies the downloaded update on the
 * next cold start. No-op in development / Expo Go (updates disabled).
 */
export function useOtaUpdates() {
  const busy = useRef(false);
  const prompted = useRef(false);

  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;

    const check = async () => {
      if (busy.current || prompted.current) return;
      busy.current = true;
      try {
        const { isAvailable } = await Updates.checkForUpdateAsync();
        if (!isAvailable) return;
        const { isNew } = await Updates.fetchUpdateAsync();
        if (!isNew) return;
        prompted.current = true;
        Alert.alert('Update ready', 'A new version of the app has been downloaded.', [
          { text: 'Later', style: 'cancel' },
          { text: 'Restart now', onPress: () => Updates.reloadAsync().catch(() => {}) },
        ]);
      } catch (err) {
        // Offline or update server unreachable — try again next foreground.
        console.warn('[OTA] update check failed', err);
      } finally {
        busy.current = false;
      }
    };

    check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => sub.remove();
  }, []);
}

export type ManualUpdateResult = 'unavailable-in-dev' | 'up-to-date' | 'downloaded' | 'error';

/**
 * User-triggered check (Account → Check for updates): checks EAS Update for
 * this build's runtime and downloads a newer bundle if there is one. The caller
 * decides how to tell the user; call `Updates.reloadAsync()` to apply it.
 */
export async function checkForUpdateManually(): Promise<ManualUpdateResult> {
  if (__DEV__ || !Updates.isEnabled) return 'unavailable-in-dev';
  try {
    const { isAvailable } = await Updates.checkForUpdateAsync();
    if (!isAvailable) return 'up-to-date';
    const { isNew } = await Updates.fetchUpdateAsync();
    return isNew ? 'downloaded' : 'up-to-date';
  } catch (err) {
    console.warn('[OTA] manual update check failed', err);
    return 'error';
  }
}
