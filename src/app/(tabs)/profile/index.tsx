import { router, type Href } from 'expo-router';
import {
  Bell,
  CircleUser,
  History,
  Info,
  LayoutDashboard,
  LayoutGrid,
  Lock,
  Stethoscope,
  Target,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { DemoModeNotice } from '@/components/DemoModeNotice';
import { List, ListItem, Screen, ScreenHeader, SectionTitle } from '@/components/ui';
import { profileSectionCounts } from '@/domain/profileSummary';
import { uk } from '@/i18n/uk';
import { useReadyData } from '@/providers/AppDataProvider';
import { colors, spacing } from '@/theme';

const icon = (node: (props: { size: number; color: string }) => ReactNode) => node({ size: 22, color: colors.primary });

export default function ProfileScreen() {
  const { profile } = useReadyData();
  const counts = profileSectionCounts(profile);
  const summary = (count: number) => (count === 0 ? uk.profile.notFilled : uk.profile.filled(count));
  const go = (href: Href) => () => router.push(href);

  return (
    <Screen>
      <ScreenHeader
        title={profile.personal.name ? uk.profile.greeting(profile.personal.name) : uk.tabs.profile}
        subtitle={uk.profile.subtitle}
      />
      <View style={styles.notice}>
        <DemoModeNotice />
      </View>

      <SectionTitle>{uk.profile.sectionData}</SectionTitle>
      <List>
        <ListItem
          title={uk.profile.personal}
          subtitle={summary(counts.personal)}
          icon={icon((p) => <CircleUser {...p} />)}
          onPress={go('/profile/personal')}
        />
        <ListItem
          title={uk.profile.history}
          subtitle={summary(counts.history)}
          icon={icon((p) => <History {...p} />)}
          onPress={go('/profile/history')}
        />
        <ListItem
          title={uk.profile.context}
          subtitle={summary(counts.context)}
          icon={icon((p) => <Stethoscope {...p} />)}
          onPress={go('/profile/context')}
        />
      </List>

      <SectionTitle>{uk.profile.sectionSettings}</SectionTitle>
      <List>
        <ListItem
          title={uk.profile.goals}
          subtitle={uk.profile.goalsCount(profile.preferences.goals.length)}
          icon={icon((p) => <Target {...p} />)}
          onPress={go('/profile/goals')}
        />
        <ListItem title={uk.profile.reminders} icon={icon((p) => <Bell {...p} />)} onPress={go('/profile/reminders')} />
        <ListItem
          title={uk.profile.homeCards}
          icon={icon((p) => <LayoutDashboard {...p} />)}
          onPress={go('/profile/home-cards')}
        />
        <ListItem title={uk.profile.privacy} icon={icon((p) => <Lock {...p} />)} onPress={go('/profile/privacy')} />
        <ListItem title={uk.profile.about} icon={icon((p) => <Info {...p} />)} onPress={go('/profile/about')} />
      </List>

      {__DEV__ ? (
        <>
          <SectionTitle>{uk.profile.sectionDeveloper}</SectionTitle>
          <List>
            <ListItem
              title={uk.profile.components}
              icon={icon((p) => <LayoutGrid {...p} />)}
              onPress={go('/profile/components')}
            />
          </List>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ notice: { gap: spacing.md } });
