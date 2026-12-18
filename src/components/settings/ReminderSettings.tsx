import { Linking, StyleSheet, View } from 'react-native';
import { useState } from 'react';

import { DemoModeNotice } from '@/components/DemoModeNotice';
import { AppText, Button, Card, Chip, ConfirmDialog, ErrorMessage, Notice, Screen, SectionTitle, TextField, ToggleRow } from '@/components/ui';
import { parseUserTime } from '@/domain/localDate';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { colors, spacing } from '@/theme';
import { HYDRATION_INTERVALS, type ReminderSettings as Settings } from '@/types/care';

const t = uk.care.reminders;
type Kind = 'hydration' | 'medications' | 'appointments';

/**
 * Notification settings. The purpose is explained before the system
 * permission dialog; each type can be switched off on its own.
 */
export function ReminderSettings() {
  const { reminders, notifications, updateReminders, requestNotificationPermission, saveFailed } = useCare();
  const [explainFor, setExplainFor] = useState<Kind | null>(null);
  const [hydrationStart, setHydrationStart] = useState(reminders.hydration.start);
  const [hydrationEnd, setHydrationEnd] = useState(reminders.hydration.end);
  const [quietStart, setQuietStart] = useState(reminders.quietHours.start);
  const [quietEnd, setQuietEnd] = useState(reminders.quietHours.end);
  const [timeError, setTimeError] = useState(false);

  const permission = notifications.permission;
  const anyEnabled = reminders.hydration.enabled || reminders.medications.enabled || reminders.appointments.enabled;

  const update = (change: (s: Settings) => Settings) => updateReminders(change).catch(() => undefined);

  function enable(kind: Kind, value: boolean) {
    if (value && notifications.supported && permission?.state !== 'granted' && permission?.canAskAgain !== false) {
      // Explain first; the system dialog comes only after «Дозволити».
      setExplainFor(kind);
      return;
    }
    void update((s) => ({ ...s, [kind]: { ...s[kind], enabled: value } }));
  }

  async function allow() {
    const kind = explainFor;
    setExplainFor(null);
    if (kind) await update((s) => ({ ...s, [kind]: { ...s[kind], enabled: true } }));
    await requestNotificationPermission().catch(() => undefined);
  }

  function saveTimes() {
    const hs = parseUserTime(hydrationStart);
    const he = parseUserTime(hydrationEnd);
    const qs = parseUserTime(quietStart);
    const qe = parseUserTime(quietEnd);
    if (!hs || !he || !qs || !qe) {
      setTimeError(true);
      return;
    }
    setTimeError(false);
    void update((s) => ({
      ...s,
      hydration: { ...s.hydration, start: hs, end: he },
      quietHours: { ...s.quietHours, start: qs, end: qe },
    }));
  }

  return (
    <Screen edges={[]}>
      <View style={styles.content}>
        <DemoModeNotice compact />
        <AppText variant="callout" color="textMuted">
          {t.intro}
        </AppText>
        {saveFailed ? <ErrorMessage message={uk.care.saveError} /> : null}

        {!notifications.supported ? (
          <Notice>{t.unsupported}</Notice>
        ) : permission && permission.state !== 'granted' && anyEnabled ? (
          <Notice title={t.noPermission}>
            <View style={styles.stack}>
              <AppText variant="callout">{permission.canAskAgain ? t.permissionMessage : t.denied}</AppText>
              {permission.canAskAgain ? (
                <Button label={t.askPermission} variant="secondary" onPress={() => requestNotificationPermission().catch(() => undefined)} />
              ) : (
                <Button label={t.openSettings} variant="secondary" onPress={() => Linking.openSettings().catch(() => undefined)} />
              )}
            </View>
          </Notice>
        ) : notifications.status === 'failed' ? (
          <ErrorMessage message={t.failed} />
        ) : notifications.status === 'scheduled' && anyEnabled ? (
          <AppText variant="caption" color="textMuted" accessibilityLiveRegion="polite">
            {t.scheduled(notifications.scheduledCount)}
          </AppText>
        ) : null}

        <Card padded={false}>
          <ToggleRow
            label={t.hydration}
            description={t.hydrationDescription}
            value={reminders.hydration.enabled}
            onValueChange={(v) => enable('hydration', v)}
          />
          <View style={styles.separator} />
          <ToggleRow
            label={t.medications}
            description={t.medicationsDescription}
            value={reminders.medications.enabled}
            onValueChange={(v) => enable('medications', v)}
          />
          <View style={styles.separator} />
          <ToggleRow
            label={t.appointments}
            description={t.appointmentsDescription}
            value={reminders.appointments.enabled}
            onValueChange={(v) => enable('appointments', v)}
          />
        </Card>

        <SectionTitle>{t.schedule}</SectionTitle>
        <Card style={styles.stack}>
          <AppText variant="bodyStrong">{t.hydration}</AppText>
          <View style={styles.row}>
            <View style={styles.field}>
              <TextField label={t.from} hint={uk.care.water.entryScreen.timeHint} value={hydrationStart} onChangeText={setHydrationStart} maxLength={5} />
            </View>
            <View style={styles.field}>
              <TextField label={t.to} hint={uk.care.water.entryScreen.timeHint} value={hydrationEnd} onChangeText={setHydrationEnd} maxLength={5} />
            </View>
          </View>
          <AppText variant="label">{t.interval}</AppText>
          <View style={styles.chips}>
            {HYDRATION_INTERVALS.map((minutes) => (
              <Chip
                key={minutes}
                label={t.intervals[minutes] ?? String(minutes)}
                selected={reminders.hydration.intervalMin === minutes}
                onPress={() => void update((s) => ({ ...s, hydration: { ...s.hydration, intervalMin: minutes } }))}
              />
            ))}
          </View>
        </Card>

        <Card style={styles.stack}>
          <View style={styles.flatToggle}>
            <ToggleRow
              label={t.quiet}
              description={t.quietDescription}
              value={reminders.quietHours.enabled}
              onValueChange={(v) => void update((s) => ({ ...s, quietHours: { ...s.quietHours, enabled: v } }))}
            />
          </View>
          <View style={styles.row}>
            <View style={styles.field}>
              <TextField label={t.from} hint={uk.care.water.entryScreen.timeHint} value={quietStart} onChangeText={setQuietStart} maxLength={5} />
            </View>
            <View style={styles.field}>
              <TextField label={t.to} hint={uk.care.water.entryScreen.timeHint} value={quietEnd} onChangeText={setQuietEnd} maxLength={5} />
            </View>
          </View>
        </Card>
        {timeError ? (
          <AppText variant="caption" color="danger" accessibilityLiveRegion="polite">
            {t.timeError}
          </AppText>
        ) : null}
        <Button label={t.saveTime} variant="secondary" onPress={saveTimes} />

        <Card padded={false}>
          <ToggleRow
            label={t.showDetails}
            description={t.showDetailsDescription}
            value={reminders.showDetails}
            onValueChange={(v) => void update((s) => ({ ...s, showDetails: v }))}
          />
        </Card>
      </View>

      <ConfirmDialog
        visible={explainFor !== null}
        title={t.permissionTitle}
        message={t.permissionMessage}
        confirmLabel={t.allow}
        cancelLabel={t.later}
        onConfirm={() => void allow()}
        onCancel={() => setExplainFor(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  stack: { gap: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  field: { flexGrow: 1, flexBasis: 120 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: spacing.lg },
  flatToggle: { marginHorizontal: -spacing.lg, marginTop: -spacing.lg },
});
