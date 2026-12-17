import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { CalendarCheck, ChartColumn, Pill, UserRound } from 'lucide-react-native';
import { useData } from '../../data/DataContext';
import { tokens } from '../../theme/tokens';
import { family } from '../../theme/fonts';
import { t } from '../../i18n/ar';

export default function TabsLayout() {
  const { session } = useData();
  if (!session) return <Redirect href="/sign-in" />;
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: tokens.color['surface-raised'] },
        headerTintColor: tokens.color.text,
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: family('600') },
        headerTitleAlign: 'center',
        tabBarActiveTintColor: tokens.color.accent,
        tabBarInactiveTintColor: tokens.color['text-muted'],
        tabBarLabelStyle: { fontFamily: family('500'), fontSize: tokens.type.xs.size },
        tabBarStyle: { height: tokens.layout['tab-bar-height'], borderTopColor: tokens.color.border },
        sceneStyle: { backgroundColor: tokens.color.surface },
      }}
    >
      <Tabs.Screen name="index" options={{ headerShown: false, title: t.tabs.home, tabBarIcon: ({ color, size }) => <CalendarCheck color={color} size={size} /> }} />
      <Tabs.Screen name="meds" options={{ title: t.tabs.meds, tabBarIcon: ({ color, size }) => <Pill color={color} size={size} /> }} />
      <Tabs.Screen name="report" options={{ title: t.tabs.report, tabBarIcon: ({ color, size }) => <ChartColumn color={color} size={size} /> }} />
      <Tabs.Screen name="more" options={{ title: t.tabs.account, tabBarIcon: ({ color, size }) => <UserRound color={color} size={size} /> }} />
    </Tabs>
  );
}
