/**
 * Daily-care data (fluid, medications, wellbeing, appointments, reminders,
 * home screen layout) and local notifications.
 *
 * Everything is stored in the medical database from AppDataProvider, so it is
 * encrypted in protected mode and kept only in memory in demo mode. Writes go
 * through the same queue as profile writes.
 */
import { router } from 'expo-router';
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
import { AppState } from 'react-native';

import { createAppointmentRepository } from '@/data/repositories/appointmentRepository';
import { createDashboardRepository } from '@/data/repositories/dashboardRepository';
import { createMedicationRepository } from '@/data/repositories/medicationRepository';
import { createReminderRepository } from '@/data/repositories/reminderRepository';
import { createWaterRepository } from '@/data/repositories/waterRepository';
import { createWellbeingRepository } from '@/data/repositories/wellbeingRepository';
import { addDays, toInstant, toLocalDate, toLocalTime, utcOffsetMinutes } from '@/domain/localDate';
import { buildNotificationPlan } from '@/domain/notificationPlan';
import type { WaterUndo } from '@/domain/water';
import { notificationTexts } from '@/i18n/notificationTexts';
import { clock } from '@/services/clock';
import type { NotificationPermission, NotificationScheduler } from '@/services/notifications/types';
import type {
  Appointment,
  AppointmentInput,
  BeverageType,
  DashboardPreferences,
  LocalDate,
  LocalTime,
  Medication,
  MedicationInput,
  MedicationLog,
  RecordedDoseStatus,
  ReminderSettings,
  WaterLog,
  WaterLogInput,
  WellbeingInput,
  WellbeingLog,
} from '@/types/care';

import { useAppData } from './AppDataProvider';

/** Medication marks kept in memory around today (for the home screen and reminders). */
const LOG_WINDOW_DAYS = 7;

export type SyncStatus = 'idle' | 'scheduled' | 'no-permission' | 'unsupported' | 'failed';

export interface NotificationState {
  supported: boolean;
  permission: NotificationPermission | null;
  status: SyncStatus;
  scheduledCount: number;
}

export interface CareData {
  today: LocalDate;
  beverages: BeverageType[];
  todayWater: WaterLog[];
  /** Changes on every fluid write; screens that query ranges refetch on it. */
  waterVersion: number;
  lastWaterAction: WaterUndo | null;
  medications: Medication[];
  medicationLogs: MedicationLog[];
  appointments: Appointment[];
  todayWellbeing: WellbeingLog[];
  wellbeingVersion: number;
  reminders: ReminderSettings;
  dashboard: DashboardPreferences;
  notifications: NotificationState;
  saveFailed: boolean;
}

export interface CareActions {
  now(): { date: LocalDate; time: LocalTime };
  addWater(input: Omit<WaterLogInput, 'date' | 'time'> & Partial<Pick<WaterLogInput, 'date' | 'time'>>): Promise<WaterLog>;
  updateWater(id: number, input: WaterLogInput): Promise<void>;
  deleteWater(id: number): Promise<void>;
  undoWater(): Promise<void>;
  dismissWaterUndo(): void;
  loadWater(from: LocalDate, to: LocalDate): Promise<WaterLog[]>;
  getWater(id: number): Promise<WaterLog | null>;
  firstWaterDate(): Promise<LocalDate | undefined>;
  saveMedication(input: MedicationInput, id?: number): Promise<Medication>;
  deleteMedication(id: number): Promise<void>;
  setDoseStatus(medicationId: number, date: LocalDate, time: LocalTime, status: RecordedDoseStatus | null): Promise<void>;
  loadMedicationLogs(from: LocalDate, to: LocalDate): Promise<MedicationLog[]>;
  saveWellbeing(input: Omit<WellbeingInput, 'date' | 'time'> & Partial<Pick<WellbeingInput, 'date' | 'time'>>, id?: number): Promise<void>;
  deleteWellbeing(id: number): Promise<void>;
  loadWellbeing(from: LocalDate, to: LocalDate): Promise<WellbeingLog[]>;
  /** Re-reads today's wellbeing after another section changed it (the symptom diary). */
  reloadWellbeing(): Promise<void>;
  saveAppointment(input: AppointmentInput, id?: number): Promise<Appointment>;
  deleteAppointment(id: number): Promise<void>;
  updateReminders(change: (settings: ReminderSettings) => ReminderSettings): Promise<void>;
  requestNotificationPermission(): Promise<NotificationPermission>;
  updateDashboard(change: (prefs: DashboardPreferences) => DashboardPreferences): Promise<void>;
}

type CareState = { status: 'loading' } | { status: 'error' } | ({ status: 'ready' } & CareData);

