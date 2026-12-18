/**
 * Non-medical application settings stored in the regular (unencrypted)
 * SQLite database. Never put health information here.
 */
export interface AppSettings {
  /** The user pressed «Почати» on the welcome screen. */
  onboardingCompleted: boolean;
}

export type AppSettingKey = keyof AppSettings;

export const defaultSettings: AppSettings = {
  onboardingCompleted: false,
};
