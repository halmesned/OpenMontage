// S20 Sign in (vertical slice: local profile only; real auth comes with replica-backend).
import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useData } from '../data/DataContext';
import { Screen, Card } from '../ui/Screen';
import { Text } from '../ui/Text';
import { TextField } from '../ui/TextField';
import { Button } from '../ui/Button';
import { tokens } from '../theme/tokens';
import { t } from '../i18n/ar';
import { deviceTimeZone } from '../i18n/format';

export default function SignIn() {
  const { data, session } = useData();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (session) return <Redirect href="/" />;
  async function submit() {
    if (!name.trim()) { setError(t.signIn.nameError); return; }
    setBusy(true);
    await data.signIn(name.trim(), deviceTimeZone());
    router.replace('/');
  }
  return (
    <Screen style={{ justifyContent: 'center', flexGrow: 1 }}>
      <View style={{ alignItems: 'center', gap: tokens.space[2], marginBottom: tokens.space[4] }}>
        <View style={{ width: 64, height: 64, borderRadius: tokens.radius.lg, backgroundColor: tokens.color.accent }} />
        <Text variant="display">{t.appName}</Text>
        <Text color="text-muted" style={{ textAlign: 'center' }}>{t.signIn.lead}</Text>
      </View>
      <Card>
        <Text variant="lg">{t.signIn.title}</Text>
        <TextField label={t.signIn.nameLabel} hint={t.signIn.nameHint} error={error} value={name}
          onChangeText={(v) => { setName(v); setError(null); }} onSubmitEditing={submit} autoComplete="name" returnKeyType="done" />
        <Button label={t.signIn.submit} full loading={busy} onPress={submit} />
        <Text variant="xs" color="text-muted">{t.signIn.note}</Text>
      </Card>
    </Screen>
  );
}
