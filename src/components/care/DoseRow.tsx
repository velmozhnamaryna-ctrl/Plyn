import { Check, Circle, Clock, X } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { ANY_TIME, type DoseOccurrence } from '@/domain/medications';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { colors, radii, spacing } from '@/theme';
import type { DoseStatus } from '@/types/care';

import { doseText } from './format';

const t = uk.care.medications;

const STATUS_ICON: Record<DoseStatus, typeof Check> = { planned: Clock, taken: Check, skipped: X, unmarked: Circle };

/**
 * One scheduled dose with its status. Marks can always be corrected or
 * cleared; nothing here suggests what to do about a missed dose.
 */
export function DoseRow({ dose }: { dose: DoseOccurrence }) {
  const { setDoseStatus } = useCare();
  const [busy, setBusy] = useState(false);
  const { medication, time, status, date } = dose;
  const timeLabel = time ?? t.noTime;
  const Icon = STATUS_ICON[status];
  const recorded = status === 'taken' || status === 'skipped';

  async function mark(next: 'taken' | 'skipped' | null) {
    setBusy(true);
    try {
      await setDoseStatus(medication.id, date, time ?? ANY_TIME, next);
    } catch {
      // saveFailed is shown on the screen.
    } finally {
      setBusy(false);
    }
  }

  const dose_ = doseText(medication);
  return (
    <View style={styles.row}>
      <View
        style={styles.info}
        accessible
        accessibilityLabel={t.doseLabel(dose_ ? `${medication.name}, ${dose_}` : medication.name, timeLabel, t.status[status])}
      >
        <View style={[styles.badge, recorded && styles.badgeRecorded]}>
          <Icon size={16} color={recorded ? colors.onPrimary : colors.primary} />
        </View>
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{medication.name}</AppText>
          <AppText variant="caption" color="textMuted">
            {[timeLabel, dose_, t.status[status]].filter(Boolean).join(' · ')}
          </AppText>
        </View>
      </View>
      <View style={styles.actions}>
        {recorded ? (
          <Button
            label={t.clearMark}
            accessibilityLabel={t.clearMarkLabel(medication.name, timeLabel)}
            variant="ghost"
            disabled={busy}
            onPress={() => mark(null)}
          />
        ) : null}
        {status !== 'taken' ? (
          <Button
            label={t.markTaken}
            accessibilityLabel={t.markTakenLabel(medication.name, timeLabel)}
            variant={status === 'skipped' ? 'ghost' : 'secondary'}
            disabled={busy}
            onPress={() => mark('taken')}
          />
        ) : null}
        {status !== 'skipped' ? (
          <Button
            label={t.markSkipped}
            accessibilityLabel={t.markSkippedLabel(medication.name, timeLabel)}
            variant="ghost"
            disabled={busy}
            onPress={() => mark('skipped')}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.sm, paddingVertical: spacing.sm },
  info: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  badge: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRecorded: { backgroundColor: colors.primary },
  flex: { flex: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, justifyContent: 'flex-end' },
});
