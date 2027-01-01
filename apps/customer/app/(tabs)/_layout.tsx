import { TopTabs, type MaterialTopTabBarProps } from 'expo-router/js-top-tabs';
import { FloatingTabs } from '../../components/FloatingTabs';
import { OnboardingGate } from '../../components/OnboardingGate';

export default function TabsLayout() {
  return (
    <OnboardingGate>
      <TopTabs
        initialRouteName="index"
        backBehavior="initialRoute"
        tabBarPosition="bottom"
        tabBar={(props: MaterialTopTabBarProps) => <FloatingTabs {...props} />}
        screenOptions={{ swipeEnabled: true, animationEnabled: true, lazy: true }}
      >
        <TopTabs.Screen name="index" options={{ title: 'Home' }} />
        <TopTabs.Screen name="bookings" options={{ title: 'Bookings' }} />
      </TopTabs>
    </OnboardingGate>
  );
}
