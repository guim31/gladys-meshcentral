// -----------------------------------------------------------------------------
// The Gladys devices built from a read of MeshCentral.
//
// - One device per computer of the followed groups ("computer"): online (its
//   MeshAgent is connected), user session open, logged-in users, operating
//   system, last seen, uptime.
// - One summary device ("server"): computers online and offline.
//
// External ids are forever: `ext:<selector>:computer:<key>`, the key being
// the MeshCentral node id as 96 hex digits (src/meshcentral/model.js), and
// `ext:<selector>:server:meshcentral`. A feature never moves from one device
// to another (CLAUDE.md, the UniFi lesson).
//
// Everything is read-only: wake, restart and shutdown are actions, behind
// their own option, never a switch a voice assistant or a misclick could flip.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { LOCALES, NAMES, VALUES, pick } from './i18n.js';

export const COMPUTER = 'computer';
export const SERVER = 'server';
export const SERVER_KEY = 'meshcentral';

export const FEATURE = {
  ONLINE: 'online',
  SESSION: 'session',
  USERS: 'users',
  OS: 'os',
  LAST_SEEN: 'last_seen',
  UPTIME: 'uptime',
  COMPUTERS_ONLINE: 'computers_online',
  COMPUTERS_OFFLINE: 'computers_offline',
};

/** Longest text published: Gladys keeps text states short. */
const MAX_TEXT = 200;

// Gladys schedules the fallback onPoll once a minute; the container's own
// timer and the MeshCentral events do the work (src/app.js).
const POLLING = { should_poll: true, poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES };

const sensor = (externalId, name, category, type, { unit, min = 0, max, history = true } = {}) => ({
  name,
  external_id: externalId,
  category,
  type,
  ...(unit ? { unit } : {}),
  min,
  max,
  read_only: true,
  has_feedback: false,
  keep_history: history,
});

const binary = (id, name) =>
  sensor(id, name, DEVICE_FEATURE_CATEGORIES.INPUT, DEVICE_FEATURE_TYPES.SENSOR.BINARY, {
    max: 1,
  });

const textFeature = (id, name) =>
  sensor(id, name, DEVICE_FEATURE_CATEGORIES.TEXT, DEVICE_FEATURE_TYPES.TEXT.TEXT, {
    max: 0,
    history: false,
  });

const counter = (id, name) =>
  sensor(id, name, DEVICE_FEATURE_CATEGORIES.COUNTER_SENSOR, DEVICE_FEATURE_TYPES.SENSOR.INTEGER, {
    max: 100000,
  });

const names = (config) => NAMES[config.language] ?? NAMES.en;

/**
 * @param {object} gladys GladysIntegration
 * @param {import('./meshcentral/model.js').Computer} computer
 * @param {object} config normalized config
 */
export function buildComputerDevice(gladys, computer, config) {
  const ids = gladys.externalIds(COMPUTER, computer.key);
  const n = names(config);
  const params = [{ name: 'MESHCENTRAL_GROUP', value: computer.groupName }];
  if (computer.ip) params.push({ name: 'IP_ADDRESS', value: computer.ip });
  return {
    name: computer.name,
    external_id: ids.device,
    model: 'MeshAgent',
    ...POLLING,
    params,
    features: [
      binary(ids.feature(FEATURE.ONLINE), n.online),
      binary(ids.feature(FEATURE.SESSION), n.session),
      textFeature(ids.feature(FEATURE.USERS), n.users),
      textFeature(ids.feature(FEATURE.OS), n.os),
      textFeature(ids.feature(FEATURE.LAST_SEEN), n.lastSeen),
      sensor(
        ids.feature(FEATURE.UPTIME),
        n.uptime,
        DEVICE_FEATURE_CATEGORIES.DURATION,
        DEVICE_FEATURE_TYPES.DURATION.INTEGER,
        // Hours: the value changes once an hour, not at every reading.
        { unit: DEVICE_FEATURE_UNITS.HOURS, max: 1000000 },
      ),
    ],
  };
}

/**
 * @param {object} gladys
 * @param {object} config
 */
