import type { Schedule } from '../domain/types';
import { t } from '../i18n/ar';
import { wallTimeLabel } from '../i18n/format';

/** One line describing when a schedule fires, e.g. «يوميًا ٨:٠٠ ص، ٨:٠٠ م». */
export function scheduleLabel(s: Schedule): string {
  const times = s.times.map(wallTimeLabel).join('، ');
  switch (s.kind) {
    case 'as_needed': return t.medDetail.asNeeded;
    case 'weekdays': return t.medDetail.weekdays((s.weekdays ?? []).map((d) => t.addMed.weekdayLong[d]).join('، '), times);
    case 'every_n_days': return t.medDetail.everyN(s.everyNDays ?? 2, times);
    default: return t.meds.every(times);
  }
}
