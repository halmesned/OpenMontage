// S07 Add medication (vertical slice: one screen, daily schedule). The multi-step form comes later.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Check, Plus, X } from 'lucide-react-native';
import { useData } from '../../data/DataContext';
import { Screen, Card } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { TextField } from '../../ui/TextField';
import { Button } from '../../ui/Button';
import { tokens, type PillColor } from '../../theme/tokens';
import { t } from '../../i18n/ar';
import { deviceTimeZone, parseWallTime, toWesternDigits } from '../../i18n/format';
import { localDate } from '../../domain/time';

const colors = Object.keys(tokens.pill) as PillColor[];

function num(s: string): number | null {
  const v = Number(toWesternDigits(s.trim()).replace('٫', '.'));
  return s.trim() && Number.isFinite(v) && v > 0 ? v : null;
}

export default function NewMed() {
  const { data, session } = useData();
  const [name, setName] = useState('');
  const [strength, setStrength] = useState('');
  const [times, setTimes] = useState<string[]>(['08:00']);
  const [qty, setQty] = useState('1');
  const [stock, setStock] = useState('');
  const [instructions, setInstructions] = useState('');
  const [color, setColor] = useState<PillColor>('red');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function save() {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = t.addMed.nameError;
    if (strength.trim() && num(strength) == null) e.strength = t.addMed.strengthError;
    const parsed = times.map(parseWallTime);
    parsed.forEach((p, i) => { if (!p) e[`time${i}`] = t.addMed.timeError; });
    if (num(qty) == null) e.qty = t.addMed.strengthError;
    if (stock.trim() && num(stock) == null) e.stock = t.addMed.strengthError;
    setErrors(e);
    if (Object.keys(e).length || !session) return;
    setBusy(true);
    const tz = deviceTimeZone();
    await data.createMedication(session.profile.id,
      { name: name.trim(), strength: num(strength), strengthUnit: strength.trim() ? 'mg' : null, form: 'pill', color, instructions: instructions.trim(), stockQty: num(stock), refillThreshold: null },
      { kind: 'daily', times: [...new Set(parsed as string[])].sort(), weekdays: null, everyNDays: null, qtyPerDose: num(qty)!, startDate: localDate(Date.now(), tz), endDate: null, tzMode: 'local', timezone: tz });
    router.replace('/');
  }

  return (
    <Screen>
      <Card>
        <TextField label={t.addMed.name} hint={t.addMed.nameHint} value={name} onChangeText={setName} error={errors.name} autoFocus maxLength={200} />
        <TextField label={t.addMed.strength} value={strength} onChangeText={setStrength} error={errors.strength} keyboardType="decimal-pad" />
      </Card>
      <Card>
        <Text variant="sm" weight="600">{t.addMed.times}</Text>
        {times.map((v, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[2] }}>
            <View style={{ flex: 1 }}>
              <TextField label={`${t.addMed.times} ${i + 1}`} value={v} error={errors[`time${i}`]} keyboardType="numbers-and-punctuation"
                onChangeText={(x) => setTimes(times.map((o, j) => (j === i ? x : o)))} />
            </View>
            {times.length > 1 ? <Pressable accessibilityRole="button" accessibilityLabel={t.addMed.removeTime} onPress={() => setTimes(times.filter((_, j) => j !== i))}
              style={{ marginTop: 30, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><X size={20} color={tokens.color['text-muted']} /></Pressable> : null}
          </View>
        ))}
        <Button label={t.addMed.addTime} variant="ghost" icon={<Plus size={18} color={tokens.color.accent} />} onPress={() => setTimes([...times, '20:00'])} />
        <TextField label={t.addMed.qty} value={qty} onChangeText={setQty} error={errors.qty} keyboardType="decimal-pad" />
      </Card>
      <Card>
        <TextField label={t.addMed.stock} value={stock} onChangeText={setStock} error={errors.stock} keyboardType="decimal-pad" />
        <TextField label={t.addMed.instructions} hint={t.addMed.instructionsHint} value={instructions} onChangeText={setInstructions} />
        <Text variant="sm" weight="600">{t.addMed.color}</Text>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] }}>
          {colors.map((c) => (
            <Pressable key={c} accessibilityRole="radio" accessibilityState={{ checked: c === color }} accessibilityLabel={c} onPress={() => setColor(c)}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: tokens.pill[c], borderWidth: c === color ? 3 : 1, borderColor: c === color ? tokens.color.accent : tokens.color.border, alignItems: 'center', justifyContent: 'center' }}>
              {c === color ? <Check size={18} color={tokens.color.text} /> : null}
            </Pressable>
          ))}
        </View>
      </Card>
      <Button label={busy ? t.addMed.saving : t.addMed.save} full loading={busy} onPress={save} />
    </Screen>
  );
}
