import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const TAB_HEIGHT = 60;
export const TAB_GAP = 10;

export function useTabBarClearance() {
  const { bottom } = useSafeAreaInsets();
  return Math.max(bottom + 10, 22) + TAB_HEIGHT + TAB_GAP;
}
