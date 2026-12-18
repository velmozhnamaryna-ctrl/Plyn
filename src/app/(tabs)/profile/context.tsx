import { useState } from 'react';

import { FormScreen } from '@/components/profile/FormScreen';
import { fieldError } from '@/components/profile/fieldError';
import { TextField } from '@/components/ui';
import { toInputValue } from '@/domain/format';
import { LIMITS, normalizeText, parseOptionalNumber } from '@/domain/validation';
import { uk } from '@/i18n/uk';
import { useReadyData } from '@/providers/AppDataProvider';

export default function MedicalContextScreen() {
  const { profile, updateProfile } = useReadyData();
  const initial = profile.context;
  const [comorbidities, setComorbidities] = useState(initial.comorbidities ?? '');
  const [restrictions, setRestrictions] = useState(initial.restrictions ?? '');
  const [doctor, setDoctor] = useState(initial.doctorRecommendations ?? '');
  const [fluid, setFluid] = useState(toInputValue(initial.fluidTargetMl));
  const [checked, setChecked] = useState(false);

  const parsedFluid = parseOptionalNumber(fluid, { ...LIMITS.fluidTargetMl, integer: true });

  async function save() {
    setChecked(true);
    if (!parsedFluid.ok) return false;
    await updateProfile((p) => ({
      ...p,
      context: {
        comorbidities: normalizeText(comorbidities),
        restrictions: normalizeText(restrictions),
        doctorRecommendations: normalizeText(doctor),
        fluidTargetMl: parsedFluid.value,
      },
    }));
    return true;
  }

  return (
    <FormScreen onSave={save} description={uk.app.doctorPriority}>
      <TextField
        label={uk.context.doctorRecommendations}
        hint={uk.context.doctorRecommendationsHint}
        value={doctor}
        onChangeText={setDoctor}
        multiline
        maxLength={2000}
      />
      <TextField
        label={uk.context.fluidTarget}
        hint={uk.context.fluidTargetHint}
        value={fluid}
        onChangeText={setFluid}
        keyboardType="number-pad"
        maxLength={5}
        error={checked ? fieldError(parsedFluid) : undefined}
      />
      <TextField
        label={uk.context.comorbidities}
        value={comorbidities}
        onChangeText={setComorbidities}
        multiline
        maxLength={2000}
      />
      <TextField
        label={uk.context.restrictions}
        hint={uk.context.restrictionsHint}
        value={restrictions}
        onChangeText={setRestrictions}
        multiline
        maxLength={2000}
      />
    </FormScreen>
  );
}
