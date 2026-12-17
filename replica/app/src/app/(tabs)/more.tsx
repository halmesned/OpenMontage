// S17 Account tab (حسابي): entry points. Caregiver (S14), measurements (S15), family (S18), settings (S19) are stubs for now.
import { useState } from 'react';
import { Platform, Pressable, Share, View } from 'react-native';
import { router } from 'expo-router';
import { Activity, ChevronLeft, FileText, HeartHandshake, Settings, ShieldCheck, UsersRound, type LucideIcon } from 'lucide-react-native';
import { useData } from '../../data/DataContext';
import { Screen, Card } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { tokens } from '../../theme/tokens';
import { t } from '../../i18n/ar';

type Item = { label: string; href: '/soon' | '/caregivers' | '/legal/privacy' | '/legal/terms'; Icon: LucideIcon };
const groups: Item[][] = [
  [
    { label: t.more.caregiver, href: '/caregivers', Icon: HeartHandshake },
    { label: t.more.measurements, href: '/soon', Icon: Activity },
    { label: t.more.family, href: '/soon', Icon: UsersRound },
    { label: t.more.settings, href: '/soon', Icon: Settings },
  ],
  [
    { label: t.more.privacy, href: '/legal/privacy', Icon: ShieldCheck },
    { label: t.more.terms, href: '/legal/terms', Icon: FileText },
  ],
];

/** Up to two initials, from the first and last words of the name. */
function initials(name: string | undefined): string {
  const w = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!w.length) return '؟';
  const first = (x: string) => [...x.replace(/^ال/, '')][0] ?? '';
  return w.length > 1 ? `${first(w[0])} ${first(w[w.length - 1])}` : first(w[0]);
}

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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[3], paddingVertical: tokens.space[2] }}>
        <View accessible={false} style={{ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: tokens.color['accent-soft'] }}>
          <Text variant="lg" weight="600" color="accent">{initials(session?.displayName)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="lg" weight="600" accessibilityRole="header">{session?.displayName}</Text>
        </View>
      </View>
      {groups.map((items, gi) => (
        <Card key={gi} style={{ gap: 0, paddingVertical: tokens.space[1] }}>
          {items.map((it, i) => (
            <Pressable key={it.label} accessibilityRole="link" onPress={() => router.push(it.href)}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: tokens.space[3], minHeight: 56, opacity: pressed ? 0.7 : 1,
                borderBottomWidth: i < items.length - 1 ? 1 : 0, borderBottomColor: tokens.color.border })}>
              <View style={{ width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: tokens.color.surface }}>
                <it.Icon size={18} color={tokens.color.accent} strokeWidth={2} />
              </View>
              <Text style={{ flex: 1 }}>{it.label}</Text>
              {it.href === '/soon' ? (
                <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: tokens.radius.pill, backgroundColor: tokens.color.surface }}>
                  <Text variant="xs" color="text-muted">{t.more.soon}</Text>
                </View>
              ) : null}
              <ChevronLeft size={20} color={tokens.color['text-muted']} />
            </Pressable>
          ))}
        </Card>
      ))}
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
