import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  POCKET_IC_FAILURE,
  backupDirFor,
  dfxNetworkDir,
  replicaDataDir,
  resetReplicaData,
} from './replica-state.mjs';

/**
 * @param {string} networkDir
 * @param {string} stateRoot
 */
function writeConfig(networkDir, stateRoot) {
  fs.mkdirSync(networkDir, { recursive: true });
  fs.writeFileSync(
    path.join(networkDir, 'replica-effective-config.json'),
    JSON.stringify({ type: 'pocket_ic', config: { state_manager: { state_root: stateRoot } } })
  );
}

function tempNetworkDir() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'ridefair-replica-test-'));
  return { base, networkDir: path.join(base, 'dfx/network/local') };
}

test('finds the dfx network folder on Linux and macOS', () => {
  assert.equal(dfxNetworkDir({}, 'linux', '/home/a'), '/home/a/.local/share/dfx/network/local');
  assert.equal(
    dfxNetworkDir({ XDG_DATA_HOME: '/data' }, 'linux', '/home/a'),
    '/data/dfx/network/local'
  );
  assert.equal(
    dfxNetworkDir({}, 'darwin', '/Users/a'),
    '/Users/a/Library/Application Support/org.dfinity.dfx/network/local'
  );
});

test('recognizes the error dfx prints when PocketIC rejects saved data', () => {
  assert.ok(
    POCKET_IC_FAILURE.test(
      'ERROR: Failed to initialize PocketIC: HTTP status client error (400 Bad Request) for url (http://localhost:42811/instances)'
    )
  );
  assert.ok(!POCKET_IC_FAILURE.test('Replica has not become healthy in 30s. Still waiting...'));
});

test('reads the replica data folder from the dfx config', () => {
  const { base, networkDir } = tempNetworkDir();
  const dataDir = path.join(networkDir, 'abc123');
  const stateRoot = path.join(dataDir, 'state/replicated_state');
  fs.mkdirSync(stateRoot, { recursive: true });
  writeConfig(networkDir, stateRoot);

  assert.equal(replicaDataDir(networkDir), dataDir);
  fs.rmSync(base, { recursive: true, force: true });
});

test('ignores a missing config, missing data, or data outside the network folder', () => {
  const { base, networkDir } = tempNetworkDir();
  assert.equal(replicaDataDir(networkDir), null);

  writeConfig(networkDir, path.join(networkDir, 'gone/state/replicated_state'));
  assert.equal(replicaDataDir(networkDir), null);

  const outside = path.join(base, 'elsewhere/state/replicated_state');
  fs.mkdirSync(outside, { recursive: true });
  writeConfig(networkDir, outside);
  assert.equal(replicaDataDir(networkDir), null);

  fs.rmSync(base, { recursive: true, force: true });
});

test('a reset keeps only the latest backup', () => {
  const { base, networkDir } = tempNetworkDir();
  const backupDir = backupDirFor(networkDir);
  assert.equal(backupDir, path.join(base, 'dfx/ridefair-replica-backup'));

  const first = path.join(networkDir, 'first');
  fs.mkdirSync(first, { recursive: true });
  fs.writeFileSync(path.join(first, 'marker'), 'first');
  resetReplicaData(first, backupDir);

  const second = path.join(networkDir, 'second');
  fs.mkdirSync(second, { recursive: true });
  fs.writeFileSync(path.join(second, 'marker'), 'second');
  resetReplicaData(second, backupDir);

  assert.equal(fs.existsSync(first), false);
  assert.equal(fs.existsSync(second), false);
  assert.equal(fs.readFileSync(path.join(backupDir, 'marker'), 'utf8'), 'second');
  fs.rmSync(base, { recursive: true, force: true });
});
