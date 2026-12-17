// Keeps the device's scheduled reminders in step with the data (next 7 days, max 60).
import { useEffect } from 'react';
import { useData } from '../data/DataContext';
import { useTimeline } from '../hooks/useDay';
import { uuid } from '../data/uuid';
import { replanReminders, setupReminders } from './reminders';

export function ReminderSync() {
  const { data, session } = useData();
  const { value, tz } = useTimeline(7);

  useEffect(() => {
    if (!session) return;
    let off: (() => void) | undefined;
    setupReminders((scheduleId, scheduledAt, medicationId, qty) => {
      const nowIso = new Date().toISOString();
      data.upsertDoseEvent({
        id: uuid(), medicationId, scheduleId, profileId: session.profile.id, scheduledAt: new Date(scheduledAt).toISOString(),
        status: 'taken', actualAt: nowIso, rescheduledTo: null, qty, updatedAt: nowIso,
      });
    }).then((f) => { off = f; });
    return () => off?.();
  }, [data, session]);

  useEffect(() => { if (value) replanReminders(value.rows, value.meds, tz); }, [value, tz]);
  useEffect(() => { if (session && session.profile.timezone !== tz) data.updateTimezone(session.profile.id, tz).catch(() => {}); }, [data, session, tz]);
  return null;
}
