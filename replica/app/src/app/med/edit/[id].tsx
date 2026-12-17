// S08 Edit medication: same form as S07, filled in.
import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useData, useQuery } from '../../../data/DataContext';
import { Screen } from '../../../ui/Screen';
import { Text } from '../../../ui/Text';
import { SkeletonRows } from '../../../ui/Skeleton';
import { MedForm } from '../../../features/MedForm';
import { t } from '../../../i18n/ar';

export default function EditMed() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, session } = useData();
  const pid = session?.profile.id ?? '';
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { value, loading } = useQuery(async () => {
    const [m, schedules] = await Promise.all([data.getMedication(id), data.listSchedules(pid)]);
    return { m, s: schedules.find((x) => x.medicationId === id) };
  }, [id, pid]);
  if (loading && !value) return <Screen><SkeletonRows /></Screen>;
  if (!value?.m) return <Screen><Text color="text-muted">{t.medDetail.notFound}</Text></Screen>;
  return (
    <Screen>
      {failed ? <Text color="danger" accessibilityLiveRegion="assertive">{t.error.generic}</Text> : null}
      <MedForm initial={value.m} initialSchedule={value.s} busy={busy} submitLabel={t.addMed.saveChanges} onSubmit={async ({ med, schedule }) => {
        setBusy(true); setFailed(false);
        try { await data.updateMedication(id, med, schedule); router.back(); }
        catch { setFailed(true); } finally { setBusy(false); }
      }} />
    </Screen>
  );
}
