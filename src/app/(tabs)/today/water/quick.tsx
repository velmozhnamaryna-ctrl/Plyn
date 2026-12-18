import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { beverageName } from '@/components/care/format';
import { FormScreen } from '@/components/profile/FormScreen';
import { AppText, Button, Chip, TextField } from '@/components/ui';
import { MAX_QUICK_VOLUMES, normalizeQuickVolumes } from '@/domain/water';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { spacing } from '@/theme';
import { DEFAULT_QUICK_VOLUMES } from '@/types/care';

const t = uk.care.water.quickScreen;

/** Own volumes for the quick-add buttons. */
export default function QuickVolumesScreen() {
  const { dashboard, beverages, updateDashboard } = useCare();
  const [values, setValues] = useState(() =>
    Array.from({ length: MAX_QUICK_VOLUMES }, (_, i) => (dashboard.quickVolumes[i] ? String(dashboard.quickVolumes[i]) : '')),
  );
  const [beverage, setBeverage] = useState(dashboard.defaultBeverage);
  const [checked, setChecked] = useState(false);

  const filled = values.map((v) => v.trim()).filter((v) => v !== '');
  const parsed = filled.every((v) => /^\d{1,4}$/.test(v)) ? normalizeQuickVolumes(filled.map(Number)) : null;

  async function save() {
    setChecked(true);
    if (!parsed) return false;
    await updateDashboard((d) => ({ ...d, quickVolumes: parsed, defaultBeverage: beverage }));
    return true;
  }

  return (
    <FormScreen onSave={save} description={t.description}>
      {values.map((value, i) => (
        <TextField
          key={i}
          label={t.field(i + 1)}
          value={value}
          onChangeText={(text) => setValues((list) => list.map((v, j) => (j === i ? text : v)))}
          keyboardType="number-pad"
          maxLength={4}
        />
      ))}
      {checked && !parsed ? (
        <AppText variant="caption" color="danger" accessibilityLiveRegion="polite">
          {t.error}
        </AppText>
      ) : null}
      <Button
        label={t.reset}
        variant="ghost"
        onPress={() => setValues(Array.from({ length: MAX_QUICK_VOLUMES }, (_, i) => (DEFAULT_QUICK_VOLUMES[i] ? String(DEFAULT_QUICK_VOLUMES[i]) : '')))}
      />
      <View>
        <AppText variant="label" style={styles.label}>
          {t.defaultBeverage}
        </AppText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {beverages.map((b) => (
            <Chip key={b.id} label={beverageName(b.id, beverages)} selected={beverage === b.id} onPress={() => setBeverage(b.id)} />
          ))}
        </ScrollView>
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: spacing.sm },
  chips: { gap: spacing.sm, paddingRight: spacing.lg },
});
