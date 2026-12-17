import { useEffect, useState } from 'react';
import { useData, useQuery } from '../data/DataContext';
import { occurrences, timeline, type TimelineRow } from '../domain/schedule';
import { addDays, localDate, zonedToUtc } from '../domain/time';
import type { Medication } from '../domain/types';
import { deviceTimeZone } from '../i18n/format';

export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), intervalMs); return () => clearInterval(id); }, [intervalMs]);
  return now;
}

/** Timeline for the local days [startOffset, startOffset + days). */
export function useTimeline(days = 1, startOffset = 0) {
  const { data, session } = useData();
  const now = useNow();
  const tz = deviceTimeZone();
  const today = localDate(now, tz);
  const fromDay = addDays(today, startOffset);
  const from = zonedToUtc(fromDay, '00:00', tz);
  const to = zonedToUtc(addDays(fromDay, days), '00:00', tz);
  const pid = session?.profile.id;
  const q = useQuery(async () => {
    if (!pid) return { rows: [] as TimelineRow[], meds: new Map<string, Medication>() };
    const [meds, schedules, events] = await Promise.all([
      data.listMedications(pid), data.listSchedules(pid),
      data.listDoseEvents(pid, new Date(from).toISOString(), new Date(to).toISOString()),
    ]);
    const occ = occurrences(schedules, from, to, tz);
    return { rows: timeline(occ, events, Date.now(), from, to), meds: new Map(meds.map((m) => [m.id, m])) };
  }, [pid, from, to, Math.floor(now / 60_000)]);
  return { ...q, tz, from, to, now };
}
