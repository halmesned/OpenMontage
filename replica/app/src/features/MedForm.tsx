// S07 add / S08 edit medication: one form. Schedule kinds: daily, weekdays, every N days, as needed.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Check, Plus, X } from 'lucide-react-native';
import type { Medication, Schedule, ScheduleKind } from '../domain/types';
import { Card } from '../ui/Screen';
import { Text } from '../ui/Text';
import { TextField } from '../ui/TextField';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { tokens, type PillColor } from '../theme/tokens';
import { t } from '../i18n/ar';
import { deviceTimeZone, num as fmt, parseWallTime } from '../i18n/format';
import { localDate } from '../domain/time';
import { positive, validateMedForm, type MedFormValue } from './medFormRules';

export { positive };

const colors = Object.keys(tokens.pill) as PillColor[];
const kinds: ScheduleKind[] = ['daily', 'weekdays', 'every_n_days', 'as_needed'];

const str = (n: number | null | undefined) => (n == null ? '' : fmt(n));

export function MedForm({ initial, initialSchedule, busy, onSubmit, submitLabel }: {
  initial?: Medication; initialSchedule?: Schedule; busy: boolean; submitLabel: string; onSubmit: (v: MedFormValue) => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [strength, setStrength] = useState(str(initial?.strength));
  const [kind, setKind] = useState<ScheduleKind>(initialSchedule?.kind ?? 'daily');
  const [times, setTimes] = useState<string[]>(initialSchedule?.times.length ? initialSchedule.times : ['08:00']);
  const [weekdays, setWeekdays] = useState<number[]>(initialSchedule?.weekdays ?? []);
  const [everyN, setEveryN] = useState(str(initialSchedule?.everyNDays ?? 2));
  const [fixedTz, setFixedTz] = useState(initialSchedule?.tzMode === 'fixed');
  const [qty, setQty] = useState(str(initialSchedule?.qtyPerDose ?? 1));
  const [stock, setStock] = useState(str(initial?.stockQty));
  const [threshold, setThreshold] = useState(str(initial?.refillThreshold));
  const [instructions, setInstructions] = useState(initial?.instructions ?? '');
  const [color, setColor] = useState<PillColor>(initial?.color ?? 'red');
  const [errors, setErrors] = useState<Record<string, string>>({});

  function submit() {
    const v = validateMedForm({ name, strength, kind, times, weekdays, everyN, qty, stock, threshold });
    setErrors(v.errors);
    if (!v.ok) return;
    const tz = deviceTimeZone();
    const parsed = kind === 'as_needed' ? [] : [...new Set(times.map((x) => parseWallTime(x)!))].sort();
    onSubmit({
      med: { name: name.trim(), strength: positive(strength), strengthUnit: strength.trim() ? 'mg' : null, form: initial?.form ?? 'pill', color, instructions: instructions.trim(), stockQty: positive(stock), refillThreshold: positive(threshold) },
      schedule: {
        kind, times: parsed, weekdays: kind === 'weekdays' ? [...weekdays].sort() : null, everyNDays: kind === 'every_n_days' ? positive(everyN) : null,
        qtyPerDose: positive(qty)!, startDate: initialSchedule?.startDate ?? localDate(Date.now(), tz), endDate: initialSchedule?.endDate ?? null,
        tzMode: fixedTz ? 'fixed' : 'local', timezone: fixedTz ? (initialSchedule?.tzMode === 'fixed' ? initialSchedule.timezone : tz) : tz,
      },
    });
  }

  return (
    <>
      <Card>
        <TextField label={t.addMed.name} hint={t.addMed.nameHint} value={name} onChangeText={setName} error={errors.name} autoFocus={!initial} maxLength={200} />
        <TextField label={t.addMed.strength} value={strength} onChangeText={setStrength} error={errors.strength} keyboardType="decimal-pad" />
      </Card>
      <Card>
        <Text variant="sm" weight="600">{t.addMed.how}</Text>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] }}>
          {kinds.map((k) => <Chip key={k} label={t.addMed.kind[k]} on={kind === k} onPress={() => setKind(k)} />)}
        </View>
        {kind === 'weekdays' ? (
          <View style={{ gap: tokens.space[1] }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1] }}>
              {t.addMed.weekdayShort.map((d, i) => (
                <Chip key={i} label={d} a11yLabel={t.addMed.weekdayLong[i]} on={weekdays.includes(i)} onPress={() => setWeekdays(weekdays.includes(i) ? weekdays.filter((x) => x !== i) : [...weekdays, i])} />
              ))}
            </View>
            {errors.weekdays ? <Text variant="xs" color="danger">{errors.weekdays}</Text> : null}
          </View>
        ) : null}
        {kind === 'every_n_days' ? <TextField label={t.addMed.everyN} value={everyN} onChangeText={setEveryN} error={errors.everyN} keyboardType="number-pad" /> : null}
        {kind === 'as_needed' ? <Text variant="sm" color="text-muted">{t.addMed.asNeededNote}</Text> : (
          <>
            <Text variant="sm" weight="600">{t.addMed.times}</Text>
            {times.map((v, i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[2] }}>
                <View style={{ flex: 1 }}>
                  <TextField label={`${t.addMed.times} ${fmt(i + 1)}`} value={v} error={errors[`time${i}`]} keyboardType="numbers-and-punctuation"
                    onChangeText={(x) => setTimes(times.map((o, j) => (j === i ? x : o)))} />
                </View>
                {times.length > 1 ? <Pressable accessibilityRole="button" accessibilityLabel={t.addMed.removeTime} onPress={() => setTimes(times.filter((_, j) => j !== i))}
                  style={{ marginTop: 30, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><X size={20} color={tokens.color['text-muted']} /></Pressable> : null}
              </View>
            ))}
            <Button label={t.addMed.addTime} variant="ghost" icon={<Plus size={18} color={tokens.color.accent} />} onPress={() => setTimes([...times, '20:00'])} />
            <Pressable accessibilityRole="switch" accessibilityState={{ checked: fixedTz }} aria-checked={fixedTz} onPress={() => setFixedTz(!fixedTz)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[3], minHeight: 44 }}>
              <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: tokens.color.accent, backgroundColor: fixedTz ? tokens.color.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                {fixedTz ? <Check size={16} color={tokens.color['on-accent']} /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="sm">{t.addMed.fixedTz}</Text>
                <Text variant="xs" color="text-muted">{t.addMed.fixedTzHint}</Text>
              </View>
            </Pressable>
          </>
        )}
        <TextField label={t.addMed.qty} value={qty} onChangeText={setQty} error={errors.qty} keyboardType="decimal-pad" />
      </Card>
      <Card>
        <TextField label={t.addMed.stock} value={stock} onChangeText={setStock} error={errors.stock} keyboardType="decimal-pad" />
        <TextField label={t.addMed.threshold} hint={t.addMed.thresholdHint} value={threshold} onChangeText={setThreshold} error={errors.threshold} keyboardType="decimal-pad" />
        <TextField label={t.addMed.instructions} hint={t.addMed.instructionsHint} value={instructions} onChangeText={setInstructions} />
        <Text variant="sm" weight="600">{t.addMed.color}</Text>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] }}>
          {colors.map((c) => (
            <Pressable key={c} accessibilityRole="radio" accessibilityState={{ checked: c === color }} aria-checked={c === color} accessibilityLabel={t.addMed.colorName[c] ?? c} onPress={() => setColor(c)}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: tokens.pill[c], borderWidth: c === color ? 3 : 1, borderColor: c === color ? tokens.color.accent : tokens.color.border, alignItems: 'center', justifyContent: 'center' }}>
              {c === color ? <Check size={18} color={tokens.color.text} /> : null}
            </Pressable>
          ))}
        </View>
      </Card>
      <Button label={busy ? t.addMed.saving : submitLabel} full loading={busy} onPress={submit} />
    </>
  );
}
