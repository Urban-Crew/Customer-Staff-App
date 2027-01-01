import { useEffect, type ReactNode } from 'react';
import { Redirect } from 'expo-router';
import { SplashScreen } from '@ub/ui';
import { useAuthStore } from '../lib/store/authStore';
import { useOnboardingStore } from '../lib/store/onboardingStore';

export function OnboardingGate({ children }: { children: ReactNode }) {
  const isGuest = useAuthStore((s) => s.isGuest);
  const hasOnboarded = useOnboardingStore((s) => s.hasOnboarded);
  const isOnboardingHydrating = useOnboardingStore((s) => s.isHydrating);
  const hydrateOnboarding = useOnboardingStore((s) => s.hydrate);

  useEffect(() => {
    hydrateOnboarding();
  }, [hydrateOnboarding]);

  if (isOnboardingHydrating) {
    return <SplashScreen logo={require('../assets/splash-icon.png')} loading />;
  }

  if (!hasOnboarded) {
    return <Redirect href={isGuest ? '/(onboarding)/location-choice' : '/(onboarding)/phone'} />;
  }

  return children;
}
