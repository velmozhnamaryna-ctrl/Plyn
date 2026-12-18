import { StyleSheet, View } from 'react-native';

import { AppText, TextField } from '@/components/ui';
import { isSidedSite, zonesFor } from '@/domain/stones';
import { uk } from '@/i18n/uk';
import { spacing } from '@/theme';
import { BODY_SIDES, STONE_SITES, type StoneLocation } from '@/types/health';

import { ChipGroup } from './ChipGroup';

const h = uk.myHealth;
const f = h.stones.form;

/**
 * Side, organ and part as written in the report. Every part is optional;
 * the side and the part only apply to the kidney and the ureter.
 */
export function LocationFields({ value, onChange }: { value: StoneLocation; onChange: (next: StoneLocation) => void }) {
  const sided = isSidedSite(value.site);
  const zones = zonesFor(value.site);
  const toggleSite = (site: (typeof STONE_SITES)[number]) => {
    const next = value.site === site ? undefined : site;
    onChange({
      ...value,
      site: next,
      side: isSidedSite(next) ? value.side : undefined,
      zone: next && zonesFor(next).includes(value.zone as never) ? value.zone : undefined,
    });
  };
  return (
    <View style={styles.container}>
      <ChipGroup
        label={f.site}
        options={STONE_SITES.map((s) => ({ value: s, label: h.sites[s] }))}
        isSelected={(s) => s === value.site}
        onToggle={toggleSite}
      />
      {sided ? (
        <ChipGroup
          label={f.side}
          options={BODY_SIDES.map((s) => ({ value: s, label: h.side[s] }))}
          isSelected={(s) => s === value.side}
          onToggle={(s) => onChange({ ...value, side: value.side === s ? undefined : s })}
        />
      ) : value.site ? (
        <AppText variant="caption" color="textMuted">
          {f.zoneNotApplicable}
        </AppText>
      ) : null}
      {zones.length > 0 ? (
        <ChipGroup
          label={f.zone}
          options={zones.map((z) => ({ value: z, label: h.zones[z] }))}
          isSelected={(z) => z === value.zone}
          onToggle={(z) => onChange({ ...value, zone: value.zone === z ? undefined : z })}
        />
      ) : null}
      <TextField
        label={f.locationNote}
        hint={f.locationNoteHint}
        value={value.note ?? ''}
        onChangeText={(note) => onChange({ ...value, note })}
        maxLength={200}
      />
    </View>
  );
}

/** Up to three sizes in millimetres, as in the report. */
export function DimensionFields({
  values,
  onChange,
  error,
}: {
  values: string[];
  onChange: (next: string[]) => void;
  error?: string;
}) {
  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {values.map((v, i) => (
          <View key={i} style={styles.dimension}>
            <TextField
              label={f.dimension(i + 1)}
              value={v}
              onChangeText={(text) => onChange(values.map((old, j) => (j === i ? text : old)))}
              keyboardType="decimal-pad"
              maxLength={6}
            />
          </View>
        ))}
      </View>
      <AppText variant="caption" color={error ? 'danger' : 'textMuted'}>
        {error ?? f.dimensionHint}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  dimension: { flexGrow: 1, flexBasis: 90 },
});
