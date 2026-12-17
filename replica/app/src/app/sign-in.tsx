// S20 Sign in. Local mode (no server configured): name only. Server mode: email + 6-digit code (Supabase Auth OTP).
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
import { deviceTimeZone, toWesternDigits } from '../i18n/format';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function SignIn() {
  const { data, session, refreshSession } = useData();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'details' | 'code'>('details');
  const [error, setError] = useState<{ field: string; msg: string } | null>(null);
  const [busy, setBusy] = useState(false);
  if (session) return <Redirect href="/" />;
  const otp = data.authMode === 'email-otp';

  async function submitDetails() {
    if (!otp && !name.trim()) return setError({ field: 'name', msg: t.signIn.nameError });
    if (otp && !EMAIL.test(email.trim())) return setError({ field: 'email', msg: t.signIn.emailError });
    setBusy(true);
    try {
      if (!otp) { await data.signIn(name.trim(), deviceTimeZone()); router.replace('/'); return; }
      await data.requestCode(email.trim().toLowerCase(), name.trim(), deviceTimeZone());
      setStep('code');
    } catch {
      setError({ field: 'email', msg: t.signIn.sendError });
    } finally { setBusy(false); }
  }
  async function submitCode() {
    const c = toWesternDigits(code.trim());
    if (!/^\d{6}$/.test(c)) return setError({ field: 'code', msg: t.signIn.codeError });
    setBusy(true);
    try { await data.verifyCode(email.trim().toLowerCase(), c); await refreshSession(); router.replace('/'); }
    catch { setError({ field: 'code', msg: t.signIn.codeError }); }
    finally { setBusy(false); }
  }
  const err = (f: string) => (error?.field === f ? error.msg : null);

  return (
    <Screen style={{ justifyContent: 'center', flexGrow: 1 }}>
      <View style={{ alignItems: 'center', gap: tokens.space[2], marginBottom: tokens.space[4] }}>
        <View style={{ width: 64, height: 64, borderRadius: tokens.radius.lg, backgroundColor: tokens.color.accent }} />
        <Text variant="display">{t.appName}</Text>
        <Text color="text-muted" style={{ textAlign: 'center' }}>{t.signIn.lead}</Text>
      </View>
      <Card>
        <Text variant="lg">{t.signIn.title}</Text>
        {step === 'details' ? (
          <>
            <TextField label={t.signIn.nameLabel} hint={t.signIn.nameHint} error={err('name')} value={name}
              onChangeText={(v) => { setName(v); setError(null); }} onSubmitEditing={submitDetails} autoComplete="name" returnKeyType={otp ? 'next' : 'done'} />
            {otp ? <TextField label={t.signIn.emailLabel} hint={t.signIn.emailHint} error={err('email')} value={email} inputMode="email" autoCapitalize="none"
              autoComplete="email" onChangeText={(v) => { setEmail(v); setError(null); }} onSubmitEditing={submitDetails} style={{ textAlign: 'left', writingDirection: 'ltr' }} /> : null}
            <Button label={otp ? t.signIn.sendCode : t.signIn.submit} full loading={busy} onPress={submitDetails} />
            {!otp ? <Text variant="xs" color="text-muted">{t.signIn.note}</Text> : null}
          </>
        ) : (
          <>
            <TextField label={t.signIn.codeLabel} hint={t.signIn.codeHint(email.trim())} error={err('code')} value={code} inputMode="numeric"
              autoComplete="one-time-code" maxLength={6} onChangeText={(v) => { setCode(v); setError(null); }} onSubmitEditing={submitCode} />
            <Button label={t.signIn.verify} full loading={busy} onPress={submitCode} />
            <Button label={t.signIn.changeEmail} variant="ghost" onPress={() => { setStep('details'); setCode(''); setError(null); }} />
          </>
        )}
      </Card>
    </Screen>
  );
}
