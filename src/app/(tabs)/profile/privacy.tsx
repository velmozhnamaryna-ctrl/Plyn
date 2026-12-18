import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Trash2 } from 'lucide-react-native';

import { DemoModeNotice } from '@/components/DemoModeNotice';
import { AppText, Button, Card, ConfirmDialog, ErrorMessage, Notice, Screen, SectionTitle } from '@/components/ui';
import { uk } from '@/i18n/uk';
import { useReadyData } from '@/providers/AppDataProvider';
import { colors, spacing } from '@/theme';

export default function PrivacyScreen() {
  const { storage, deletePersonalData } = useReadyData();
  const [dialogVisible, setDialogVisible] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [failed, setFailed] = useState(false);

  async function confirmDelete() {
    setDeleting(true);
    setFailed(false);
    try {
      // Storage reopens empty and the tabs layout returns to the welcome screen.
      await deletePersonalData();
    } catch {
      setFailed(true);
      setDeleting(false);
      setDialogVisible(false);
    }
  }

  return (
    <Screen edges={[]}>
      <SectionTitle>{uk.privacy.storageTitle}</SectionTitle>
      {storage.mode === 'protected' ? (
        <Notice tone="safe">{uk.privacy.protected}</Notice>
      ) : (
        <DemoModeNotice />
      )}

      <SectionTitle>{uk.privacy.principlesTitle}</SectionTitle>
      <Card style={styles.list}>
        {uk.privacy.principles.map((line) => (
          <View key={line} style={styles.bullet}>
            <View style={styles.dot} />
            <AppText variant="callout" style={styles.flex}>
              {line}
            </AppText>
          </View>
        ))}
      </Card>

      <SectionTitle>{uk.privacy.deleteTitle}</SectionTitle>
      <Card style={styles.list}>
        <AppText variant="callout">{uk.privacy.deleteDescription}</AppText>
        {failed ? <ErrorMessage message={uk.privacy.deleteError} /> : null}
        <Button
          label={uk.privacy.deleteButton}
          variant="danger"
          icon={<Trash2 size={18} color={colors.danger} />}
          onPress={() => setDialogVisible(true)}
        />
      </Card>

      <ConfirmDialog
        visible={dialogVisible}
        title={uk.privacy.deleteDialogTitle}
        message={uk.privacy.deleteDialogMessage}
        confirmLabel={uk.privacy.deleteConfirm}
        destructive
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDialogVisible(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  bullet: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary, marginTop: 8 },
  flex: { flex: 1 },
});
