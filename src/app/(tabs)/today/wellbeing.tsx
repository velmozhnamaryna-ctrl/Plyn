import { router } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { WellbeingCard } from '@/components/care/WellbeingCard';
import { DemoModeNotice } from '@/components/DemoModeNotice';
import { AppText, Button, Card, ConfirmDialog, Notice, Screen, SectionTitle } from '@/components/ui';
import { capitalize, formatLocalDateLong } from '@/domain/date';
import { addDays } from '@/domain/localDate';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { colors, spacing, touchTarget } from '@/theme';
import type { WellbeingLog } from '@/types/care';

const t = uk.care.wellbeing;

/**
 * Quick wellbeing notes of the last 30 days. The symptom diary in «Моє
 * здоров’я» shows the same records (and its own marks appear here).
 */
export default function WellbeingScreen() {
  const { today, loadWellbeing, deleteWellbeing, wellbeingVersion } = useCare();
  const [logs, setLogs] = useState<WellbeingLog[]>([]);
  const [toDelete, setToDelete] = useState<WellbeingLog | null>(null);

  useEffect(() => {
    let active = true;
    loadWellbeing(addDays(today, -29), today)
      .then((list) => active && setLogs([...list].reverse()))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [today, loadWellbeing, wellbeingVersion]);

  return (
    <Screen edges={[]}>
      <View style={styles.content}>
        <DemoModeNotice compact />
        <WellbeingCard />
        <Notice>{t.diaryLinked}</Notice>
        <Button label={t.openDiary} variant="secondary" onPress={() => router.push('/health/symptoms')} />
        <AppText variant="caption" color="textMuted">
          {t.noJudgement}
        </AppText>
        <SectionTitle>{t.history}</SectionTitle>
        <Card padded={false}>
          {logs.length === 0 ? (
            <View style={styles.row}>
              <AppText variant="callout" color="textMuted">
                {t.empty}
              </AppText>
            </View>
          ) : (
            logs.map((log, index) => (
              <View key={log.id} style={[styles.row, index > 0 && styles.separator]}>
                <View style={styles.flex}>
                  <AppText variant="caption" color="textMuted">
                    {`${capitalize(formatLocalDateLong(log.date))}, ${log.time}`}
                  </AppText>
                  <AppText variant="bodyStrong">{t.levels[log.level]}</AppText>
                  {log.note ? <AppText variant="callout">{log.note}</AppText> : null}
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t.deleteLabel(t.levels[log.level], log.time)}
                  onPress={() => setToDelete(log)}
                  hitSlop={4}
                  style={styles.iconButton}
                >
                  <Trash2 size={18} color={colors.textMuted} />
                </Pressable>
              </View>
            ))
          )}
        </Card>
      </View>
      <ConfirmDialog
        visible={toDelete !== null}
        title={t.delete}
        confirmLabel={t.delete}
        destructive
        onConfirm={() => {
          if (toDelete) deleteWellbeing(toDelete.id).catch(() => undefined);
          setToDelete(null);
        }}
        onCancel={() => setToDelete(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.lg },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  flex: { flex: 1, gap: spacing.xxs },
  iconButton: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
});
