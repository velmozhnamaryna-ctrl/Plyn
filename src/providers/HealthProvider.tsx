/**
 * «Моє здоров’я»: stones, measurements, examinations, laboratory results,
 * the symptom diary and procedures.
 *
 * Stored in the same medical database as everything else (encrypted in
 * protected mode, in memory in demo mode); writes go through the shared
 * queue. The data is small, so the whole section is reloaded after a write.
 * Wellbeing marks are shared with «Сьогодні» (one row per mark).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import {
  createExaminationRepository,
  createHealthPreferencesRepository,
  createProcedureRepository,
} from '@/data/repositories/healthRecordRepository';
import { createLabRepository } from '@/data/repositories/labRepository';
import { createStoneRepository } from '@/data/repositories/stoneRepository';
import { createSymptomRepository } from '@/data/repositories/symptomRepository';
import { createWellbeingRepository } from '@/data/repositories/wellbeingRepository';
import { toInstant, utcOffsetMinutes } from '@/domain/localDate';
import type { WellbeingLevel, WellbeingLog } from '@/types/care';
import type {
  Examination,
  ExaminationInput,
  LabIndicator,
  LabIndicatorInput,
  LabResult,
  LabResultInput,
  LinkCertainty,
  Procedure,
  ProcedureInput,
  Stone,
  StoneInput,
  StoneMeasurement,
  StoneMeasurementInput,
  SymptomEntry,
  SymptomEntryInput,
} from '@/types/health';

import { useAppData } from './AppDataProvider';
import { useCareActions, useCareState } from './CareProvider';

export interface HealthData {
  stones: Stone[];
  measurements: StoneMeasurement[];
  examinations: Examination[];
  indicators: LabIndicator[];
  labResults: LabResult[];
  symptoms: SymptomEntry[];
  procedures: Procedure[];
  /** All wellbeing marks (quick ones from «Сьогодні» and diary ones). */
  wellbeing: WellbeingLog[];
  /** The user confirmed entering only made-up data (see config/releaseGates). */
  testDataAcknowledged: boolean;
  saveFailed: boolean;
}

export interface HealthActions {
  acknowledgeTestData(): Promise<void>;
  saveStone(input: StoneInput, id?: number): Promise<number>;
  deleteStone(id: number): Promise<void>;
  saveMeasurement(input: StoneMeasurementInput, id?: number): Promise<number>;
  deleteMeasurement(id: number): Promise<void>;
  linkMeasurement(id: number, link: { stoneId: number; certainty: LinkCertainty } | null): Promise<void>;
  saveExamination(input: ExaminationInput, id?: number): Promise<number>;
  deleteExamination(id: number): Promise<void>;
  saveIndicator(input: LabIndicatorInput, id?: number): Promise<number>;
  deleteIndicator(id: number): Promise<void>;
  saveLabResult(input: LabResultInput, id?: number): Promise<number>;
  deleteLabResult(id: number): Promise<void>;
  saveSymptom(input: SymptomEntryInput & { wellbeing: WellbeingLevel | null }, id?: number): Promise<number>;
  deleteSymptom(id: number): Promise<void>;
  saveProcedure(input: ProcedureInput, id?: number): Promise<number>;
  deleteProcedure(id: number): Promise<void>;
}

type HealthState = { status: 'loading' } | { status: 'error' } | ({ status: 'ready' } & HealthData);

interface HealthContextValue {
  state: HealthState;
  actions: HealthActions;
  retry(): void;
}

const HealthContext = createContext<HealthContextValue | null>(null);

const ALL_DATES: [string, string] = ['0000-01-01', '9999-12-31'];

