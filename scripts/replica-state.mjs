/**
 * Recover the local ICP replica after an unclean shutdown.
 *
 * dfx runs the local replica on PocketIC, which only writes a complete copy of
 * its data when it shuts down cleanly. If the machine restarts while the
 * replica is running, the saved data is left incomplete and `dfx start` retries
 * forever with a bare "400 Bad Request". dfx has no option to load that data,
 * so the demo opens it once with PocketIC directly, which completes it, and
 * resets to a fresh replica only if that fails.
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Printed by `dfx start` each time PocketIC rejects the saved data. */
export const POCKET_IC_FAILURE = /Failed to initialize PocketIC/;

const BACKUP_NAME = 'ridefair-replica-backup';

/**
 * Where dfx keeps the shared local network.
 *
 * @param {NodeJS.ProcessEnv} [env]
 * @param {NodeJS.Platform} [platform]
 * @param {string} [home]
 * @returns {string}
 */
export function dfxNetworkDir(env = process.env, platform = process.platform, home = os.homedir()) {
  if (platform === 'darwin') {
    return path.join(home, 'Library/Application Support/org.dfinity.dfx/network/local');
  }
  const dataHome = env.XDG_DATA_HOME || path.join(home, '.local/share');
  return path.join(dataHome, 'dfx/network/local');
}

/**
 * Folder holding the replica's saved data, read from the config dfx writes on
 * every start. Returns null when there is nothing to recover.
 *
 * @param {string} networkDir
 * @returns {string | null}
 */
export function replicaDataDir(networkDir) {
  const configPath = path.join(networkDir, 'replica-effective-config.json');
  if (!fs.existsSync(configPath)) return null;

  /** @type {unknown} */
  let config;
  try {
    config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch {
    return null;
  }
  const stateRoot =
    typeof config === 'object' && config !== null
      ? /** @type {{ config?: { state_manager?: { state_root?: unknown } } }} */ (config).config
          ?.state_manager?.state_root
      : undefined;
  if (typeof stateRoot !== 'string') return null;

  // state_root is <network>/<id>/state/replicated_state; the <id> folder is one replica.
  const dataDir = path.dirname(path.dirname(stateRoot));
  const relative = path.relative(networkDir, dataDir);
  if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) return null;
  if (!fs.existsSync(stateRoot)) return null;
  return dataDir;
}

/**
 * @param {string} dataDir
 * @returns {string}
 */
export function stateRootFor(dataDir) {
  return path.join(dataDir, 'state/replicated_state');
}

/**
 * Where a reset moves the previous replica data. Only the latest is kept.
 *
 * @param {string} networkDir
 * @returns {string}
 */
export function backupDirFor(networkDir) {
  return path.join(path.dirname(path.dirname(networkDir)), BACKUP_NAME);
}

/**
 * Move the replica data aside so the next `dfx start` creates a fresh replica.
 *
 * @param {string} dataDir
 * @param {string} backupDir
 */
export function resetReplicaData(dataDir, backupDir) {
  fs.rmSync(backupDir, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(backupDir), { recursive: true });
  fs.renameSync(dataDir, backupDir);
}

/**
 * @param {string} portFile
 * @param {number} timeoutMs
 * @returns {Promise<number>}
 */
async function waitForPortFile(portFile, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (fs.existsSync(portFile)) {
      const port = Number.parseInt(fs.readFileSync(portFile, 'utf8').trim(), 10);
      if (Number.isInteger(port) && port > 0) return port;
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 200);
    });
  }
  throw new Error('PocketIC did not start');
}

/**
 * Open the saved data once with PocketIC's incomplete-state option, then shut
 * the instance down cleanly so it writes a complete copy. dfx must be stopped.
 *
 * @param {string} pocketIcPath
 * @param {string} stateRoot
 * @returns {Promise<{ ok: true } | { ok: false, reason: string }>}
 */
export async function repairReplicaData(pocketIcPath, stateRoot) {
  if (!fs.existsSync(pocketIcPath)) {
    return { ok: false, reason: `PocketIC not found at ${pocketIcPath}` };
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ridefair-pocketic-'));
  const server = spawn(pocketIcPath, ['--port-file', path.join(tmp, 'port'), '--ttl', '300'], {
    stdio: 'ignore',
  });
  const exited = new Promise((resolve) => {
    server.on('exit', resolve);
    server.on('error', resolve);
  });

  try {
    const base = `http://127.0.0.1:${await waitForPortFile(path.join(tmp, 'port'), 30000)}`;
    const response = await fetch(`${base}/instances`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        // The saved data decides the real subnet layout; this only has to be valid.
        subnet_config_set: {
          nns: null,
          sns: null,
          ii: null,
          fiduciary: null,
          bitcoin: null,
          system: [],
          verified_application: [],
          application: [{ state_config: 'New', instruction_config: 'Production' }],
        },
        state_dir: stateRoot,
        nonmainnet_features: true,
        incomplete_state: 'Enabled',
      }),
      signal: AbortSignal.timeout(300000),
    });
    const body = await response.text();
    /** @type {unknown} */
    let parsed = null;
    try {
      parsed = JSON.parse(body);
    } catch {
      // Reported below with the raw body.
    }
    const instanceId =
      typeof parsed === 'object' && parsed !== null && 'Created' in parsed
        ? /** @type {{ Created: { instance_id?: unknown } }} */ (parsed).Created.instance_id
        : undefined;
    if (typeof instanceId !== 'number') {
      return { ok: false, reason: body.slice(0, 300) || `PocketIC returned ${response.status}` };
    }

    const closed = await fetch(`${base}/instances/${instanceId}`, {
      method: 'DELETE',
      signal: AbortSignal.timeout(300000),
    });
    if (!closed.ok) {
      return { ok: false, reason: `PocketIC could not save the repaired data (${closed.status})` };
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  } finally {
    server.kill('SIGTERM');
    await exited;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
