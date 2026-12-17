// Deep link target for a caregiver invite: mowazaba://invite/<token>. Accepts once, then shows the result.
import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useData } from '../../data/DataContext';
import { Screen, Card } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { t } from '../../i18n/ar';

export default function AcceptInvite() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { data, session } = useData();
  const [state, setState] = useState<'working' | 'ok' | 'bad'>('working');
  useEffect(() => {
    if (!session) { router.replace('/sign-in'); return; }
    if (data.authMode === 'local') { setState('bad'); return; }
    data.acceptInvite(token).then(() => setState('ok'), () => setState('bad'));
  }, [token, session, data]);
  return (
    <Screen>
      <Card>
        <Text color={state === 'bad' ? 'danger' : state === 'ok' ? 'success' : 'text-muted'} accessibilityLiveRegion="polite">
          {state === 'ok' ? t.caregivers.joined : state === 'bad' ? (data.authMode === 'local' ? t.caregivers.localOnly : t.caregivers.joinError) : '…'}
        </Text>
        <Button label={t.dose.close} variant="ghost" onPress={() => router.dismissTo('/')} />
      </Card>
    </Screen>
  );
}
