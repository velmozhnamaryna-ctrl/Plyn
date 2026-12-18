/**
 * Fluid tracking. The app only counts what the user logged. It never sets a
 * medical target: progress is shown only for a target the user entered as
 * agreed with a doctor, and it is capped at 100 % so going beyond the target
 * is never rewarded.
 */
import type { LocalDate, WaterLog } from '@/types/care';

import { dateRange } from './localDate';

/** Typo guards only, not medical limits. */
export const WATER_LIMITS = {
  entry: { min: 1, max: 3000 },
  quickVolume: { min: 10, max: 2000 },
} as const;

export const MAX_QUICK_VOLUMES = 4;

export function isNoFluidMark(log: Pick<WaterLog, 'volumeMl' | 'beverageId'>): boolean {
  return log.volumeMl === 0 && log.beverageId === null;
}

export function totalMl(logs: readonly Pick<WaterLog, 'volumeMl'>[]): number {
  return logs.reduce((sum, log) => sum + log.volumeMl, 0);
}

export interface WaterProgress {
  /** 0–100, never above 100. */
  percent: number;
  reached: boolean;
  /** 0–1 fill level for the drop. */
  fill: number;
}

/** `null` without a doctor-agreed target: then the app only counts. */
export function waterProgress(total: number, targetMl: number | undefined): WaterProgress | null {
  if (targetMl === undefined || targetMl <= 0) return null;
  const ratio = Math.max(0, total / targetMl);
  return {
    percent: Math.min(100, Math.floor(ratio * 100)),
    reached: ratio >= 1,
    fill: Math.min(1, ratio),
  };
}

export interface WaterDay {
  date: LocalDate;
  /** `null` = no records that day (unknown), `0` = recorded "no fluid". */
  totalMl: number | null;
  entries: WaterLog[];
}

export interface WaterPeriodSummary {
  days: WaterDay[];
  /** Days with at least one record (including "no fluid" marks). */
  recordedDays: number;
  totalMl: number;
  /** Average over recorded days only; `null` when nothing was recorded. */
  averageMl: number | null;
  maxDayMl: number;
}

export function summarizeWater(logs: readonly WaterLog[], from: LocalDate, to: LocalDate): WaterPeriodSummary {
  const byDate = new Map<LocalDate, WaterLog[]>();
  for (const log of logs) {
    if (log.date < from || log.date > to) continue;
    const list = byDate.get(log.date) ?? [];
    list.push(log);
    byDate.set(log.date, list);
  }
  const days = dateRange(from, to).map((date): WaterDay => {
    const entries = sortEntries(byDate.get(date) ?? []);
    return { date, entries, totalMl: entries.length === 0 ? null : totalMl(entries) };
  });
  const recorded = days.filter((d) => d.totalMl !== null);
  const total = recorded.reduce((sum, d) => sum + (d.totalMl ?? 0), 0);
  return {
    days,
    recordedDays: recorded.length,
    totalMl: total,
    averageMl: recorded.length === 0 ? null : Math.round(total / recorded.length),
    maxDayMl: recorded.reduce((max, d) => Math.max(max, d.totalMl ?? 0), 0),
  };
}

/** Chronological within the day (by wall-clock time, then by entry order). */
export function sortEntries<T extends Pick<WaterLog, 'time' | 'id'>>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => a.time.localeCompare(b.time) || a.id - b.id);
}

/** Validates and normalizes a list of quick-add volumes. */
export function normalizeQuickVolumes(values: readonly number[]): number[] | null {
  const unique = [...new Set(values)].sort((a, b) => a - b);
  if (unique.length === 0 || unique.length > MAX_QUICK_VOLUMES) return null;
  const { min, max } = WATER_LIMITS.quickVolume;
  if (unique.some((v) => !Number.isInteger(v) || v < min || v > max)) return null;
  return unique;
}

/** Last user action on the fluid log, kept in memory for "Скасувати". */
export type WaterUndo =
  | { kind: 'added'; log: WaterLog }
  | { kind: 'updated'; before: WaterLog; after: WaterLog }
  | { kind: 'deleted'; log: WaterLog };
