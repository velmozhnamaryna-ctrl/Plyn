/**
 * @jest-environment node
 *
 * Static guarantees: the app code has no network calls, no logging and no
 * analytics/crash-reporting dependencies.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = join(__dirname, '..', '..');
const srcDir = join(root, 'src');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

const files = sourceFiles(srcDir).map((path) => ({
  path: relative(root, path),
  code: readFileSync(path, 'utf8'),
}));

describe('privacy (static)', () => {
  it('finds the source files', () => {
    expect(files.length).toBeGreaterThan(30);
  });

  it.each([
    ['fetch', /\bfetch\s*\(/],
    ['XMLHttpRequest', /\bXMLHttpRequest\b/],
    ['WebSocket', /\bWebSocket\b/],
    ['sendBeacon', /\bsendBeacon\b/],
    ['console', /\bconsole\s*\./],
  ])('app code does not use %s', (_name, pattern) => {
    expect(files.filter((f) => pattern.test(f.code)).map((f) => f.path)).toEqual([]);
  });

  it('has no analytics, tracking or remote crash-reporting dependencies', () => {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>;
    };
    const banned = /analytics|segment|amplitude|mixpanel|sentry|bugsnag|crashlytics|firebase|appsflyer|branch|posthog|expo-updates|expo-insights/i;
    expect(Object.keys(pkg.dependencies).filter((name) => banned.test(name))).toEqual([]);
  });

  it('uses notifications only locally: no push tokens, no remote notifications', () => {
    const pushApis = /getExpoPushTokenAsync|getDevicePushTokenAsync|addPushTokenListener|registerTaskAsync/;
    expect(files.filter((f) => pushApis.test(f.code)).map((f) => f.path)).toEqual([]);
    const app = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')) as {
      expo: { plugins: (string | [string, Record<string, unknown>])[] };
    };
    const plugin = app.expo.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-notifications');
    expect(plugin && (plugin as [string, Record<string, unknown>])[1].enableRemoteNotifications).toBe(false);
  });

  it('disables OS backups of app data on Android', () => {
    const app = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')) as {
      expo: { android: { allowBackup?: boolean } };
    };
    expect(app.expo.android.allowBackup).toBe(false);
  });
});
