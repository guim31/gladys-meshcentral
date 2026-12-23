// -----------------------------------------------------------------------------
// A complete test world: the fake MeshCentral, the SDK's fake Gladys and the
// integration, wired like index.js does, without timers (the tests drive the
// reads) and with a logger that records every line.
// -----------------------------------------------------------------------------

import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createApp } from '../../src/app.js';
import { PASSWORD, USERNAME, createMeshState, startFakeMeshCentral } from './fakeMeshCentral.js';

export function createRecordingLogger() {
  const lines = [];
  const at =
    (level) =>
    (...args) => {
      lines.push({
        level,
        text: args.map((a) => (a instanceof Error ? a.message : String(a))).join(' '),
      });
    };
  return {
    lines,
    debug: at('debug'),
    info: at('info'),
    warn: at('warn'),
    error: at('error'),
    child: () => createRecordingLogger(),
    /** The lines of a level and above. */
    at(level) {
      const order = ['debug', 'info', 'warn', 'error'];
      return lines.filter((l) => order.indexOf(l.level) >= order.indexOf(level));
    },
  };
}

/** Wait until `condition()` holds, letting the real I/O of the fake server run. */
export async function until(condition, what) {
  for (let i = 0; i < 2000; i += 1) {
    if (condition()) return;
    await new Promise((resolve) => setImmediate(resolve));
  }
  throw new Error(`timed out waiting for ${what}`);
}

/**
 * @param {object} [options]
 * @param {object} [options.config] overrides of the integration config
 * @param {object[]} [options.devices] devices "created by the user" in Gladys
 * @param {ReturnType<typeof createMeshState>} [options.state]
 * @param {() => number} [options.now]
 * @param {boolean} [options.timers] run the refresh timers
 * @param {boolean} [options.connect] connect Gladys at once
 */
export async function createWorld({
  config = {},
  devices = [],
  state,
  now = () => Date.UTC(2026, 10, 2, 9, 0, 0),
  timers = false,
  connect = true,
} = {}) {
  const mesh = await startFakeMeshCentral({ state: state ?? createMeshState() });
  const fullConfig = {
    meshcentral_url: mesh.url,
    username: USERNAME,
    password: PASSWORD,
    ...config,
  };
  const gladys = createFakeGladys({ config: fullConfig, devices });
  const logger = createRecordingLogger();
  const app = createApp({ gladys, timers, logger, now, timeZone: 'UTC' });
  app.register();
  if (connect) {
    await gladys.connect();
  }
  return {
    mesh,
    gladys,
    app,
    logger,
    config: fullConfig,
    /** The devices of the Discovery tab, "added to Gladys" (all, or the filtered ones). */
    async addDevices(filter = () => true) {
      const chosen = gladys.fake.discoveredDevices.filter(filter);
      for (const device of chosen) {
        await gladys.fake.deviceCreated(structuredClone(device));
      }
      return chosen;
    },
    async close() {
      app.stop();
      await gladys.disconnect();
      await mesh.close();
    },
  };
}
