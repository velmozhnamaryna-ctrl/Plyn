import { router, type Href } from 'expo-router';
import { Activity, ChevronRight, ClipboardList, FlaskConical, Gem, Pill, ScanLine } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { appointmentWhat, appointmentWhen } from '@/components/care/format';
import { DemoModeNotice } from '@/components/DemoModeNotice';
import { EmergencyCard } from '@/components/health/EmergencyCard';
import { dateText, labValueText, painText, locationText, stoneTitle } from '@/components/health/format';
import { RecordList, type RecordItem } from '@/components/health/RecordList';
import { AppText, Button, Card, EmptyState, ErrorMessage, Notice, Screen, ScreenHeader, SectionTitle } from '@/components/ui';
import { splitAppointments } from '@/domain/appointments';
import { isHealthAppointment, recentRecords, type RecentRecord } from '@/domain/healthRecords';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { useHealth } from '@/providers/HealthProvider';
import { colors, spacing, touchTarget } from '@/theme';

const h = uk.myHealth;

const SECTIONS = [
  { key: 'stones', href: '/health/stones', Icon: Gem },
  { key: 'examinations', href: '/health/examinations', Icon: ScanLine },
  { key: 'labs', href: '/health/labs', Icon: FlaskConical },
  { key: 'symptoms', href: '/health/symptoms', Icon: Activity },
  { key: 'treatment', href: '/health/treatment', Icon: Pill },
] as const satisfies readonly { key: keyof typeof h.sections; href: Href; Icon: typeof Gem }[];

/** «Моє здоров’я»: sections, nearest examinations, the newest records. */
export default function HealthHomeScreen() {
  const health = useHealth();
  const { appointments, today, now } = useCare();
  const { upcoming } = splitAppointments(appointments, { ...now(), date: today });
  const nextExams = upcoming.filter(isHealthAppointment).slice(0, 3);
  const recent = recentRecords(health);
  const isEmpty = recent.length === 0;

  return (
    <Screen>
      <ScreenHeader title={h.title} subtitle={h.intro} />
      <View style={styles.stack}>
        <DemoModeNotice compact />
        {health.saveFailed ? <ErrorMessage message={uk.care.saveError} /> : null}

        <Card padded={false}>
          {SECTIONS.map(({ key, href, Icon }, index) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={h.sections[key].title}
              accessibilityHint={h.sections[key].description}
              onPress={() => router.push(href)}
              style={({ pressed }) => [styles.section, index > 0 && styles.separator, pressed && styles.pressed]}
            >
              <View style={styles.icon} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <Icon size={20} color={colors.primary} />
              </View>
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{h.sections[key].title}</AppText>
                <AppText variant="caption" color="textMuted">
                  {h.sections[key].description}
                </AppText>
              </View>
              <ChevronRight size={18} color={colors.textMuted} />
            </Pressable>
          ))}
        </Card>

        <EmergencyCard />

        <SectionTitle>{h.home.upcoming}</SectionTitle>
        {nextExams.length === 0 ? (
          <AppText variant="callout" color="textMuted">
            {h.home.noUpcoming}
          </AppText>
        ) : (
          <RecordList
            items={nextExams.map((a) => ({
              key: `a${a.id}`,
              overline: appointmentWhen(a, today),
              title: appointmentWhat(a),
              lines: [a.location],
              onPress: () => router.push({ pathname: '/today/appointments/edit', params: { id: String(a.id) } }),
            }))}
          />
        )}
        <Button label={h.home.planVisit} variant="ghost" onPress={() => router.push('/today/appointments/edit')} />

        <SectionTitle>{h.home.recent}</SectionTitle>
        {isEmpty ? (
          <EmptyState
            title={h.home.emptyTitle}
            description={h.home.emptyDescription}
            icon={<ClipboardList size={32} color={colors.primary} strokeWidth={1.75} />}
          />
        ) : (
          <RecordList items={recent.map((r) => recentItem(r, health))} />
        )}

        <Button
          label={h.home.summary}
          variant="secondary"
          icon={<ClipboardList size={18} color={colors.primary} />}
          onPress={() => router.push('/health/summary')}
        />
        <Notice>{h.dataNote}</Notice>
      </View>
    </Screen>
  );
}

function recentItem(record: RecentRecord, health: ReturnType<typeof useHealth>): RecordItem {
  const kind = h.home.recentKinds[record.kind];
  switch (record.kind) {
    case 'stone':
      return {
        key: 'stone',
        overline: kind,
        title: stoneTitle(record.stone, health.stones),
        lines: [locationText(record.stone.location), h.statuses[record.stone.status]],
        onPress: () => router.push({ pathname: '/health/stones/[id]', params: { id: String(record.stone.id) } }),
      };
    case 'examination':
      return {
        key: 'examination',
        overline: `${kind} · ${dateText(record.date)}`,
        title: h.examinations.kinds[record.examination.kind],
        lines: [record.examination.facility],
        onPress: () => router.push({ pathname: '/health/examinations/[id]', params: { id: String(record.examination.id) } }),
      };
    case 'lab': {
      const indicator = health.indicators.find((i) => i.id === record.result.indicatorId);
      return {
        key: 'lab',
        overline: `${kind} · ${dateText(record.date)}`,
        title: indicator?.name ?? kind,
        lines: [labValueText(record.result)],
        onPress: () => router.push({ pathname: '/health/labs/[id]', params: { id: String(record.result.indicatorId) } }),
      };
    }
    case 'symptom':
      return {
        key: 'symptom',
        overline: `${kind} · ${dateText(record.date)}, ${record.entry.time}`,
        title: painText(record.entry),
        onPress: () => router.push({ pathname: '/health/symptoms/edit', params: { id: String(record.entry.id) } }),
      };
    case 'procedure':
      return {
        key: 'procedure',
        overline: `${kind} · ${dateText(record.date)}`,
        title: h.treatment.kinds[record.procedure.kind],
        lines: [record.procedure.kindNote],
        onPress: () => router.push({ pathname: '/health/treatment/procedure', params: { id: String(record.procedure.id) } }),
      };
  }
}

const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
  section: {
    minHeight: touchTarget + spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  pressed: { backgroundColor: colors.secondary },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1, gap: spacing.xxs },
});
