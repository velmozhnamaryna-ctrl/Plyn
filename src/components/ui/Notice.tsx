import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { FlaskConical, Info, ShieldCheck } from 'lucide-react-native';

import { colors, radii, spacing } from '@/theme';

import { AppText } from './AppText';

type Tone = 'info' | 'demo' | 'safe';

interface NoticeProps {
  title?: string;
  children: ReactNode;
  tone?: Tone;
}

const toneStyle = {
  info: { background: colors.accent, Icon: Info },
  demo: { background: colors.secondary, Icon: FlaskConical },
  safe: { background: colors.secondary, Icon: ShieldCheck },
} as const;

/** Calm informational block: disclaimers, demo mode, privacy status. */
export function Notice({ title, children, tone = 'info' }: NoticeProps) {
  const { background, Icon } = toneStyle[tone];
  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <Icon size={20} color={colors.text} />
      <View style={styles.texts}>
        {title ? <AppText variant="bodyStrong">{title}</AppText> : null}
        {typeof children === 'string' ? <AppText variant="callout">{children}</AppText> : children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
    padding: spacing.lg,
    borderRadius: radii.lg,
  },
  texts: {
    flex: 1,
    gap: spacing.xs,
  },
});
