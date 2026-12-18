import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import type { SqlExecutor } from '@/data/db/executor';
import { createProfileRepository, type ProfileRepository } from '@/data/repositories/profileRepository';
import { createSettingsRepository, type SettingsRepository } from '@/data/repositories/settingsRepository';
import {
  destroyMedicalStore,
  MedicalStoreUnreadableError,
  openMedicalStore,
  type MedicalStore,
  type MedicalStoreDeps,
} from '@/data/secure/medicalStore';
import type { DemoReason, MedicalStorageMode } from '@/types/medical';
import type { MedicalProfile, OnboardingStep } from '@/types/profile';
import type { AppSettings } from '@/types/settings';

export interface StorageInfo {
  mode: MedicalStorageMode;
  demoReason?: DemoReason;
}

export interface ReadyState {
  status: 'ready';
  settings: AppSettings;
  profile: MedicalProfile;
  onboardingStep: OnboardingStep | undefined;
  storage: StorageInfo;
  /** The last profile change could not be written. */
  saveFailed: boolean;
  /**
   * The medical database (encrypted, or in memory in demo mode) for the
   * daily-care data. A new object after personal data is deleted.
   */
  medicalDb: SqlExecutor;
}

export type AppDataState =
  | { status: 'loading' }
  | { status: 'error'; reason: 'app' | 'medical-unreadable' }
  | ReadyState;

export interface AppDataContextValue {
  state: AppDataState;
  retry: () => void;
  setOnboardingCompleted: (completed: boolean) => Promise<void>;
  /** Applies a change to the profile and saves it. Writes are serialized. */
  updateProfile: (change: (profile: MedicalProfile) => MedicalProfile) => Promise<void>;
  setOnboardingStep: (step: OnboardingStep) => Promise<void>;
  finishOnboarding: () => Promise<void>;
  /** Deletes the medical database, its key and onboarding status. */
  deletePersonalData: () => Promise<void>;
  /** Runs a database task after all pending writes (one shared queue). */
  runExclusive: <T>(task: () => Promise<T>) => Promise<T>;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

interface AppDataProviderProps {
  children: ReactNode;
  openDatabase: () => Promise<SqlExecutor>;
  medicalDeps: MedicalStoreDeps;
  /** Called right after personal data is deleted, e.g. to cancel scheduled notifications. */
  onPersonalDataDeleted?: () => Promise<void>;
}

interface Resources {
  appDb: SqlExecutor;
  settings: SettingsRepository;
  store: MedicalStore | null;
  profiles: ProfileRepository | null;
}

export function AppDataProvider({ children, openDatabase, medicalDeps, onPersonalDataDeleted }: AppDataProviderProps) {
  const [state, setState] = useState<AppDataState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const resources = useRef<Resources | null>(null);
  const writeQueue = useRef<Promise<unknown>>(Promise.resolve());
  /** Latest profile, so rapid consecutive changes build on each other. */
  const profileRef = useRef<MedicalProfile | null>(null);

  useEffect(() => {
    let cancelled = false;
    let opened: Resources | null = null;

    (async () => {
      let appDb: SqlExecutor;
      try {
        appDb = await openDatabase();
      } catch {
        if (!cancelled) setState({ status: 'error', reason: 'app' });
        return;
      }
      const settings = createSettingsRepository(appDb);
      opened = { appDb, settings, store: null, profiles: null };
      try {
        const store = await openMedicalStore(medicalDeps);
        opened.store = store;
        opened.profiles = createProfileRepository(store.db);
        const [appSettings, profile, onboardingStep] = await Promise.all([
          settings.getAll(),
          opened.profiles.get(),
          opened.profiles.getOnboardingStep(),
        ]);
        if (cancelled) return;
        resources.current = opened;
        profileRef.current = profile;
        setState({
          status: 'ready',
          settings: appSettings,
          profile,
          onboardingStep,
          storage: { mode: store.mode, demoReason: store.demoReason },
          saveFailed: false,
          medicalDb: store.db,
        });
      } catch (error) {
        if (cancelled) return;
        resources.current = opened;
        setState({
          status: 'error',
          reason: error instanceof MedicalStoreUnreadableError ? 'medical-unreadable' : 'app',
        });
      }
    })();

    return () => {
      cancelled = true;
      resources.current = null;
      profileRef.current = null;
      opened?.store?.db.closeAsync().catch(() => undefined);
      opened?.appDb.closeAsync().catch(() => undefined);
    };
  }, [openDatabase, medicalDeps, attempt]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((value) => value + 1);
  }, []);

