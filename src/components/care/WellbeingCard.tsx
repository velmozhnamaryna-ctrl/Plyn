import { router } from 'expo-router';
import { Smile } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, ChoiceList, Notice, TextField } from '@/components/ui';
import { normalizeText } from '@/domain/validation';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { colors, spacing } from '@/theme';
import { WELLBEING_LEVELS, type WellbeingLevel } from '@/types/care';

import { CardHeader } from './CardHeader';

const t = uk.care.wellbeing;

/**
 * One-tap daily wellbeing note. It is never scored or interpreted: no
 * diagnosis or conclusions about the kidneys are drawn from it.
 */
export function WellbeingCard() {
  const { todayWellbeing, saveWellbeing } = useCare();
  const latest = todayWellbeing[todayWellbeing.length - 1];
  const [choosing, setChoosing] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const showChoice = !latest || choosing;

  async function choose(level: WellbeingLevel) {
    setBusy(true);
    try {
      await saveWellbeing({ level });
      setChoosing(false);
    } catch {
      // saveFailed is shown on the screen.
    } finally {
      setBusy(false);
    }
  }

  async function saveNote() {
    if (!latest) return;
    setBusy(true);
    try {
      await saveWellbeing({ level: latest.level, note: normalizeText(note, 1000), date: latest.date, time: latest.time }, latest.id);
      setNoteOpen(false);
    } catch {
      // saveFailed is shown on the screen.
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={styles.card}>
      <CardHeader icon={<Smile size={20} color={colors.primary} />} title={t.title} />
      {showChoice ? (
        <View style={styles.stack}>
          <AppText variant="body">{t.question}</AppText>
          <ChoiceList
            label={t.question}
            mode="single"
            options={WELLBEING_LEVELS.map((level) => ({ value: level, label: t.levels[level] }))}
            isSelected={() => false}
            onToggle={(level) => {
              if (!busy) void choose(level);
            }}
          />
        </View>
      ) : latest ? (
        <View style={styles.stack}>
          <AppText variant="body">{t.recorded(t.levels[latest.level], latest.time)}</AppText>
          {latest.note ? (
            <AppText variant="callout" color="textMuted">
              {latest.note}
            </AppText>
          ) : null}
          {latest.level === 'bad' ? <Notice>{t.supportBad}</Notice> : null}
          {noteOpen ? (
            <View style={styles.stack}>
              <TextField label={t.note} hint={t.noteHint} value={note} onChangeText={setNote} multiline />
              <Button label={t.saveNote} onPress={saveNote} loading={busy} />
            </View>
          ) : (
            <View style={styles.actions}>
              <Button
                label={t.addNote}
                variant="secondary"
                onPress={() => {
                  setNote(latest.note ?? '');
                  setNoteOpen(true);
                }}
              />
              <Button label={t.change} variant="ghost" onPress={() => setChoosing(true)} />
            </View>
          )}
        </View>
      ) : null}
      <Button label={t.diary} variant="ghost" onPress={() => router.push('/today/wellbeing')} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  stack: { gap: spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
