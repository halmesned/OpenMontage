// Alert copy. Written for this app. No drug names or readings: pushes and emails pass through
// providers outside the Kingdom (APNs / FCM / the email provider), so they carry no health data.
export type AlertKind = 'missed_dose' | 'refill_low' | 'invite' | 'report' | 'system';

export function alertMessage(kind: AlertKind, patientName: string | null): { title: string; body: string } {
  const who = patientName?.trim() || 'أحد من تتابعهم';
  switch (kind) {
    case 'missed_dose':
      return { title: 'جرعة لم تُسجَّل', body: `${who} لديه جرعة فائتة. افتح التطبيق لمعرفة التفاصيل.` };
    case 'refill_low':
      return { title: 'تذكير بإعادة التعبئة', body: 'أحد أدويتك يقترب من النفاد. افتح التطبيق لمعرفة أيّها.' };
    case 'invite':
      return { title: 'دعوة للمتابعة', body: `${who} دعاك لمتابعة مواعيد أدويته.` };
    default:
      return { title: 'تنبيه', body: 'لديك تحديث جديد في التطبيق.' };
  }
}