interface CareContextValue {
  state: CareState;
  actions: CareActions;
  retry(): void;
}

const CareContext = createContext<CareContextValue | null>(null);

interface CareProviderProps {
  children: ReactNode;
  notifications: NotificationScheduler;
}

function nowParts() {
  const now = clock.now();
  return { date: toLocalDate(now), time: toLocalTime(now) };
}

function stamp(date: LocalDate, time: LocalTime) {
  const instant = toInstant(date, time);
  return { loggedAt: instant.getTime(), utcOffsetMin: utcOffsetMinutes(instant) };
}

export function CareProvider({ children, notifications }: CareProviderProps) {
  const app = useAppData();
  const db = app.state.status === 'ready' ? app.state.medicalDb : null;
  const { runExclusive } = app;

  const repos = useMemo(
    () =>
      db
        ? {
            water: createWaterRepository(db),
            medications: createMedicationRepository(db),
            wellbeing: createWellbeingRepository(db),
            appointments: createAppointmentRepository(db),
            reminders: createReminderRepository(db),
            dashboard: createDashboardRepository(db),
          }
        : null,
    [db],
  );

  // The state belongs to one set of repositories (one database); after personal
  // data is deleted a new database comes and the old state is not shown.
  const [box, setBox] = useState<{ owner: unknown; value: CareState }>({ owner: null, value: { status: 'loading' } });
  const state = useMemo<CareState>(
    () => (repos && box.owner === repos ? box.value : { status: 'loading' }),
    [repos, box],
  );
  const [attempt, setAttempt] = useState(0);
  const dataRef = useRef<CareData | null>(null);
  const reposRef = useRef(repos);

  // The ref is updated synchronously, so code that runs right after a patch
  // (such as the notification sync) already sees the new data.
  const patch = useCallback((change: (data: CareData) => CareData) => {
    const data = dataRef.current;
    if (!data) return;
    const next = change(data);
    dataRef.current = next;
    const owner = reposRef.current;
    setBox((current) =>
      current.value.status !== 'ready' || current.owner !== owner ? current : { owner, value: { status: 'ready', ...next } },
    );
  }, []);

  /* ── Notifications ─────────────────────────────────────────────────── */

  const syncing = useRef<Promise<void> | null>(null);
  const syncAgain = useRef(false);

  const runSync = useCallback(async () => {
    const data = dataRef.current;
    if (!data) return;
    let status: SyncStatus;
    let count = 0;
    let permission: NotificationPermission | null = null;
    try {
      if (!notifications.supported) {
        status = 'unsupported';
      } else {
        permission = await notifications.getPermission();
        if (permission.state !== 'granted') {
          await notifications.cancelAll();
          status = 'no-permission';
        } else {
          const plan = buildNotificationPlan({
            settings: data.reminders,
            medications: data.medications,
            medicationLogs: data.medicationLogs,
            appointments: data.appointments,
            now: clock.now(),
            texts: notificationTexts,
          });
          await notifications.replaceAll(plan, { showDetails: data.reminders.showDetails });
          count = plan.length;
          status = 'scheduled';
        }
      }
    } catch {
      status = 'failed';
    }
    patch((d) => ({
      ...d,
      notifications: {
        supported: notifications.supported,
        permission: permission ?? d.notifications.permission,
        status,
        scheduledCount: count,
      },
    }));
  }, [notifications, patch]);

  /** Coalesces bursts of changes into at most one extra run. */
  const syncNotifications = useCallback(() => {
    if (syncing.current) {
      syncAgain.current = true;
      return syncing.current;
    }
    const loop = async () => {
      do {
        syncAgain.current = false;
        await runSync();
      } while (syncAgain.current);
    };
    syncing.current = loop().finally(() => {
      syncing.current = null;
    });
    return syncing.current;
  }, [runSync]);

  /* ── Loading ───────────────────────────────────────────────────────── */

  useEffect(() => {
    reposRef.current = repos;
    dataRef.current = null;
    if (!repos) return;
    let cancelled = false;
    (async () => {
      try {
        const { date: today } = nowParts();
        const [beverages, todayWater, medications, medicationLogs, appointments, todayWellbeing, reminders, dashboard] =
          await Promise.all([
            repos.water.beverages(),
            repos.water.inRange(today, today),
            repos.medications.list(),
            repos.medications.logsInRange(addDays(today, -LOG_WINDOW_DAYS), addDays(today, LOG_WINDOW_DAYS)),
            repos.appointments.list(),
            repos.wellbeing.inRange(today, today),
            repos.reminders.get(),
            repos.dashboard.get(),
          ]);
        if (cancelled) return;
        const data: CareData = {
          today,
          beverages,
          todayWater,
          waterVersion: 0,
          lastWaterAction: null,
          medications,
          medicationLogs,
          appointments,
          todayWellbeing,
          wellbeingVersion: 0,
          reminders,
          dashboard,
          notifications: { supported: notifications.supported, permission: null, status: 'idle', scheduledCount: 0 },
          saveFailed: false,
        };
        dataRef.current = data;
        setBox({ owner: repos, value: { status: 'ready', ...data } });
        void syncNotifications();
      } catch {
        if (!cancelled) setBox({ owner: repos, value: { status: 'error' } });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repos, attempt, notifications.supported, syncNotifications]);

  /** Reloads data that depends on "today" when the calendar day changes. */
  const refreshDay = useCallback(async () => {
    const r = reposRef.current;
    const data = dataRef.current;
    if (!r || !data) return;
    const { date } = nowParts();
    if (date !== data.today) {
      const [todayWater, medicationLogs, todayWellbeing] = await Promise.all([
        r.water.inRange(date, date),
        r.medications.logsInRange(addDays(date, -LOG_WINDOW_DAYS), addDays(date, LOG_WINDOW_DAYS)),
        r.wellbeing.inRange(date, date),
      ]);
      patch((d) => ({ ...d, today: date, todayWater, medicationLogs, todayWellbeing, lastWaterAction: null }));
    }
    await syncNotifications();
  }, [patch, syncNotifications]);

  // Day change while open, and coming back to the app (also re-checks the
  // notification permission, which the user may have revoked).
  const ready = state.status === 'ready';
  const today = ready ? state.today : null;
  useEffect(() => {
    if (!ready || !today) return;
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void refreshDay();
    });
    const midnight = toInstant(addDays(today, 1)).getTime() - clock.now().getTime();
    const timer = setTimeout(() => void refreshDay(), Math.max(1000, midnight + 1000));
    return () => {
      subscription.remove();
      clearTimeout(timer);
    };
  }, [ready, today, refreshDay]);

  useEffect(() => notifications.onOpen((url) => router.push(url as never)), [notifications]);

  /* ── Actions ───────────────────────────────────────────────────────── */

  const write = useCallback(
    async <T,>(task: (r: NonNullable<typeof repos>) => Promise<T>): Promise<T> => {
      const r = reposRef.current;
      if (!r) throw new Error('Storage is not ready.');
      try {
        const result = await runExclusive(() => task(r));
        patch((d) => (d.saveFailed ? { ...d, saveFailed: false } : d));
        return result;
      } catch (error) {
        patch((d) => ({ ...d, saveFailed: true }));
        throw error;
      }
    },
    [runExclusive, patch],
  );

  const reloadTodayWater = useCallback(
    async (lastWaterAction: WaterUndo | null) => {
      const r = reposRef.current;
      const data = dataRef.current;
      if (!r || !data) return;
      const todayWater = await r.water.inRange(data.today, data.today);
      patch((d) => ({ ...d, todayWater, waterVersion: d.waterVersion + 1, lastWaterAction }));
    },
    [patch],
  );

  const reloadMedications = useCallback(async () => {
    const r = reposRef.current;
    const data = dataRef.current;
    if (!r || !data) return;
    const [medications, medicationLogs] = await Promise.all([
      r.medications.list(),
      r.medications.logsInRange(addDays(data.today, -LOG_WINDOW_DAYS), addDays(data.today, LOG_WINDOW_DAYS)),
    ]);
    patch((d) => ({ ...d, medications, medicationLogs }));
    void syncNotifications();
  }, [patch, syncNotifications]);

  const actions = useMemo<CareActions>(
    () => ({
      now: nowParts,

      async addWater(input) {
        const current = nowParts();
        const entry = { ...input, date: input.date ?? current.date, time: input.time ?? current.time };
        const log = await write((r) => r.water.add({ ...entry, ...stamp(entry.date, entry.time) }));
        await reloadTodayWater({ kind: 'added', log });
        return log;
      },

      async updateWater(id, input) {
        const before = await write((r) => r.water.get(id));
        if (!before) return;
        const after = await write((r) => r.water.update(id, { ...input, ...stamp(input.date, input.time) }));
        await reloadTodayWater({ kind: 'updated', before, after });
      },

      async deleteWater(id) {
        const log = await write((r) => r.water.get(id));
        if (!log) return;
        await write((r) => r.water.remove(id));
        await reloadTodayWater({ kind: 'deleted', log });
      },

      async undoWater() {
        const last = dataRef.current?.lastWaterAction;
        if (!last) return;
        await write(async (r) => {
          if (last.kind === 'added') await r.water.remove(last.log.id);
          else if (last.kind === 'deleted') await r.water.restore(last.log);
          else await r.water.restore(last.before);
        });
        await reloadTodayWater(null);
      },

      dismissWaterUndo() {
        patch((d) => (d.lastWaterAction ? { ...d, lastWaterAction: null } : d));
      },

      loadWater: (from, to) => write((r) => r.water.inRange(from, to)),
      getWater: (id) => write((r) => r.water.get(id)),
      firstWaterDate: () => write((r) => r.water.firstDate()),

      async saveMedication(input, id) {
        const saved = await write((r) => r.medications.save(input, id));
        await reloadMedications();
        return saved;
      },

      async deleteMedication(id) {
        await write((r) => r.medications.remove(id));
        await reloadMedications();
      },

      async setDoseStatus(medicationId, date, time, status) {
        await write((r) => r.medications.setStatus(medicationId, date, time, status));
        await reloadMedications();
      },

      loadMedicationLogs: (from, to) => write((r) => r.medications.logsInRange(from, to)),

      async saveWellbeing(input, id) {
        const current = nowParts();
        const date = input.date ?? current.date;
        const time = input.time ?? current.time;
        await write((r) => r.wellbeing.save({ ...input, date, time, loggedAt: toInstant(date, time).getTime() }, id));
        const data = dataRef.current;
        const r = reposRef.current;
        if (!data || !r) return;
        const todayWellbeing = await r.wellbeing.inRange(data.today, data.today);
        patch((d) => ({ ...d, todayWellbeing, wellbeingVersion: d.wellbeingVersion + 1 }));
      },

      async deleteWellbeing(id) {
        await write((r) => r.wellbeing.remove(id));
        const data = dataRef.current;
        const r = reposRef.current;
        if (!data || !r) return;
        const todayWellbeing = await r.wellbeing.inRange(data.today, data.today);
        patch((d) => ({ ...d, todayWellbeing, wellbeingVersion: d.wellbeingVersion + 1 }));
      },

      loadWellbeing: (from, to) => write((r) => r.wellbeing.inRange(from, to)),

      async reloadWellbeing() {
        const data = dataRef.current;
        const r = reposRef.current;
        if (!data || !r) return;
        const todayWellbeing = await runExclusive(() => r.wellbeing.inRange(data.today, data.today));
        patch((d) => ({ ...d, todayWellbeing, wellbeingVersion: d.wellbeingVersion + 1 }));
      },

      async saveAppointment(input, id) {
        const saved = await write((r) => r.appointments.save(input, id));
        const appointments = await write((r) => r.appointments.list());
        patch((d) => ({ ...d, appointments }));
        void syncNotifications();
        return saved;
      },

      async deleteAppointment(id) {
        await write((r) => r.appointments.remove(id));
        const appointments = await write((r) => r.appointments.list());
        patch((d) => ({ ...d, appointments }));
        void syncNotifications();
      },

      async updateReminders(change) {
        const data = dataRef.current;
        if (!data) return;
        const next = change(data.reminders);
        patch((d) => ({ ...d, reminders: next }));
        await write((r) => r.reminders.save(next));
        await syncNotifications();
      },

      async requestNotificationPermission() {
        const permission = await notifications.requestPermission();
        patch((d) => ({ ...d, notifications: { ...d.notifications, permission } }));
        await syncNotifications();
        return permission;
      },

      async updateDashboard(change) {
        const data = dataRef.current;
        if (!data) return;
        const next = change(data.dashboard);
        patch((d) => ({ ...d, dashboard: next }));
        await write((r) => r.dashboard.save(next));
      },
    }),
    [write, reloadTodayWater, reloadMedications, patch, syncNotifications, notifications, runExclusive],
  );

  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  const value = useMemo(() => ({ state, actions, retry }), [state, actions, retry]);
  return <CareContext.Provider value={value}>{children}</CareContext.Provider>;
}

export function useCareState(): CareState {
  const context = useContext(CareContext);
  if (!context) throw new Error('useCareState must be used inside CareProvider.');
  return context.state;
}

export function useCareRetry(): () => void {
  const context = useContext(CareContext);
  if (!context) throw new Error('useCareRetry must be used inside CareProvider.');
  return context.retry;
}

/** Actions are available before the data is loaded (for other providers). */
export function useCareActions(): CareActions {
  const context = useContext(CareContext);
  if (!context) throw new Error('useCareActions must be used inside CareProvider.');
  return context.actions;
}

/** For screens rendered only when care data is ready. */
export function useCare(): CareData & CareActions {
  const context = useContext(CareContext);
  if (!context) throw new Error('useCare must be used inside CareProvider.');
  if (context.state.status !== 'ready') throw new Error('useCare requires loaded care data.');
  const { status: _status, ...data } = context.state;
  return { ...data, ...context.actions };
}