  const enqueue = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const run = writeQueue.current.then(task, task);
    writeQueue.current = run.catch(() => undefined);
    return run;
  }, []);

  const patchReady = useCallback((patch: (ready: ReadyState) => ReadyState) => {
    setState((current) => (current.status === 'ready' ? patch(current) : current));
  }, []);

  const requireResources = () => {
    const current = resources.current;
    if (!current) throw new Error('Storage is not ready.');
    return current;
  };

  const setOnboardingCompleted = useCallback(
    async (completed: boolean) => {
      await enqueue(() => requireResources().settings.set('onboardingCompleted', completed));
      patchReady((ready) => ({ ...ready, settings: { ...ready.settings, onboardingCompleted: completed } }));
    },
    [enqueue, patchReady],
  );

  const updateProfile = useCallback(
    async (change: (profile: MedicalProfile) => MedicalProfile) => {
      const current = profileRef.current;
      if (!current || !resources.current?.profiles) throw new Error('Storage is not ready.');
      const next = change(current);
      profileRef.current = next;
      patchReady((ready) => ({ ...ready, profile: next, saveFailed: false }));
      try {
        await enqueue(() => requireResources().profiles!.save(next));
      } catch (error) {
        patchReady((ready) => ({ ...ready, saveFailed: true }));
        throw error;
      }
    },
    [enqueue, patchReady],
  );

  const setOnboardingStep = useCallback(
    async (step: OnboardingStep) => {
      patchReady((ready) => ({ ...ready, onboardingStep: step }));
      await enqueue(() => requireResources().profiles!.setOnboardingStep(step));
    },
    [enqueue, patchReady],
  );

  const finishOnboarding = useCallback(async () => {
    await enqueue(async () => {
      const { profiles, settings } = requireResources();
      await profiles!.clearOnboardingStep();
      await settings.set('onboardingCompleted', true);
    });
    patchReady((ready) => ({
      ...ready,
      onboardingStep: undefined,
      settings: { ...ready.settings, onboardingCompleted: true },
    }));
  }, [enqueue, patchReady]);

  const deletePersonalData = useCallback(async () => {
    await enqueue(async () => {
      const current = requireResources();
      await destroyMedicalStore(medicalDeps, current.store);
      current.store = null;
      current.profiles = null;
      await current.settings.set('onboardingCompleted', false);
      // Reminders could reveal deleted data: cancel them at once.
      await onPersonalDataDeleted?.().catch(() => undefined);
    });
    // Reopen everything: a fresh key and an empty database.
    retry();
  }, [enqueue, medicalDeps, retry, onPersonalDataDeleted]);

  const value = useMemo(
    () => ({
      state,
      retry,
      setOnboardingCompleted,
      updateProfile,
      setOnboardingStep,
      finishOnboarding,
      deletePersonalData,
      runExclusive: enqueue,
    }),
    [state, retry, setOnboardingCompleted, updateProfile, setOnboardingStep, finishOnboarding, deletePersonalData, enqueue],
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppDataContextValue {
  const context = useContext(AppDataContext);
  if (!context) throw new Error('useAppData must be used inside AppDataProvider.');
  return context;
}

/** Shortcut for screens that render only when storage is ready. */
export function useReadyData(): ReadyState & Omit<AppDataContextValue, 'state'> {
  const { state, ...actions } = useAppData();
  if (state.status !== 'ready') throw new Error('useReadyData requires ready storage.');
  return { ...state, ...actions };
}
