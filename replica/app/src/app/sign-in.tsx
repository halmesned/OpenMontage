// S20 Sign in. Local mode (no server configured): name only. Server mode: email + 6-digit code (Supabase Auth OTP).
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { LEGAL_VERSION } from '../legal/content';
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
  const [agreed, setAgreed] = useState(false);
  if (session) return <Redirect href="/" />;
  const otp = data.authMode === 'email-otp';

  async function submitDetails() {
    if (!otp && !name.trim()) return setError({ field: 'name', msg: t.signIn.nameError });
    if (otp && !EMAIL.test(email.trim())) return setError({ field: 'email', msg: t.signIn.emailError });
    if (!agreed) return setError({ field: 'consent', msg: t.signIn.consentError });
    setBusy(true);
    try {
      if (!otp) { await data.signIn(name.trim(), deviceTimeZone()); router.replace('/'); return; }
      await data.requestCode(email.trim().toLowerCase(), name.trim(), deviceTimeZone(), LEGAL_VERSION);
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
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: agreed }} aria-checked={agreed} accessibilityLabel={t.signIn.consent}
              onPress={() => { setAgreed(!agreed); setError(null); }} style={{ flexDirection: 'row', gap: tokens.space[3], alignItems: 'flex-start', minHeight: 44 }}>
              <View style={{ width: 24, height: 24, marginTop: 2, borderRadius: 6, borderWidth: 2, borderColor: err('consent') ? tokens.color.danger : tokens.color.accent, backgroundColor: agreed ? tokens.color.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                {agreed ? <Check size={16} color={tokens.color['on-accent']} /> : null}
              </View>
              <Text variant="sm" style={{ flex: 1 }}>{t.signIn.consent}</Text>
            </Pressable>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] }}>
              <Button label={t.signIn.readTerms} variant="ghost" onPress={() => router.push('/legal/terms')} />
              <Button label={t.signIn.readPrivacy} variant="ghost" onPress={() => router.push('/legal/privacy')} />
            </View>
            {err('consent') ? <Text variant="sm" color="danger" accessibilityLiveRegion="assertive">{err('consent')}</Text> : null}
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
