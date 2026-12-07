// Static checks for the CI configuration: valid YAML, pinned action majors, the macOS runner,
// encrypted backups (public repository!) and the shared iOS build script.
import assert from 'node:assert/strict';
import { access, readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const yaml = require('js-yaml');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const workflowsDir = path.join(root, '.github', 'workflows');

const ALLOWED_ACTIONS = {
  'actions/checkout': 'v7',
  'actions/setup-node': 'v7',
  'actions/upload-artifact': 'v7',
  'cloudflare/wrangler-action': 'v4',
};

async function loadWorkflows() {
  const files = (await readdir(workflowsDir)).filter((f) => f.endsWith('.yml'));
  const result = {};
  for (const file of files) {
    result[file] = yaml.load(await readFile(path.join(workflowsDir, file), 'utf8'));
  }
  return result;
}

function steps(workflow) {
  return Object.values(workflow.jobs).flatMap((job) => job.steps ?? []);
}

describe('GitHub workflows', () => {
  it('contains the expected workflows', async () => {
    assert.deepEqual(Object.keys(await loadWorkflows()).sort(), [
      'backup.yml',
      'ci.yml',
      'ios-build.yml',
      'keepalive.yml',
      'web-deploy.yml',
    ]);
  });

  it('uses only known actions at the checked major versions', async () => {
    for (const [file, wf] of Object.entries(await loadWorkflows())) {
      for (const step of steps(wf)) {
        if (!step.uses) continue;
        const [name, version] = step.uses.split('@');
        assert.ok(name in ALLOWED_ACTIONS, `${file}: unexpected action ${name}`);
        assert.equal(version, ALLOWED_ACTIONS[name], `${file}: ${name}@${version}`);
      }
    }
  });

  it('sets least-privilege permissions on every workflow', async () => {
    for (const [file, wf] of Object.entries(await loadWorkflows())) {
      assert.equal(wf.permissions?.contents, 'read', `${file} must declare contents: read`);
    }
  });

  it('builds iOS on macos-26 with the shared script', async () => {
    const wf = (await loadWorkflows())['ios-build.yml'];
    const job = wf.jobs.build;
    assert.equal(job['runs-on'], 'macos-26');
    assert.deepEqual(wf.on.workflow_dispatch.inputs.variant.options, ['dev', 'release']);
    assert.ok(job.steps.some((s) => s.run === 'bash scripts/ci/build-ios.sh'));
  });

  it('encrypts the backup before uploading it', async () => {
    const wf = (await loadWorkflows())['backup.yml'];
    const allSteps = wf.jobs.backup.steps;
    const dumpIndex = allSteps.findIndex((s) => typeof s.run === 'string' && s.run.includes('db dump'));
    const uploadIndex = allSteps.findIndex((s) => s.uses?.startsWith('actions/upload-artifact'));
    assert.ok(dumpIndex >= 0 && uploadIndex > dumpIndex);
    const dump = allSteps[dumpIndex].run;
    assert.match(dump, /gpg .*--symmetric --cipher-algo AES256/s);
    assert.match(dump, /rm -rf "\$work"/, 'plaintext dump must be deleted');
    assert.match(allSteps[uploadIndex].with.path, /\.gpg|BACKUP_FILE/);
  });

  it('runs the same checks in CI as locally', async () => {
    const runs = steps((await loadWorkflows())['ci.yml']).map((s) => s.run);
    for (const cmd of ['npm ci', 'npm run typecheck', 'npm run lint', 'npm run format:check', 'npm test']) {
      assert.ok(runs.includes(cmd), `ci.yml misses ${cmd}`);
    }
  });
});

describe('build script and Codemagic fallback', () => {
  it('builds unsigned and checks entitlements', async () => {
    const script = await readFile(path.join(root, 'scripts', 'ci', 'build-ios.sh'), 'utf8');
    assert.match(script, /CODE_SIGNING_ALLOWED=NO/);
    assert.match(script, /CODE_SIGNING_REQUIRED=NO/);
    assert.match(script, /CODE_SIGN_IDENTITY=""/);
    assert.match(script, /node scripts\/check-entitlements\.mjs ios/);
    assert.match(script, /expo prebuild -p ios --clean/);
  });

  it('Codemagic uses the free instance and the same script', async () => {
    const config = yaml.load(await readFile(path.join(root, 'codemagic.yaml'), 'utf8'));
    for (const wf of Object.values(config.workflows)) {
      assert.equal(wf.instance_type, 'mac_mini_m2');
      assert.ok(wf.scripts.some((s) => s.script === 'bash scripts/ci/build-ios.sh'));
    }
  });

  it('pins Node via .nvmrc', async () => {
    await access(path.join(root, '.nvmrc'));
    assert.equal((await readFile(path.join(root, '.nvmrc'), 'utf8')).trim(), '26');
  });
});
