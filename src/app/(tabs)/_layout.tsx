import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { BookOpen, HeartPulse, Salad, Sun, UserRound } from 'lucide-react-native';
import { Text, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LaunchView } from '@/components/LaunchView';
import { uk } from '@/i18n/uk';
import { useAppData } from '@/providers/AppDataProvider';
import { useCareRetry, useCareState } from '@/providers/CareProvider';
import { colors, compactMaxFontScale } from '@/theme';

type IconProps = { color: ColorValue; size: number };

const TAB_ICON_SIZE = 24;
const TAB_LABEL_SIZE = 11;
const TAB_LABEL_LINE = 14;
/**
 * The tab bar has a fixed height, so it is sized for the largest label the
 * capped font scale allows (icon + label + vertical padding).
 */
const TAB_BAR_CONTENT_HEIGHT = Math.ceil(TAB_ICON_SIZE + TAB_LABEL_LINE * compactMaxFontScale + 14);

function TabLabel({ color, children }: { color: string; children: string }) {
  return (
    <Text
      style={{ fontSize: TAB_LABEL_SIZE, lineHeight: TAB_LABEL_LINE, fontWeight: '500', color, textAlign: 'center' }}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.8}
      maxFontSizeMultiplier={compactMaxFontScale}
    >
      {children}
    </Text>
  );
}

const icon = (Icon: typeof Sun) =>
  function TabIcon({ color, size }: IconProps) {
    return <Icon color={String(color)} size={Math.min(size, TAB_ICON_SIZE)} strokeWidth={1.75} />;
  };

/** Bottom tab bar. Each tab is a folder with its own stack (`_layout.tsx`). */
export default function TabsLayout() {
  const { state } = useAppData();
  const care = useCareState();
  const retryCare = useCareRetry();
  const insets = useSafeAreaInsets();

  if (state.status !== 'ready') return <LaunchView />;
  if (!state.settings.onboardingCompleted) return <Redirect href="/welcome" />;
  if (care.status !== 'ready') return <LaunchView section={{ status: care.status, retry: retryCare }} />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: TAB_BAR_CONTENT_HEIGHT + insets.bottom,
        },
        tabBarItemStyle: { paddingVertical: 4 },
        tabBarLabel: ({ color, children }) => <TabLabel color={String(color)}>{children}</TabLabel>,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="today" options={{ title: uk.tabs.today, tabBarIcon: icon(Sun) }} />
      <Tabs.Screen name="nutrition" options={{ title: uk.tabs.nutrition, tabBarIcon: icon(Salad) }} />
      <Tabs.Screen name="health" options={{ title: uk.tabs.health, tabBarIcon: icon(HeartPulse) }} />
      <Tabs.Screen name="knowledge" options={{ title: uk.tabs.knowledge, tabBarIcon: icon(BookOpen) }} />
      <Tabs.Screen name="profile" options={{ title: uk.tabs.profile, tabBarIcon: icon(UserRound) }} />
    </Tabs>
  );
}
