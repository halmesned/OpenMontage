// S17 Account tab (حسابي): entry points. Caregiver (S14), measurements (S15), family (S18), settings (S19) are stubs for now.
import { useState } from 'react';
import { Platform, Pressable, Share, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useData } from '../../data/DataContext';
import { Screen, Card } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { tokens } from '../../theme/tokens';
import { t } from '../../i18n/ar';

const items: { label: string; href: '/soon' | '/caregivers' | '/legal/privacy' | '/legal/terms' }[] = [
  { label: t.more.caregiver, href: '/caregivers' },
  { label: t.more.measurements, href: '/soon' },
  { label: t.more.family, href: '/soon' },
  { label: t.more.settings, href: '/soon' },
  { label: t.more.privacy, href: '/legal/privacy' },
  { label: t.more.terms, href: '/legal/terms' },
];

export default function More() {
  const { data, session } = useData();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function exportData() {
    try {
      const json = await data.exportMyData();
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url; a.download = `mowazaba-data-${new Date().toISOString().slice(0, 10)}.json`; a.click();
        URL.revokeObjectURL(url);
      } else {
        await Share.share({ message: json });
      }
      setNote(t.more.exported);
    } catch { setNote(t.error.generic); }
  }
  return (
    <Screen>
      <Text variant="sm" color="text-muted">{session?.displayName}</Text>
      <Card style={{ gap: 0, paddingVertical: tokens.space[1] }}>
        {items.map((it, i) => (
          <Pressable key={it.label} accessibilityRole="link" onPress={() => router.push(it.href)}
            style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, borderBottomWidth: i < items.length - 1 ? 1 : 0, borderBottomColor: tokens.color.border }}>
            <Text style={{ flex: 1 }}>{it.label}</Text>
            {it.href === '/soon' ? <Text variant="xs" color="text-muted">{t.more.soon} </Text> : null}
            <ChevronLeft size={20} color={tokens.color['text-muted']} />
          </Pressable>
        ))}
      </Card>
      <Button full variant="secondary" label={t.more.export} onPress={exportData} />
      {note ? <Text variant="sm" color="text-muted" accessibilityLiveRegion="polite">{note}</Text> : null}
      <View><Button label={t.more.signOut} variant="ghost" onPress={() => data.signOut()} /></View>
      <Card>
        {confirm ? <Text variant="sm" color="danger" accessibilityLiveRegion="assertive">{t.more.deleteConfirm}</Text> : null}
        <Button label={confirm ? t.more.deleteNow : t.more.deleteAccount} variant={confirm ? 'danger' : 'ghost'} loading={busy}
          onPress={async () => { if (!confirm) { setConfirm(true); return; } setBusy(true); try { await data.deleteAccount(); } finally { setBusy(false); } }} />
      </Card>
    </Screen>
  );
}
