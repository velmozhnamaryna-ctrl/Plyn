/**
 * Release gates. Each one may be switched on only after the check named in
 * its comment has passed on real iOS AND Android devices (release builds)
 * and the owner approved it. Tests that need a gate open pass it explicitly
 * instead of changing these values.
 */
export const releaseGates = {
  /**
   * SQLCipher + SecureStore protection verified on devices
   * (docs/security/encryption-plan.md, «Що ще треба перевірити»). Until then
   * the app reminds on every data screen to enter only made-up data, and
   * «Моє здоров’я» opens only after an explicit acknowledgement.
   */
  deviceProtectionVerified: false,
  /**
   * Picking, storing and viewing PDF/photo documents verified on devices,
   * including temporary copies outside the encrypted database. Until then the
   * attachment repository refuses new files.
   */
  attachmentUploads: false,
} as const;
