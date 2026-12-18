import { formatDayMonth, formatLocalDateLong } from '@/domain/date';
import { formatNumber } from '@/domain/format';
import { addDays } from '@/domain/localDate';
import { uk } from '@/i18n/uk';
import type { Appointment, BeverageType, LocalDate, Medication } from '@/types/care';

const t = uk.care;

export const volume = (ml: number) => formatNumber(ml);

export function beverageName(id: string | null, beverages: readonly BeverageType[]): string {
  if (id === null) return t.water.dayScreen.markNoFluid;
  const custom = beverages.find((b) => b.id === id && !b.builtIn)?.name;
  if (custom) return custom;
  return (t.water.beverages as Record<string, string>)[id] ?? t.water.beverages.other;
}

export function greetingFor(hour: number, name: string | undefined): string {
  const g = t.greeting;
  const greeting = hour >= 5 && hour < 12 ? g.morning : hour >= 12 && hour < 18 ? g.day : hour >= 18 && hour < 23 ? g.evening : g.night;
  return name ? g.withName(greeting, name) : g.plain(greeting);
}

export function relativeDay(date: LocalDate, today: LocalDate): string {
  if (date === today) return t.appointments.today;
  if (date === addDays(today, 1)) return t.appointments.tomorrow;
  return formatDayMonth(date, Number(today.slice(0, 4)));
}

export function appointmentWhat(appointment: Appointment): string {
  const kind = t.appointments.kinds[appointment.kind];
  return appointment.title ? `${kind}: ${appointment.title}` : kind;
}

export function appointmentWhen(appointment: Appointment, today: LocalDate): string {
  const day = relativeDay(appointment.date, today);
  return appointment.time ? t.appointments.at(day, appointment.time) : day;
}

export function doseText(medication: Medication): string | undefined {
  const parts = [medication.doseAmount, medication.doseUnit ? t.medications.units[medication.doseUnit] : undefined].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : undefined;
}

export function frequencyText(medication: Medication): string {
  const f = medication.frequency;
  if (f.kind === 'daily') return t.medications.frequency.daily;
  if (f.kind === 'interval') return t.medications.frequency.interval(f.days);
  return f.days.map((d) => t.medications.weekdaysShort[d - 1]).join(', ');
}

export const longDate = (date: LocalDate) => formatLocalDateLong(date);
