import { useEffect } from 'react';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { Stack, router } from 'expo-router';
import { I18nManager, Platform, Pressable, View, ActivityIndicator } from 'react-native';
import { ArrowRight } from 'lucide-react-native';
import { StatusBar } from 'expo-status-bar';
import { DataProvider, useData } from '../data/DataContext';
import { ReminderSync } from '../notify/ReminderSync';
import { fontFiles, family } from '../theme/fonts';
import { tokens } from '../theme/tokens';
import { t } from '../i18n/ar';

// Arabic first: right-to-left on native. Takes effect after the first reload.
// Web: +html.tsx only applies to static output; the dev server and SPA builds serve Expo's own page
// (lang="en", no dir). Set it here so flex rows, text and the tab bar run right-to-left (bug B07).
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  document.documentElement.lang = 'ar';
  document.documentElement.dir = 'rtl';
}
if (Platform.OS !== 'web' && !I18nManager.isRTL) {
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);
}

function Root() {
  const { ready, session } = useData();
  if (!ready) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={tokens.color.accent} /></View>;
  return (
    <>
      {session ? <ReminderSync /> : null}
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: tokens.color['surface-raised'] },
          headerTintColor: tokens.color.accent,
          headerShadowVisible: false,
          headerTitleStyle: { fontFamily: family('600') },
          headerTitleAlign: 'center',
          contentStyle: { backgroundColor: tokens.color.surface },
          // Web does not mirror the default back arrow; in Arabic "back" points right (bug B08). Native flips it itself.
          ...(Platform.OS === 'web' ? {
            headerLeft: ({ canGoBack }: { canGoBack?: boolean }) => canGoBack ? (
              <Pressable accessibilityRole="button" accessibilityLabel={t.back} onPress={() => router.back()}
                style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <ArrowRight size={24} color={tokens.color.accent} />
              </Pressable>
            ) : null,
          } : {}),
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        <Stack.Screen name="med/new" options={{ title: t.addMed.title }} />
        <Stack.Screen name="med/[id]" options={{ title: '' }} />
        <Stack.Screen name="med/edit/[id]" options={{ title: t.addMed.editTitle }} />
        <Stack.Screen name="dose/[key]" options={{ presentation: 'transparentModal', headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="caregivers" options={{ title: t.caregivers.title }} />
        <Stack.Screen name="invite/[token]" options={{ title: t.caregivers.title }} />
        <Stack.Screen name="legal/[doc]" options={{ title: '' }} />
        <Stack.Screen name="soon" options={{ title: t.stub.title }} />
      </Stack>
    </>
  );
}

// Keep the splash (logo on ivory, app.json) up until the Arabic font is ready, so the first screen
// never flashes in a fallback font. A font error also lets the app through, in the system font.
SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ fade: true, duration: 300 });

export default function Layout() {
  const [loaded, fontError] = useFonts(fontFiles);
  const ready = loaded || !!fontError;
  useEffect(() => { if (ready) SplashScreen.hideAsync().catch(() => {}); }, [ready]);
  if (!ready) return null;
  return (
    <DataProvider>
      <StatusBar style="dark" />
      <Root />
    </DataProvider>
  );
}
