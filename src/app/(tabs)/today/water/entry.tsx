import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { DateTimeFields } from '@/components/care/DateTimeFields';
import { beverageName } from '@/components/care/format';
import { FormScreen } from '@/components/profile/FormScreen';
import { AppText, Button, Chip, ConfirmDialog, TextField } from '@/components/ui';
import { formatUserDate, parseUserDate, parseUserTime, toInstant, toLocalDate, toLocalTime } from '@/domain/localDate';
import { isNoFluidMark, WATER_LIMITS } from '@/domain/water';
import { uk } from '@/i18n/uk';
import { clock } from '@/services/clock';
import { useCare } from '@/providers/CareProvider';
import { spacing } from '@/theme';
import type { WaterLog } from '@/types/care';

const t = uk.care.water.entryScreen;

/** Add a fluid record with any volume, beverage and time — or edit / delete one. */
export default function WaterEntryScreen() {
  const params = useLocalSearchParams<{ id?: string; date?: string; beverage?: string }>();
  const { beverages, dashboard, todayWater, getWater, addWater, updateWater, deleteWater, now } = useCare();
  const editingId = params.id ? Number(params.id) : undefined;
  const [existing, setExisting] = useState<WaterLog | null | undefined>(
    editingId === undefined ? null : todayWater.find((l) => l.id === editingId),
  );

  const start = now();
  const initialDate = params.date ?? start.date;
  const [volume, setVolume] = useState('');
  const [beverage, setBeverage] = useState(params.beverage ?? dashboard.defaultBeverage);
  const [date, setDate] = useState(formatUserDate(initialDate));
  const [time, setTime] = useState(initialDate === start.date ? start.time : '12:00');
  const [checked, setChecked] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // An entry from another day: load it (the list only holds today).
  useEffect(() => {
    if (editingId === undefined || existing) return;
    let active = true;
    getWater(editingId)
      .then((log) => active && setExisting(log))
      .catch(() => active && setExisting(null));
    return () => {
      active = false;
    };
  }, [editingId, existing, getWater]);

  const [filledFrom, setFilledFrom] = useState<number | null>(null);
  if (existing && filledFrom !== existing.id) {
    setFilledFrom(existing.id);
    setVolume(String(existing.volumeMl));
    if (existing.beverageId) setBeverage(existing.beverageId);
    setDate(formatUserDate(existing.date));
    setTime(existing.time);
  }

  const noFluid = existing ? isNoFluidMark(existing) : false;
  const parsedVolume = /^\d{1,4}$/.test(volume.trim()) ? Number(volume.trim()) : NaN;
  const volumeOk = noFluid || (parsedVolume >= WATER_LIMITS.entry.min && parsedVolume <= WATER_LIMITS.entry.max);
  const parsedDate = parseUserDate(date);
  const parsedTime = parseUserTime(time);
  const inFuture = parsedDate && parsedTime ? toInstant(parsedDate, parsedTime).getTime() > clock.now().getTime() + 60_000 : false;

  const presets = useMemo(() => {
    const at = (minutesAgo: number) => {
      const d = new Date(clock.now().getTime() - minutesAgo * 60_000);
      return { date: formatUserDate(toLocalDate(d)), time: toLocalTime(d) };
    };
    return [
      { label: t.timePresets.now, ...at(0) },
      { label: t.timePresets.m15, ...at(15) },
      { label: t.timePresets.m30, ...at(30) },
      { label: t.timePresets.m60, ...at(60) },
    ];
  }, []);

  async function save() {
    setChecked(true);
    if (!volumeOk || !parsedDate || !parsedTime || inFuture) return false;
    const input = {
      volumeMl: noFluid ? 0 : parsedVolume,
      beverageId: noFluid ? null : beverage,
      date: parsedDate,
      time: parsedTime,
    };
    if (existing) await updateWater(existing.id, input);
    else await addWater(input);
    return true;
  }

  async function remove() {
    if (!existing) return;
    setDeleting(true);
    try {
      await deleteWater(existing.id);
      setConfirm(false);
      if (router.canGoBack()) router.back();
    } finally {
      setDeleting(false);
    }
  }

  if (editingId !== undefined && existing === undefined) return null;

  return (
    <FormScreen onSave={save}>
      {noFluid ? (
        <AppText variant="bodyStrong">{t.noFluidMark}</AppText>
      ) : (
        <>
          <TextField
            label={t.volume}
            value={volume}
            onChangeText={setVolume}
            keyboardType="number-pad"
            maxLength={4}
            error={checked && !volumeOk ? t.volumeError : undefined}
          />
          <View>
            <AppText variant="label" style={styles.label}>
              {uk.care.water.beverage}
            </AppText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {beverages.map((b) => (
                <Chip key={b.id} label={beverageName(b.id, beverages)} selected={beverage === b.id} onPress={() => setBeverage(b.id)} />
              ))}
            </ScrollView>
          </View>
        </>
      )}
      <DateTimeFields
        date={date}
        time={time}
        onDateChange={setDate}
        onTimeChange={setTime}
        presets={presets}
        dateError={checked && !parsedDate ? t.badDate : undefined}
        timeError={checked ? (!parsedTime ? t.badTime : inFuture ? t.future : undefined) : undefined}
      />
      {existing ? <Button label={t.delete} variant="danger" onPress={() => setConfirm(true)} /> : null}
      <ConfirmDialog
        visible={confirm}
        title={t.deleteTitle}
        message={t.deleteMessage}
        confirmLabel={t.delete}
        destructive
        loading={deleting}
        onConfirm={remove}
        onCancel={() => setConfirm(false)}
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: spacing.sm },
  chips: { gap: spacing.sm, paddingRight: spacing.lg },
});
