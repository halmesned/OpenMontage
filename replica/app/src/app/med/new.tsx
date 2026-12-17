// S07 Add medication.
import { useState } from 'react';
import { router } from 'expo-router';
import { useData } from '../../data/DataContext';
import { Screen } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { MedForm } from '../../features/MedForm';
import { t } from '../../i18n/ar';

export default function NewMed() {
  const { data, session } = useData();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <Screen>
      {failed ? <Text color="danger" accessibilityLiveRegion="assertive">{t.error.generic}</Text> : null}
      <MedForm busy={busy} submitLabel={t.addMed.save} onSubmit={async ({ med, schedule }) => {
        if (!session) return;
        setBusy(true); setFailed(false);
        try { await data.createMedication(session.profile.id, med, schedule); router.dismissTo('/'); }
        catch { setFailed(true); } finally { setBusy(false); }
      }} />
    </Screen>
  );
}
