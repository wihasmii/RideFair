#!/usr/bin/env node
/**
 * Shut the local ICP replica down cleanly.
 *
 * `npm run demo` leaves the replica running between demos. If the computer
 * restarts while it is running, its saved data is left incomplete (the next
 * `npm run demo` repairs it). Run this before shutting down to avoid that.
 */

import { spawnSync } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const canistersDir = path.join(root, 'ridefair-canisters');

/**
 * @param {number} port
 * @returns {Promise<boolean>}
 */
function portOpen(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: '127.0.0.1' });
    const finish = (open) => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(1000);
    socket.on('connect', () => finish(true));
    socket.on('error', () => finish(false));
    socket.on('timeout', () => finish(false));
  });
}

const ping = spawnSync('dfx', ['ping'], { cwd: canistersDir, stdio: 'ignore', timeout: 15000 });
if (ping.error) {
  console.error('dfx is not installed, so there is no replica to stop.');
  process.exit(1);
}
if (ping.status !== 0) {
  console.log('The ICP replica is not running.');
} else {
  console.log('Stopping the ICP replica…');
  const stop = spawnSync('dfx', ['stop'], { cwd: canistersDir, stdio: 'inherit', timeout: 60000 });
  if (stop.status !== 0) {
    console.error('dfx stop failed. Its data may need a repair on the next npm run demo.');
    process.exit(1);
  }
  console.log('The ICP replica stopped cleanly. Your accounts and rides are saved.');
}

if ((await portOpen(8081)) || (await portOpen(3001))) {
  console.log(
    'The web app or GPS aggregator is still running. Press Ctrl+C in the npm run demo terminal to stop them.'
  );
}
console.log('Postgres keeps running. Stop it with docker compose down if the demo started it.');
