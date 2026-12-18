import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';

import { colors, spacing, touchTarget } from '@/theme';

import { AppText } from './AppText';
import { Card } from './Card';

interface ListProps {
  children: ReactNode;
}

/** Groups `ListItem`s into one card with separators. */
export function List({ children }: ListProps) {
  const items = Children.toArray(children);
  return (
    <Card padded={false}>
      {items.map((child, index) => (
        <Fragment key={index}>
          {index > 0 ? <View style={styles.separator} /> : null}
          {child}
        </Fragment>
      ))}
    </Card>
  );
}

interface ListItemProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  onPress?: () => void;
}

export function ListItem({ title, subtitle, icon, onPress }: ListItemProps) {
  const content = (
    <>
      {icon ? <View importantForAccessibility="no-hide-descendants">{icon}</View> : null}
      <View style={styles.texts}>
        <AppText variant="body">{title}</AppText>
        {subtitle ? (
          <AppText variant="caption" color="textMuted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {onPress ? <ChevronRight size={20} color={colors.textMuted} /> : null}
    </>
  );

  if (!onPress) {
    return (
      <View style={styles.row} accessible accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touchTarget + spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  texts: {
    flex: 1,
    gap: spacing.xxs,
  },
  pressed: {
    backgroundColor: colors.secondary,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginLeft: spacing.lg,
  },
});
