// -----------------------------------------------------------------------------
// Why MeshCentral could not be read. The kind drives the message shown to the
// user (src/i18n.js, REASONS) and whether the integration tries again by
// itself: a refused login is never retried on a timer, since MeshCentral bans
// an address after 10 failed logins in 10 minutes (settings.maxInvalidLogin).
// -----------------------------------------------------------------------------

export const ERROR_KINDS = {
  BAD_URL: 'bad_url',
  AUTH: 'auth',
  TWO_FACTOR: 'two_factor',
  BANNED: 'banned',
  NO_TOOLS: 'no_tools',
  ADDRESS_NOT_ALLOWED: 'address_not_allowed',
  CERTIFICATE: 'certificate',
  NOT_MESHCENTRAL: 'not_meshcentral',
  NETWORK: 'network',
  TIMEOUT: 'timeout',
  REFUSED: 'refused',
};

/** Failures a new attempt with the same configuration cannot fix. */
export const FINAL_KINDS = new Set([
  ERROR_KINDS.BAD_URL,
  ERROR_KINDS.AUTH,
  ERROR_KINDS.TWO_FACTOR,
  ERROR_KINDS.BANNED,
  ERROR_KINDS.NO_TOOLS,
  ERROR_KINDS.ADDRESS_NOT_ALLOWED,
]);

export class MeshError extends Error {
  /**
   * @param {string} kind one of ERROR_KINDS
   * @param {string} detail technical detail, never a secret
   */
  constructor(kind, detail) {
    super(`${kind}: ${detail}`);
    this.name = 'MeshError';
    this.kind = kind;
    this.detail = detail;
  }
}
