import type { Migration } from '@/data/db/migrations/types';

import { medicalMigration001 } from './001_profile';
import { medicalMigration002 } from './002_daily_care';

/** Migrations of the medical database. Append only; never edit shipped ones. */
export const medicalMigrations: readonly Migration[] = [medicalMigration001, medicalMigration002];
