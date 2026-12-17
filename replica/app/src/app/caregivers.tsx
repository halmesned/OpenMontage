// S14 Caregivers: invite by link or code, accept an invite, list and remove caregivers.
import { useState } from 'react';
import { Share, View } from 'react-native';
import * as Linking from 'expo-linking';
import { useData, useQuery } from '../data/DataContext';
import type { Member } from '../data/DataLayer';
import { Screen, Card } from '../ui/Screen';
import { Text } from '../ui/Text';
import { Button } from '../ui/Button';
import { TextField } from '../ui/TextField';
import { tokens } from '../theme/tokens';
import { t } from '../i18n/ar';

const errMsg = (e: unknown) => (String((e as { code?: string })?.code ?? (e as Error)?.message).includes('54000') || String((e as Error)?.message).includes('too many') ? t.caregivers.tooMany : t.error.generic);

export default function Caregivers() {
  const { data, session } = useData();
  const pid = session?.profile.id ?? '';
  const local = data.authMode === 'local';
  const [token, setToken] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const { value: members } = useQuery<Member[]>(() => data.listMembers(pid), [pid]);

  const link = token ? Linking.createURL(`/invite/${token}`) : '';
  return (
    <Screen>
      <Card>
        <Text>{t.caregivers.lead}</Text>
        {local ? <Text variant="sm" color="text-muted">{t.caregivers.localOnly}</Text> : null}
      </Card>
      {!local ? (
        <>
          <Card>
            {token ? (
              <View style={{ gap: tokens.space[2] }}>
                <Text variant="sm" color="text-muted">{t.caregivers.codeReady}</Text>
                <Text selectable weight="600" style={{ writingDirection: 'ltr', textAlign: 'left' }}>{token}</Text>
                <Button full label={t.caregivers.share} onPress={() => Share.share({ message: t.caregivers.shareText(link, token) }).catch(() => undefined)} />
              </View>
            ) : (
              <Button full label={t.caregivers.invite} loading={busy} onPress={async () => {
                setBusy(true); setMsg(null);
                try { setToken(await data.createInvite(pid)); } catch (e) { setMsg({ text: errMsg(e), bad: true }); } finally { setBusy(false); }
              }} />
            )}
          </Card>
          <Card>
            {(members ?? []).length === 0 ? <Text variant="sm" color="text-muted">{t.caregivers.none}</Text> : (members ?? []).map((m) => (
              <View key={m.userId} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48 }}>
                <Text style={{ flex: 1 }}>{m.name || '—'}</Text>
                <Button label={t.caregivers.remove} variant="ghost" onPress={async () => {
                  try { await data.removeMember(pid, m.userId); setMsg({ text: t.caregivers.removed }); } catch { setMsg({ text: t.error.generic, bad: true }); }
                }} />
              </View>
            ))}
          </Card>
          <Card>
            <Text weight="600">{t.caregivers.joinTitle}</Text>
            <TextField label={t.caregivers.joinLabel} value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} style={{ writingDirection: 'ltr' }} />
            <Button full variant="secondary" label={t.caregivers.join} disabled={!code.trim()} onPress={async () => {
              setMsg(null);
              try { await data.acceptInvite(code); setCode(''); setMsg({ text: t.caregivers.joined }); } catch { setMsg({ text: t.caregivers.joinError, bad: true }); }
            }} />
          </Card>
        </>
      ) : null}
      {msg ? <Text color={msg.bad ? 'danger' : 'success'} accessibilityLiveRegion="polite">{msg.text}</Text> : null}
    </Screen>
  );
}
