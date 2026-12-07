// CI guard after `expo prebuild -p ios` (PROMPT.md §9): fails if the generated iOS project
// requests an entitlement a free Apple ID cannot sign, or contains an app extension target.
// Usage: node scripts/check-entitlements.mjs [iosDir]   (default: ./ios)
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { isForbiddenEntitlement } = require('../plugins/withFreeAccountEntitlements.js');

/** Recursively lists files below `dir`, skipping Pods and build output. */
async function listFiles(dir) {
  const result = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name === 'Pods' || entry.name === 'build' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...(await listFiles(full)));
    else result.push(full);
  }
  return result;
}

/** @returns {string[]} keys found in a plist file */
export function plistKeys(xml) {
  return [...xml.matchAll(/<key>\s*([^<]+?)\s*<\/key>/g)].map((m) => m[1]);
}

/**
 * @param {string} iosDir
 * @returns {Promise<string[]>} human-readable problems (empty = ok)
 */
export async function findProblems(iosDir) {
  const problems = [];
  let files;
  try {
    files = await listFiles(iosDir);
  } catch (error) {
    if (error?.code === 'ENOENT') return [`iOS directory "${iosDir}" not found – did expo prebuild run?`];
    throw error;
  }

  const entitlementFiles = files.filter((f) => f.endsWith('.entitlements'));
  for (const file of entitlementFiles) {
    const keys = plistKeys(await readFile(file, 'utf8'));
    for (const key of keys.filter(isForbiddenEntitlement)) {
      problems.push(`${path.relative(iosDir, file)}: forbidden entitlement "${key}"`);
    }
  }

  const projects = files.filter((f) => f.endsWith('project.pbxproj'));
  if (projects.length === 0) problems.push('no project.pbxproj found – did expo prebuild run?');
  for (const file of projects) {
    const pbx = await readFile(file, 'utf8');
    const extensionTypes = [
      ...pbx.matchAll(/productType = "(com\.apple\.product-type\.[^"]*extension[^"]*)"/g),
    ];
    for (const [, type] of extensionTypes) {
      problems.push(`${path.relative(iosDir, file)}: app extension target "${type}" is not allowed`);
    }
  }
  return problems;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const iosDir = path.resolve(process.argv[2] ?? 'ios');
  const problems = await findProblems(iosDir);
  if (problems.length > 0) {
    console.error('Entitlement check FAILED:');
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }
  console.log(`Entitlement check passed (${iosDir}).`);
}
