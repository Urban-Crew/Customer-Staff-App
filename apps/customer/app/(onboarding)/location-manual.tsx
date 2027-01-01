import { router } from 'expo-router';
import { AddressSearch } from '../../components/AddressSearch';
import { useOnboardingFlowStore } from '../../lib/store/onboardingFlowStore';

export default function LocationManualScreen() {
  const setAddress = useOnboardingFlowStore((s) => s.setAddress);

  return (
    <AddressSearch
      onBack={() => {
        if (router.canGoBack()) router.back();
        else router.replace('/(onboarding)/location-choice');
      }}
      onSelect={({ address }) => {
        setAddress(address);
        router.push('/(onboarding)/location-confirm');
      }}
    />
  );
}