export function HealthProvider({ children }: { children: ReactNode }) {
  const app = useAppData();
  const db = app.state.status === 'ready' ? app.state.medicalDb : null;
  const { runExclusive } = app;
  const care = useCareState();
  const careActions = useCareActions();
  const wellbeingVersion = care.status === 'ready' ? care.wellbeingVersion : -1;

  const repos = useMemo(
    () =>
      db
        ? {
            stones: createStoneRepository(db),
            examinations: createExaminationRepository(db),
            labs: createLabRepository(db),
            symptoms: createSymptomRepository(db),
            procedures: createProcedureRepository(db),
            wellbeing: createWellbeingRepository(db),
            preferences: createHealthPreferencesRepository(db),
          }
        : null,
    [db],
  );

  const [box, setBox] = useState<{ owner: unknown; value: HealthState }>({ owner: null, value: { status: 'loading' } });
  const [attempt, setAttempt] = useState(0);
  const state = useMemo<HealthState>(() => (repos && box.owner === repos ? box.value : { status: 'loading' }), [repos, box]);

  /** Reads the whole section (small data) through the write queue. */
  const read = useCallback(
    async (r: NonNullable<typeof repos>): Promise<HealthState> => {
      const [stones, measurements, examinations, indicators, labResults, symptoms, procedures, wellbeing, acknowledgedAt] = await runExclusive(() =>
        Promise.all([
          r.stones.list(),
          r.stones.measurements(),
          r.examinations.list(),
          r.labs.indicators(),
          r.labs.results(),
          r.symptoms.list(),
          r.procedures.list(),
          r.wellbeing.inRange(...ALL_DATES),
          r.preferences.testDataAcknowledgedAt(),
        ]),
      );
      return {
        status: 'ready',
        stones,
        measurements,
        examinations,
        indicators,
        labResults,
        symptoms,
        procedures,
        wellbeing,
        testDataAcknowledged: acknowledgedAt !== undefined,
        saveFailed: false,
      };
    },
    [runExclusive],
  );

  // Initial load, retries, and wellbeing changes made on «Сьогодні».
  useEffect(() => {
    if (!repos) return;
    let cancelled = false;
    (async () => {
      try {
        const value = await read(repos);
        if (!cancelled) setBox({ owner: repos, value });
      } catch {
        if (!cancelled) setBox({ owner: repos, value: { status: 'error' } });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repos, read, attempt, wellbeingVersion]);

  const write = useCallback(
    async <T,>(task: (r: NonNullable<typeof repos>) => Promise<T>): Promise<T> => {
      if (!repos) throw new Error('Storage is not ready.');
      let result: T;
      try {
        result = await runExclusive(() => task(repos));
      } catch (error) {
        setBox((b) => (b.owner === repos && b.value.status === 'ready' ? { ...b, value: { ...b.value, saveFailed: true } } : b));
        throw error;
      }
      const value = await read(repos);
      setBox((b) => (b.owner === repos ? { owner: repos, value } : b));
      return result;
    },
    [repos, runExclusive, read],
  );

  const actions = useMemo<HealthActions>(
    () => ({
      acknowledgeTestData: () => write((r) => r.preferences.acknowledgeTestData()),
      saveStone: (input, id) => write((r) => r.stones.save(input, id)),
      deleteStone: (id) => write((r) => r.stones.remove(id)),
      saveMeasurement: (input, id) => write((r) => r.stones.saveMeasurement(input, id)),
      deleteMeasurement: (id) => write((r) => r.stones.removeMeasurement(id)),
      linkMeasurement: (id, link) => write((r) => r.stones.linkMeasurement(id, link)),
      saveExamination: (input, id) => write((r) => r.examinations.save(input, id)),
      deleteExamination: (id) => write((r) => r.examinations.remove(id)),
      saveIndicator: (input, id) => write((r) => r.labs.saveIndicator(input, id)),
      deleteIndicator: (id) => write((r) => r.labs.removeIndicator(id)),
      saveLabResult: (input, id) => write((r) => r.labs.saveResult(input, id)),
      deleteLabResult: (id) => write((r) => r.labs.removeResult(id)),
      async saveSymptom(input, id) {
        const { wellbeing, ...entry } = input;
        const instant = toInstant(entry.date, entry.time);
        const saved = await write((r) =>
          r.symptoms.save(
            {
              ...entry,
              loggedAt: instant.getTime(),
              utcOffsetMin: utcOffsetMinutes(instant),
              wellbeing: wellbeing ? { level: wellbeing } : null,
            },
            id,
          ),
        );
        // The wellbeing mark is also shown on «Сьогодні».
        await careActions.reloadWellbeing();
        return saved;
      },
      async deleteSymptom(id) {
        await write((r) => r.symptoms.remove(id));
        await careActions.reloadWellbeing();
      },
      saveProcedure: (input, id) => write((r) => r.procedures.save(input, id)),
      deleteProcedure: (id) => write((r) => r.procedures.remove(id)),
    }),
    [write, careActions],
  );

  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  const value = useMemo(() => ({ state, actions, retry }), [state, actions, retry]);
  return <HealthContext.Provider value={value}>{children}</HealthContext.Provider>;
}

export function useHealthState(): HealthState {
  const context = useContext(HealthContext);
  if (!context) throw new Error('useHealthState must be used inside HealthProvider.');
  return context.state;
}

export function useHealthRetry(): () => void {
  const context = useContext(HealthContext);
  if (!context) throw new Error('useHealthRetry must be used inside HealthProvider.');
  return context.retry;
}

/** For screens rendered only when the section is loaded. */
export function useHealth(): HealthData & HealthActions {
  const context = useContext(HealthContext);
  if (!context) throw new Error('useHealth must be used inside HealthProvider.');
  if (context.state.status !== 'ready') throw new Error('useHealth requires loaded health data.');
  const { status: _status, ...data } = context.state;
  return { ...data, ...context.actions };
}
