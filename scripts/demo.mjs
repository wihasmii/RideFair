#!/usr/bin/env node
/**
 * Start the local portfolio demo: Postgres, ICP replica, GPS aggregator, web app.
 *
 * Reviewers run this from the repo root (`npm run demo`). It rewrites canister
 * IDs after deploy so a clean replica does not need a manual edit.
 */

import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  POCKET_IC_FAILURE,
  backupDirFor,
  dfxNetworkDir,
  repairReplicaData,
  replicaDataDir,
  resetReplicaData,
  stateRootFor,
} from './replica-state.mjs';
import {
  CANISTER_NAMES,
  canistersToRedeploy,
  syncCanisterSources,
} from './sync-canister-ids.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const canistersDir = path.join(root, 'ridefair-canisters');
const frontendDir = path.join(root, 'frontend');
const gpsDir = path.join(root, 'gps-aggregator');

const DEMO_DATABASE_URL = 'postgres://ridefair:ridefair_local@127.0.0.1:5432/ridefair_dev';

/** @type {import('node:child_process').ChildProcess[]} */
const children = [];

function step(message) {
  console.log(`\n→ ${message}`);
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * @param {string} cmd
 * @param {string[]} args
 * @param {{ cwd?: string, timeoutMs?: number, quiet?: boolean }} [options]
 * @returns {Promise<{ stdout: string, stderr: string }>}
 */
function run(cmd, args, options = {}) {
  const { cwd = root, timeoutMs = 120000, quiet = false } = options;
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, env: process.env });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error(`${cmd} ${args.join(' ')} timed out`));
    }, timeoutMs);
    child.stdout?.on('data', (chunk) => {
      const text = chunk.toString();
      stdout += text;
      if (!quiet) process.stdout.write(text);
    });
    child.stderr?.on('data', (chunk) => {
      const text = chunk.toString();
      stderr += text;
      if (!quiet) process.stderr.write(text);
    });
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${cmd} ${args.join(' ')} exited ${code ?? 'unknown'}`));
    });
  });
}

/**
 * @param {string} cmd
 * @returns {Promise<boolean>}
 */
async function commandExists(cmd) {
  try {
    await run('which', [cmd], { quiet: true, timeoutMs: 5000 });
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {number} port
 * @param {string} [host]
 * @returns {Promise<boolean>}
 */
function portOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host });
    const finish = (open) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(1000);
    socket.on('connect', () => finish(true));
    socket.on('error', () => finish(false));
    socket.on('timeout', () => finish(false));
  });
}

/**
 * @param {string} databaseUrl
 * @returns {boolean}
 */
function isDemoDatabase(databaseUrl) {
  try {
    const parsed = new URL(databaseUrl);
    return (
      parsed.hostname === '127.0.0.1' &&
      parsed.port === '5432' &&
      parsed.username === 'ridefair' &&
      parsed.pathname === '/ridefair_dev'
    );
  } catch {
    return false;
  }
}

/**
 * @param {string} envText
 * @returns {string | null}
 */
function databaseUrlFromEnv(envText) {
  const match = envText.match(/^DATABASE_URL=(.*)$/m);
  if (!match) return null;
  const value = match[1].trim().replace(/^["']|["']$/g, '');
  return value.length > 0 ? value : null;
}

function readSources() {
  return {
    icpTs: fs.readFileSync(path.join(frontendDir, 'src/services/icp.ts'), 'utf8'),
    userMo: fs.readFileSync(path.join(canistersDir, 'src/user_canister/main.mo'), 'utf8'),
    locationMo: fs.readFileSync(path.join(canistersDir, 'src/location_canister/main.mo'), 'utf8'),
    rideMo: fs.readFileSync(path.join(canistersDir, 'src/ride_canister/main.mo'), 'utf8'),
    paymentMo: fs.readFileSync(path.join(canistersDir, 'src/payment_canister/main.mo'), 'utf8'),
  };
}

/**
 * @param {ReturnType<typeof readSources>} next
 */
function writeSources(next) {
  const paths = {
    icpTs: path.join(frontendDir, 'src/services/icp.ts'),
    userMo: path.join(canistersDir, 'src/user_canister/main.mo'),
    locationMo: path.join(canistersDir, 'src/location_canister/main.mo'),
    rideMo: path.join(canistersDir, 'src/ride_canister/main.mo'),
    paymentMo: path.join(canistersDir, 'src/payment_canister/main.mo'),
  };
  for (const key of Object.keys(paths)) {
    fs.writeFileSync(paths[key], next[key]);
  }
}

async function ensureInstall(dir, name) {
  if (fs.existsSync(path.join(dir, 'node_modules'))) return;
  step(`Installing ${name} dependencies`);
  await run('npm', ['install'], { cwd: dir, timeoutMs: 300000 });
}

async function ensureDatabase() {
  const envPath = path.join(gpsDir, '.env');
  let databaseUrl = DEMO_DATABASE_URL;
  if (fs.existsSync(envPath)) {
    const fromFile = databaseUrlFromEnv(fs.readFileSync(envPath, 'utf8'));
    if (!fromFile) {
      throw new Error('gps-aggregator/.env exists but has no DATABASE_URL');
    }
    databaseUrl = fromFile;
  }

  const postgresUp = await portOpen(5432);
  if (!postgresUp) {
    if (!isDemoDatabase(databaseUrl)) {
      throw new Error(
        'DATABASE_URL is not accepting connections. Start that Postgres server, or remove gps-aggregator/.env so the demo can start its own database.'
      );
    }
    if (!(await commandExists('docker'))) {
      throw new Error(
        'Docker is required to start the demo database. Install Docker, or run Postgres yourself and set DATABASE_URL in gps-aggregator/.env.'
      );
    }
    step('Starting Postgres (Docker)');
    await run('docker', ['compose', 'up', '-d', '--wait'], { timeoutMs: 180000 });
  } else if (!fs.existsSync(envPath)) {
    throw new Error(
      'Postgres is already listening on port 5432, so the demo did not start a Docker database. Create gps-aggregator/.env with your DATABASE_URL (see gps-aggregator/.env.example), then run npm run demo again.'
    );
  } else {
    step('Using the Postgres already listening on port 5432');
  }

  if (!fs.existsSync(envPath)) {
    fs.writeFileSync(
      envPath,
      `DATABASE_URL=${DEMO_DATABASE_URL}\nPORT=3001\nSTALE_TTL_SECONDS=30\n`
    );
    console.log('Wrote gps-aggregator/.env for the demo database.');
  }

  step('Ensuring the driver location table exists');
  const require = createRequire(path.join(gpsDir, 'package.json'));
  const { Client } = require('pg');
  const client = new Client({ connectionString: databaseUrl });
  const schema = fs.readFileSync(path.join(gpsDir, 'schema.sql'), 'utf8');
  const statements = schema
    .split(';')
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
  await client.connect();
  try {
    for (const statement of statements) {
      await client.query(statement);
    }
  } finally {
    await client.end();
  }
}

/**
 * @returns {Promise<Record<string, string> | null>}
 */
async function readCanisterIds() {
  /** @type {Record<string, string>} */
  const ids = {};
  for (const name of CANISTER_NAMES) {
    try {
      const { stdout } = await run('dfx', ['canister', 'id', name], {
        cwd: canistersDir,
        quiet: true,
        timeoutMs: 30000,
      });
      ids[name] = stdout.trim();
    } catch {
      return null;
    }
  }
  return ids;
}

/**
 * Run `dfx start --background`. Resolves false as soon as PocketIC rejects the
 * saved data, rather than letting dfx retry forever.
 *
 * @returns {Promise<boolean>}
 */
function tryStartReplica() {
  return new Promise((resolve, reject) => {
    const child = spawn('dfx', ['start', '--background'], { cwd: canistersDir, env: process.env });
    let settled = false;
    const finish = async (/** @type {boolean | Error} */ outcome) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      // The background replica inherits these pipes; stop reading so its logs stay out of ours.
      child.stdout?.destroy();
      child.stderr?.destroy();
      if (outcome !== true) {
        child.kill('SIGTERM');
        await run('dfx', ['stop'], { cwd: canistersDir, quiet: true, timeoutMs: 60000 }).catch(
          () => undefined
        );
      }
      if (outcome instanceof Error) reject(outcome);
      else resolve(outcome);
    };
    const timer = setTimeout(() => {
      void finish(new Error('dfx start did not finish within 3 minutes'));
    }, 180000);
    const onOutput = (/** @type {Buffer} */ chunk) => {
      const text = chunk.toString();
      if (POCKET_IC_FAILURE.test(text)) {
        void finish(false);
        return;
      }
      process.stdout.write(text);
    };
    child.stdout?.on('data', onOutput);
    child.stderr?.on('data', onOutput);
    child.on('error', (error) => {
      void finish(error);
    });
    // 'exit', not 'close': the background replica keeps the pipes open after dfx returns.
    child.on('exit', (code) => {
      void finish(code === 0 ? true : new Error(`dfx start exited ${code ?? 'unknown'}`));
    });
  });
}

async function startReplica() {
  step('Starting the ICP replica');
  if (await tryStartReplica()) return;

  const networkDir = dfxNetworkDir();
  const dataDir = replicaDataDir(networkDir);
  if (!dataDir) {
    throw new Error(
      'The ICP replica failed to start and there is no saved data to recover. Run dfx start in ridefair-canisters/ to see the full error.'
    );
  }

  step(
    'The replica could not load its saved data. This usually means the computer restarted while it was running. Repairing it'
  );
  const { stdout: cacheDir } = await run('dfx', ['cache', 'show'], {
    cwd: canistersDir,
    quiet: true,
    timeoutMs: 15000,
  });
  const repair = await repairReplicaData(
    path.join(cacheDir.trim(), 'pocket-ic'),
    stateRootFor(dataDir)
  );
  if (repair.ok) {
    step('Repaired. Starting the ICP replica with your existing accounts and rides');
    if (await tryStartReplica()) return;
    console.log('The replica still would not start after the repair.');
  } else {
    console.log(`Repair failed: ${repair.reason}`);
  }

  const backupDir = backupDirFor(networkDir);
  step(`Resetting to a fresh replica. The previous data is saved in ${backupDir}`);
  resetReplicaData(dataDir, backupDir);
  if (await tryStartReplica()) return;
  throw new Error(
    'The ICP replica failed to start even after a reset. Run dfx start in ridefair-canisters/ to see the full error.'
  );
}

async function ensureReplica() {
  if (!(await commandExists('dfx'))) {
    throw new Error(
      'dfx is required. Install it from https://internetcomputer.org/docs/current/developer-docs/setup/install/ then run npm run demo again.'
    );
  }
  try {
    await run('dfx', ['ping'], { cwd: canistersDir, quiet: true, timeoutMs: 15000 });
    step('ICP replica is already running');
  } catch {
    await startReplica();
  }

  let ids = await readCanisterIds();
  if (!ids) {
    step('Deploying canisters');
    await run('dfx', ['deploy'], { cwd: canistersDir, timeoutMs: 600000 });
    ids = await readCanisterIds();
  }
  if (!ids) {
    throw new Error('dfx deploy finished but canister IDs could not be read');
  }

  const before = readSources();
  const after = syncCanisterSources(before, ids);
  const redeploy = canistersToRedeploy(before, after);
  const frontendChanged = before.icpTs !== after.icpTs;
  if (redeploy.length > 0 || frontendChanged) {
    writeSources(after);
    console.log('Updated canister IDs in the frontend and Motoko sources.');
  }
  if (redeploy.length > 0) {
    step(`Redeploying ${redeploy.join(', ')} with the new canister IDs`);
    await run('dfx', ['deploy', ...redeploy], { cwd: canistersDir, timeoutMs: 600000 });
  }
}

/**
 * @param {string} url
 * @param {number} timeoutMs
 * @returns {Promise<boolean>}
 */
async function httpOk(url, timeoutMs = 2000) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * @param {string} url
 * @param {number} attempts
 * @returns {Promise<boolean>}
 */
async function waitForHttp(url, attempts) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (await httpOk(url)) return true;
    await sleep(1000);
  }
  return false;
}

/**
 * @param {string} name
 * @param {string} cmd
 * @param {string[]} args
 * @param {string} cwd
 */
function startBackground(name, cmd, args, cwd) {
  const child = spawn(cmd, args, {
    cwd,
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  });
  children.push(child);
  const prefix = (chunk) => {
    const lines = chunk.toString().split('\n');
    for (const line of lines) {
      if (line.length > 0) console.log(`[${name}] ${line}`);
    }
  };
  child.stdout?.on('data', prefix);
  child.stderr?.on('data', prefix);
  child.on('exit', (code, signal) => {
    if (signal === 'SIGINT' || signal === 'SIGTERM') return;
    if (code && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
}

function stopChildren() {
  for (const child of children) {
    if (!child.pid) continue;
    try {
      process.kill(-child.pid, 'SIGINT');
    } catch {
      if (!child.killed) child.kill('SIGINT');
    }
  }
}

function mapboxTokenConfigured() {
  const envPath = path.join(frontendDir, '.env');
  if (!fs.existsSync(envPath)) return false;
  const match = fs.readFileSync(envPath, 'utf8').match(/^EXPO_PUBLIC_MAPBOX_TOKEN=(.*)$/m);
  if (!match) return false;
  const value = match[1].trim().replace(/^["']|["']$/g, '');
  return value.startsWith('pk.') && !value.includes('your_token');
}

async function main() {
  process.on('SIGINT', () => {
    console.log(
      '\nStopping the web app and GPS aggregator. Postgres and the ICP replica keep running.\nBefore shutting down the computer, run: npm run demo:stop'
    );
    stopChildren();
    process.exit(0);
  });
  process.on('SIGTERM', () => {
    stopChildren();
    process.exit(0);
  });

  await ensureInstall(frontendDir, 'frontend');
  await ensureInstall(gpsDir, 'gps-aggregator');
  await ensureDatabase();
  await ensureReplica();

  if (await httpOk('http://127.0.0.1:3001/health')) {
    step('GPS aggregator is already running');
  } else {
    step('Starting the GPS aggregator');
    startBackground('gps', 'npm', ['run', 'dev'], gpsDir);
    const gpsUp = await waitForHttp('http://127.0.0.1:3001/health', 30);
    if (!gpsUp) throw new Error('GPS aggregator did not become healthy on port 3001');
  }

  if (await portOpen(8081)) {
    step('Web app is already running at http://localhost:8081');
  } else {
    step('Starting the web app');
    startBackground('web', 'npm', ['run', 'web:dev'], frontendDir);
    const webUp = await waitForHttp('http://127.0.0.1:8081', 180);
    if (!webUp) throw new Error('Web app did not respond on http://localhost:8081');
  }

  console.log(`
RideFair demo is running.

  Open http://localhost:8081
  Use two browser profiles (a normal window and a private window).

  Rider:  Demo location → Dupont Circle
  Driver: Demo location → Near Dupont Circle, then Go Online

Ctrl+C stops the web app and GPS aggregator. Postgres and the ICP replica keep running.
Before shutting down the computer, run: npm run demo:stop
`);
  if (!mapboxTokenConfigured()) {
    console.log(
      'Map tiles need a token in frontend/.env:\n  EXPO_PUBLIC_MAPBOX_TOKEN=pk.ey...\nRestart npm run demo after saving it.\n'
    );
  }

  await new Promise(() => {});
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`\nDemo startup failed: ${message}`);
  stopChildren();
  process.exit(1);
});
