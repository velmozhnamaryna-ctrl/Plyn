import type { Migration } from '@/data/db/migrations/types';

import { medicalMigration001 } from './001_profile';
import { medicalMigration002 } from './002_daily_care';
import { medicalMigration003 } from './003_health_history';
import { medicalMigration004 } from './004_health_integrity';
import { medicalMigration005 } from './005_food_lists';

/** Migrations of the medical database. Append only; never edit shipped ones. */
export const medicalMigrations: readonly Migration[] = [
  medicalMigration001,
  medicalMigration002,
  medicalMigration003,
  medicalMigration004,
  medicalMigration005,
];
