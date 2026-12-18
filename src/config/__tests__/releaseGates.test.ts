/**
 * @jest-environment node
 *
 * The release gates stay closed until protection is verified on real iOS and
 * Android devices and the owner approves; no app code may bypass them.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { releaseGates } from '../releaseGates';

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe('release gates', () => {
  it('are closed in this build', () => {
    expect(releaseGates).toEqual({ deviceProtectionVerified: false, attachmentUploads: false });
  });

  it('are not bypassed anywhere in the app code', () => {
    const offenders = sourceFiles(join(__dirname, '..', '..')).filter((file) =>
      /allowUploads\s*:\s*true|deviceProtectionVerified\s*:\s*true|attachmentUploads\s*:\s*true/.test(readFileSync(file, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });

  it('keep the unreviewed food research draft out of the app code', () => {
    const offenders = sourceFiles(join(__dirname, '..', '..')).filter((file) =>
      /(from|import|require)\s*\(?\s*['"][^'"]*food-catalog-research-draft|ox_review_|purine_r3_|salgado2023_review/.test(
        readFileSync(file, 'utf8'),
      ),
    );
    expect(offenders).toEqual([]);
  });
});
