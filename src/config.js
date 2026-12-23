// -----------------------------------------------------------------------------
// Integration configuration.
//
// Filled in by the user in Gladys, from the `config_schema` of
// `gladys-assistant-integration.json`. This module provides the defaults (they
// MUST match the manifest `default` values, test/manifest.test.js checks it)
// and normalizes the received object, so the rest of the code never deals with
// `undefined` nor with a boolean typed as a string.
// -----------------------------------------------------------------------------

/** Languages of the feature names and of the texts the container produces. */
export const LANGUAGES = ['en', 'fr', 'de', 'es'];

/** Refresh intervals offered, in seconds (select values are strings). */
export const POLL_INTERVALS = ['60', '120', '300', '600'];

export const DEFAULT_CONFIG = {
  meshcentral_url: '',
  username: '',
  password: '',
  groups: '',
  accept_self_signed: false,
  poll_interval: '60',
  allow_power_actions: false,
  language: 'fr',
};

/** The config keys that hold a secret: never logged, never shown. */
export const SECRET_KEYS = ['password'];

const bool = (value, fallback) =>
  typeof value === 'boolean'
    ? value
    : value === 'true'
      ? true
      : value === 'false'
        ? false
        : fallback;

/**
 * Merge the user config with the defaults, with the right types.
 * @param {Record<string, unknown>} [raw] config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const config = { ...DEFAULT_CONFIG };
  for (const key of ['meshcentral_url', 'username', 'groups']) {
    config[key] = typeof raw[key] === 'string' ? raw[key].trim() : DEFAULT_CONFIG[key];
  }
  // A password may start or end with a space: kept as typed.
  config.password = typeof raw.password === 'string' ? raw.password : '';
  config.poll_interval = POLL_INTERVALS.includes(String(raw.poll_interval))
    ? String(raw.poll_interval)
    : DEFAULT_CONFIG.poll_interval;
  config.language = LANGUAGES.includes(raw.language) ? raw.language : DEFAULT_CONFIG.language;
  for (const key of ['accept_self_signed', 'allow_power_actions']) {
    config[key] = bool(raw[key], DEFAULT_CONFIG[key]);
  }
  return config;
}

/** Whether the config holds what is needed to connect. */
export function isConfigured(config) {
  return Boolean(config.meshcentral_url && config.username && config.password);
}

/** Milliseconds between two reads of MeshCentral. */
export function pollIntervalMs(config) {
  return Number(config.poll_interval) * 1000;
}

/**
 * The device groups to follow, as typed by the user: names, separated by
 * commas or semicolons, compared without case. Empty: every group.
 * @param {{ groups: string }} config
 * @returns {string[]}
 */
export function groupFilter(config) {
  return config.groups
    .split(/[,;]/)
    .map((group) => group.trim().toLowerCase())
    .filter(Boolean);
}
