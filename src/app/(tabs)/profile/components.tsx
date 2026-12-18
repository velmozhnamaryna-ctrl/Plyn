import { Redirect } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Leaf, Sprout } from 'lucide-react-native';

import {
  AppText,
  Button,
  Chip,
  ConfirmDialog,
  DemoBadge,
  EmptyState,
  ErrorMessage,
  List,
  ListItem,
  Screen,
  SectionTitle,
  TextField,
} from '@/components/ui';
import { uk } from '@/i18n/uk';
import { useAppData } from '@/providers/AppDataProvider';
import { colors, spacing } from '@/theme';

/**
 * Developer showcase of the shared components. Available only in development
 * builds. Everything here is demo content and nothing is saved, except the
 * explicit "show welcome again" action.
 */
export default function ComponentsDemoScreen() {
  if (!__DEV__) return <Redirect href="/profile" />;
  return <ComponentsDemo />;
}

function ComponentsDemo() {
  const { setOnboardingCompleted } = useAppData();
  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [notes, setNotes] = useState('');
  const [selectedChip, setSelectedChip] = useState(0);
  const [dialogVisible, setDialogVisible] = useState(false);
  const [resetting, setResetting] = useState(false);

  const nameError = nameTouched && name.trim().length === 0 ? uk.demo.requiredError : undefined;

  async function handleReset() {
    setResetting(true);
    try {
      await setOnboardingCompleted(false);
      setDialogVisible(false);
    } finally {
      setResetting(false);
    }
  }

  return (
    <Screen edges={[]}>
      <View style={styles.intro}>
        <DemoBadge />
        <AppText variant="callout" color="textMuted">
          {uk.demo.note}
        </AppText>
      </View>

      <SectionTitle>{uk.demo.buttons}</SectionTitle>
      <View style={styles.stack}>
        <Button label={uk.demo.primary} onPress={() => undefined} fullWidth />
        <Button label={uk.demo.secondary} variant="secondary" onPress={() => undefined} fullWidth />
        <Button label={uk.demo.ghost} variant="ghost" onPress={() => undefined} />
        <Button label={uk.demo.danger} variant="danger" onPress={() => undefined} />
        <Button label={uk.demo.loading} loading fullWidth />
        <Button label={uk.demo.disabled} disabled fullWidth />
      </View>

      <SectionTitle>{uk.demo.inputs}</SectionTitle>
      <View style={styles.stack}>
        <TextField
          label={uk.demo.nameLabel}
          hint={uk.demo.nameHint}
          error={nameError}
          value={name}
          onChangeText={setName}
          onBlur={() => setNameTouched(true)}
          autoComplete="off"
          returnKeyType="next"
        />
        <TextField label={uk.demo.notesLabel} value={notes} onChangeText={setNotes} multiline />
      </View>

      <SectionTitle>{uk.demo.chips}</SectionTitle>
      <View style={styles.chips}>
        {uk.demo.chipOptions.map((label, index) => (
          <Chip
            key={label}
            label={label}
            selected={selectedChip === index}
            onPress={() => setSelectedChip(index)}
          />
        ))}
      </View>

      <SectionTitle>{uk.demo.list}</SectionTitle>
      <List>
        {uk.demo.listItems.map((item, index) => (
          <ListItem
            key={item.title}
            title={item.title}
            subtitle={item.subtitle}
            icon={
              index === 0 ? (
                <Leaf size={22} color={colors.primary} />
              ) : (
                <Sprout size={22} color={colors.primary} />
              )
            }
            onPress={() => undefined}
          />
        ))}
      </List>

      <SectionTitle>{uk.demo.errors}</SectionTitle>
      <ErrorMessage
        title={uk.demo.errorTitle}
        message={uk.demo.errorMessage}
        retryLabel={uk.common.retry}
        onRetry={() => undefined}
      />

      <SectionTitle>{uk.demo.empty}</SectionTitle>
      <EmptyState title={uk.demo.emptyTitle} description={uk.demo.emptyDescription} />

      <SectionTitle>{uk.demo.dialog}</SectionTitle>
      <Button label={uk.demo.openDialog} variant="secondary" onPress={() => setDialogVisible(true)} />

      <ConfirmDialog
        visible={dialogVisible}
        title={uk.demo.dialogTitle}
        message={uk.demo.dialogMessage}
        confirmLabel={uk.demo.dialogConfirm}
        loading={resetting}
        onConfirm={handleReset}
        onCancel={() => setDialogVisible(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: {
    gap: spacing.sm,
  },
  stack: {
    gap: spacing.md,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
