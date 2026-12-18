import { formatDayMonth } from '@/domain/date';
import { formatNumber } from '@/domain/format';
import type { NotificationTexts } from '@/domain/notificationPlan';

import { care } from './ukCare';

/** Texts for local notifications; details are used only if the user allows them. */
export const notificationTexts: NotificationTexts = {
  ...care.notifications,
  appointmentWhat: (appointment) => appointment.title ?? care.appointments.kinds[appointment.kind],
  appointmentWhen: (appointment) =>
    appointment.time ? care.appointments.at(formatDayMonth(appointment.date), appointment.time) : formatDayMonth(appointment.date),
  dose: (medication) => {
    if (!medication.doseAmount) return undefined;
    const amount = /^\d+(\.\d+)?$/.test(medication.doseAmount) ? formatNumber(Number(medication.doseAmount)) : medication.doseAmount;
    return medication.doseUnit ? `${amount} ${care.medications.units[medication.doseUnit]}` : amount;
  },
};
