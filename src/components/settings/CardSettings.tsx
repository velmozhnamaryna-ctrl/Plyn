import { ArrowDown, ArrowUp } from 'lucide-react-native';
import { Fragment, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Screen, ToggleRow } from '@/components/ui';
import { buildPersonalization, moveCard } from '@/domain/personalization';
import { uk } from '@/i18n/uk';
import { useReadyData } from '@/providers/AppDataProvider';
import { useCare } from '@/providers/CareProvider';
import { colors, spacing, touchTarget } from '@/theme';
import type { HomeCardId } from '@/types/care';

const t = uk.care.cardsScreen;

/** Show, hide and reorder the cards of «Сьогодні». Buttons instead of drag, so it works with screen readers. */
export function CardSettings() {
  const { profile } = useReadyData();
  const { dashboard, updateDashboard } = useCare();
  const personalization = useMemo(() => buildPersonalization(profile, dashboard), [profile, dashboard]);
  const cards = personalization.cards;
  const movable = cards.filter((c) => !c.pinned).map((c) => c.id);

  const update = (change: Parameters<typeof updateDashboard>[0]) => updateDashboard(change).catch(() => undefined);
  const move = (id: HomeCardId, direction: -1 | 1) =>
    update((d) => ({ ...d, cardOrder: moveCard(movable, id, direction) }));
  const setVisible = (id: HomeCardId, visible: boolean) =>
    update((d) => ({ ...d, cardVisibility: { ...d.cardVisibility, [id]: visible } }));

  return (
    <Screen edges={[]}>
      <View style={styles.content}>
        <AppText variant="callout" color="textMuted">
          {t.description}
        </AppText>
        <Card padded={false}>
          {cards.map((card, index) => {
            const title = uk.care.cards[card.id].title;
            const position = movable.indexOf(card.id);
            return (
              <Fragment key={card.id}>
                {index > 0 ? <View style={styles.separator} /> : null}
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <ToggleRow
                      label={title}
                      description={card.pinned ? t.pinned : card.relevant ? undefined : t.notRelevant}
                      value={card.visible}
                      disabled={card.id === 'doctor-recommendations' && !personalization.hasDoctorRecommendations}
                      onValueChange={(visible) => setVisible(card.id, visible)}
                    />
                  </View>
                  {!card.pinned ? (
                    <View style={styles.moves}>
                      <MoveButton label={t.moveUp(title)} up disabled={position <= 0} onPress={() => move(card.id, -1)} />
                      <MoveButton
                        label={t.moveDown(title)}
                        disabled={position === movable.length - 1}
                        onPress={() => move(card.id, 1)}
                      />
                    </View>
                  ) : null}
                </View>
              </Fragment>
            );
          })}
        </Card>
        {dashboard.cardOrder ? (
          <Button label={t.resetOrder} variant="ghost" onPress={() => update((d) => ({ ...d, cardOrder: undefined }))} />
        ) : null}
      </View>
    </Screen>
  );
}

function MoveButton({ label, up, disabled, onPress }: { label: string; up?: boolean; disabled: boolean; onPress: () => void }) {
  const Icon = up ? ArrowUp : ArrowDown;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.move, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Icon size={18} color={colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: spacing.sm },
  flex: { flex: 1 },
  moves: { flexDirection: 'row' },
  move: { width: touchTarget - 4, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.3 },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: spacing.lg },
});
