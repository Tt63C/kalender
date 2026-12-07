// Verifies the free-account entitlement guard end to end on Windows:
// 1. the real prebuild config (app.config.ts + all plugins) yields no forbidden entitlements,
// 2. the guard also wins against a plugin that adds aps-environment (like expo-notifications),
// 3. scripts/check-entitlements.mjs detects forbidden keys and extension targets.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { findProblems } from '../../scripts/check-entitlements.mjs';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const { getPrebuildConfigAsync } = require('@expo/prebuild-config');
const { compileModsAsync } = require('@expo/config-plugins/build/plugins/mod-compiler');
const { withEntitlementsPlist } = require('expo/config-plugins');
const guard = require('../../plugins/withFreeAccountEntitlements.js');

async function iosEntitlements(variant, extend = (c) => c) {
  process.env.APP_VARIANT = variant;
  const { exp } = await getPrebuildConfigAsync(root, { platforms: ['ios'] });
  const config = extend(exp);
  const result = await compileModsAsync(config, { projectRoot: root, platforms: ['ios'], introspect: true });
  return { entitlements: result.ios?.entitlements ?? {}, bundleIdentifier: result.ios?.bundleIdentifier };
}

describe('free-account entitlements', () => {
  it('real config has no forbidden entitlements', async () => {
    // Entitlements do not depend on the variant; app.config.ts is cached per process anyway.
    const { entitlements } = await iosEntitlements('dev');
    const forbidden = Object.keys(entitlements).filter(guard.isForbiddenEntitlement);
    assert.deepEqual(forbidden, [], forbidden.join(', '));
  });

  it('uses the fixed bundle identifiers per variant', () => {
    // Separate processes, exactly like the CI build (app.config.ts reads APP_VARIANT once at load).
    const cli = path.join(root, 'node_modules', 'expo', 'bin', 'cli');
    const expected = {
      dev: ['de.elkalender.app.dev', 'Kalender Dev'],
      release: ['de.elkalender.app', 'Kalender'],
    };
    for (const [variant, [bundleId, name]] of Object.entries(expected)) {
      const out = execFileSync(process.execPath, [cli, 'config', '--type', 'public', '--json'], {
        cwd: root,
        env: { ...process.env, APP_VARIANT: variant },
        encoding: 'utf8',
      });
      const config = JSON.parse(out);
      assert.equal(config.ios.bundleIdentifier, bundleId);
      assert.equal(config.name, name);
      assert.equal(config.ios.deploymentTarget, '26.0');
    }
  });

  it('removes entitlements added by plugins registered after the guard', async () => {
    const addForbidden = (config) =>
      withEntitlementsPlist(config, (cfg) => {
        cfg.modResults['aps-environment'] = 'development';
        cfg.modResults['com.apple.security.application-groups'] = ['group.x'];
        cfg.modResults['com.apple.developer.icloud-services'] = ['CloudKit'];
        return cfg;
      });
    const { entitlements } = await iosEntitlements('dev', addForbidden);
    assert.equal('aps-environment' in entitlements, false);
    assert.equal('com.apple.security.application-groups' in entitlements, false);
    assert.equal('com.apple.developer.icloud-services' in entitlements, false);
  });

  it('strips exact keys and iCloud prefixes but keeps allowed ones', () => {
    const ent = {
      'aps-environment': 'production',
      'com.apple.developer.associated-domains': ['applinks:x'],
      'com.apple.developer.icloud-future-key': true,
      'com.apple.developer.kernel.increased-memory-limit': true,
    };
    const removed = guard.stripForbiddenEntitlements(ent);
    assert.deepEqual(removed.sort(), [
      'aps-environment',
      'com.apple.developer.associated-domains',
      'com.apple.developer.icloud-future-key',
    ]);
    assert.deepEqual(Object.keys(ent), ['com.apple.developer.kernel.increased-memory-limit']);
  });
});

describe('check-entitlements script', () => {
  const dirs = [];
  after(async () => {
    for (const d of dirs) await rm(d, { recursive: true, force: true });
  });

  async function fakeIosDir({ entitlements, productTypes = ['com.apple.product-type.application'] }) {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'kalender-ios-'));
    dirs.push(dir);
    await mkdir(path.join(dir, 'Kalender'), { recursive: true });
    await mkdir(path.join(dir, 'Kalender.xcodeproj'), { recursive: true });
    const keys = Object.keys(entitlements)
      .map((k) => `\t<key>${k}</key>\n\t<string>x</string>`)
      .join('\n');
    await writeFile(
      path.join(dir, 'Kalender', 'Kalender.entitlements'),
      `<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0">\n<dict>\n${keys}\n</dict>\n</plist>\n`,
    );
    await writeFile(
      path.join(dir, 'Kalender.xcodeproj', 'project.pbxproj'),
      productTypes.map((t) => `productType = "${t}";`).join('\n'),
    );
    return dir;
  }

  it('passes a clean project', async () => {
    const dir = await fakeIosDir({ entitlements: {} });
    assert.deepEqual(await findProblems(dir), []);
  });

  it('reports forbidden entitlements', async () => {
    const dir = await fakeIosDir({ entitlements: { 'aps-environment': 'development' } });
    const problems = await findProblems(dir);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /aps-environment/);
  });

  it('reports app extension targets', async () => {
    const dir = await fakeIosDir({
      entitlements: {},
      productTypes: ['com.apple.product-type.application', 'com.apple.product-type.app-extension'],
    });
    const problems = await findProblems(dir);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /app-extension/);
  });

  it('reports a missing Xcode project', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'kalender-ios-'));
    dirs.push(dir);
    assert.match((await findProblems(dir))[0], /no project\.pbxproj/);
  });
});