export function buildServerDevice(gladys, config) {
  const ids = gladys.externalIds(SERVER, SERVER_KEY);
  const n = names(config);
  return {
    name: 'MeshCentral',
    external_id: ids.device,
    model: 'MeshCentral',
    ...POLLING,
    params: [],
    features: [
      counter(ids.feature(FEATURE.COMPUTERS_ONLINE), n.computersOnline),
      counter(ids.feature(FEATURE.COMPUTERS_OFFLINE), n.computersOffline),
    ],
  };
}

/**
 * Parse one of our device external ids.
 * @param {object} gladys
 * @param {string} externalId
 * @returns {{ kind: string, key: string } | null}
 */
export function parseDeviceId(gladys, externalId) {
  const prefix = gladys.externalId('');
  if (typeof externalId !== 'string' || !externalId.startsWith(prefix)) {
    return null;
  }
  const [kind, key, rest] = externalId.slice(prefix.length).split(':');
  if (rest !== undefined) return null;
  if (kind === SERVER && key === SERVER_KEY) return { kind, key };
  if (kind === COMPUTER && /^[0-9a-f]{32,128}$/.test(key ?? '')) return { kind, key };
  return null;
}

/**
 * The devices of the Discovery tab: the summary, then every computer of the
 * followed groups.
 * @param {object} gladys
 * @param {import('./meshcentral/model.js').Snapshot} snapshot
 * @param {object} config
 */
export function buildDiscoveredDevices(gladys, snapshot, config) {
  return [
    buildServerDevice(gladys, config),
    ...snapshot.computers.map((computer) => buildComputerDevice(gladys, computer, config)),
  ];
}

/**
 * A date as the user reads it, in the time zone of Gladys (TZ).
 * @param {number} ms
 * @param {string} language
 * @param {string} [timeZone]
 */
export function formatDate(ms, language, timeZone) {
  return new Intl.DateTimeFormat(LOCALES[language] ?? LOCALES.en, {
    dateStyle: 'short',
    timeStyle: 'short',
    ...(timeZone ? { timeZone } : {}),
  }).format(new Date(ms));
}

const clip = (value) => (value.length > MAX_TEXT ? `${value.slice(0, MAX_TEXT - 1)}…` : value);

/**
 * Every value the snapshot gives, by feature external id. Values that are
 * not known are absent, never invented.
 * @param {object} gladys
 * @param {import('./meshcentral/model.js').Snapshot} snapshot
 * @param {object} config
 * @param {{ now: number, timeZone?: string }} clock
 * @returns {Map<string, number|string>}
 */
export function featureValues(gladys, snapshot, config, { now, timeZone }) {
  const values = new Map();
  const language = config.language;
  const server = gladys.externalIds(SERVER, SERVER_KEY);
  const online = snapshot.computers.filter((computer) => computer.online).length;
  values.set(server.feature(FEATURE.COMPUTERS_ONLINE), online);
  values.set(server.feature(FEATURE.COMPUTERS_OFFLINE), snapshot.computers.length - online);

  for (const computer of snapshot.computers) {
    const ids = gladys.externalIds(COMPUTER, computer.key);
    values.set(ids.feature(FEATURE.ONLINE), computer.online ? 1 : 0);
    if (computer.os) values.set(ids.feature(FEATURE.OS), clip(computer.os));
    // An offline agent reports no session: none is open as far as anyone knows.
    const users = computer.online ? computer.users : [];
    values.set(ids.feature(FEATURE.SESSION), users.length > 0 ? 1 : 0);
    values.set(
      ids.feature(FEATURE.USERS),
      users.length > 0 ? clip(users.join(', ')) : pick(VALUES.nobody, language),
    );
    if (computer.online) {
      values.set(ids.feature(FEATURE.LAST_SEEN), pick(VALUES.now, language));
      if (computer.bootTime !== null && computer.bootTime <= now) {
        values.set(
          ids.feature(FEATURE.UPTIME),
          Math.min(Math.floor((now - computer.bootTime) / 3600000), 1000000),
        );
      }
    } else if (computer.lastChange !== null) {
      values.set(
        ids.feature(FEATURE.LAST_SEEN),
        formatDate(computer.lastChange, language, timeZone),
      );
    }
  }
  return values;
}
