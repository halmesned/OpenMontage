import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { I18nManager, Platform, View, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DataProvider, useData } from '../data/DataContext';
import { ReminderSync } from '../notify/ReminderSync';
import { fontFiles, family } from '../theme/fonts';
import { tokens } from '../theme/tokens';
import { t } from '../i18n/ar';

// Arabic first: right-to-left on native. Takes effect after the first reload.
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
        <Stack.Screen name="soon" options={{ title: t.stub.title }} />
      </Stack>
    </>
  );
}

export default function Layout() {
  const [loaded] = useFonts(fontFiles);
  if (!loaded) return null;
  return (
    <DataProvider>
      <StatusBar style="dark" />
      <Root />
    </DataProvider>
  );
}
