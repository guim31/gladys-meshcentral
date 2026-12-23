// -----------------------------------------------------------------------------
// MeshCentral control channel: the WebSocket `control.ashx`, the one the web
// interface and the official `meshctrl.js` use.
//
// - Authentication by the `x-meshauth` header: base64(user),base64(password),
//   as meshctrl.js does. A login token created in MeshCentral (My Account →
//   Login tokens) is a user `~t:...` and a password: it works the same way and
//   bypasses two-factor authentication.
// - The server greets with `serverinfo` then `userinfo` once the login is
//   accepted, or with `{ action: 'close', cause: 'noauth', msg }` before
//   closing the socket when it is refused.
// - Requests carry a `responseid` the server copies into its answer; a few
//   commands (`meshes`, `lastconnects`) answer without it, matched by action.
// - The server pushes `{ action: 'event', event }` for the device groups the
//   account can see (a device connects or disconnects, is added, renamed...).
//
// The password never leaves this module but in the header, and is never part
// of an error message.
// -----------------------------------------------------------------------------

import WebSocket from 'ws';
import { ERROR_KINDS, MeshError } from './errors.js';

/** TLS error codes that mean "the certificate was refused". */
const CERTIFICATE_CODES = new Set([
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'CERT_HAS_EXPIRED',
  'CERT_NOT_YET_VALID',
  'ERR_TLS_CERT_ALTNAME_INVALID',
]);

/**
 * The control.ashx address from what the user typed: the address MeshCentral
 * is opened with, `https://` assumed, a domain path kept.
 * @param {string} typed
 * @returns {string}
 */
export function controlUrl(typed) {
  let text = String(typed ?? '').trim();
  if (text === '') {
    throw new MeshError(ERROR_KINDS.BAD_URL, 'empty address');
  }
  if (!/^[a-z]+:\/\//i.test(text)) {
    text = `https://${text}`;
  }
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new MeshError(ERROR_KINDS.BAD_URL, 'invalid address');
  }
  const protocol = { 'https:': 'wss:', 'wss:': 'wss:', 'http:': 'ws:', 'ws:': 'ws:' }[url.protocol];
  if (!protocol || !url.hostname) {
    throw new MeshError(ERROR_KINDS.BAD_URL, 'invalid address');
  }
  url.protocol = protocol;
  // Credentials typed in the address would be sent in clear: never.
  url.username = '';
  url.password = '';
  url.search = '';
  url.hash = '';
  let path = url.pathname.replace(/\/+(control\.ashx)?$/i, '');
  // The web interface pages are not part of the domain path.
  path = path.replace(/\/(login|default)\.(htm|html|aspx)$/i, '');
  url.pathname = `${path}/control.ashx`;
  return url.toString();
}

const b64 = (text) => Buffer.from(String(text), 'utf8').toString('base64');

/** The kind of a refusal sent by the server before it closes the socket. */
function refusalKind(message) {
  if (message.cause === 'noauth' && ['tokenrequired', '2farequired'].includes(message.msg)) {
    return ERROR_KINDS.TWO_FACTOR;
  }
  // The address of Gladys is not in the allowed list of the server.
  if (message.cause === 'noauth' && message.msg === 'noauth-5') {
    return ERROR_KINDS.ADDRESS_NOT_ALLOWED;
  }
  if (message.cause === 'noauth') return ERROR_KINDS.AUTH;
  if (message.cause === 'banned' || message.cause === 'locked') return ERROR_KINDS.BANNED;
  if (message.cause === 'notools') return ERROR_KINDS.NO_TOOLS;
  if (message.cause === 'emailvalidation') return ERROR_KINDS.AUTH;
  return ERROR_KINDS.REFUSED;
}

function transportError(err) {
  const code = err?.code ?? err?.cause?.code;
  if (CERTIFICATE_CODES.has(code)) {
    return new MeshError(ERROR_KINDS.CERTIFICATE, code);
  }
  return new MeshError(ERROR_KINDS.NETWORK, code ?? err?.message ?? 'network error');
}

/**
 * @param {object} options
 * @param {string} options.url the address typed by the user
 * @param {string} options.username
 * @param {string} options.password
 * @param {boolean} [options.acceptSelfSigned]
 * @param {number} [options.timeoutMs] connection and request timeout
 */
export function createMeshClient({
  url,
  username,
  password,
  acceptSelfSigned = false,
  timeoutMs = 15000,
  keepaliveMs = 30000,
}) {
  /** @type {WebSocket | null} */
  let socket = null;
  let userinfo = null;
  let serverinfo = null;
  let counter = 0;
  let closedByUs = false;
  let keepalive = null;
  /** responseid or action -> { resolve, reject, timer } */
  const pending = new Map();
  const eventListeners = new Set();
  const closeListeners = new Set();

  function failPending(error) {
    for (const entry of pending.values()) {
      clearTimeout(entry.timer);
      entry.reject(error);
    }
    pending.clear();
  }

  /**
   * A proxy closes an idle WebSocket (nginx after 60 s) and a dead TCP link
   * goes unnoticed: a ping every keepaliveMs, and no pong by the next one
   * closes the channel, which the app sees and reopens.
   */
  function startKeepalive(ws) {
    let alive = true;
    ws.on('pong', () => {
      alive = true;
    });
    clearInterval(keepalive);
    keepalive = setInterval(() => {
      if (!alive) {
        ws.terminate();
        return;
      }
      alive = false;
      try {
        ws.ping();
      } catch {
        // closing
      }
    }, keepaliveMs);
    keepalive.unref?.();
  }

  function onMessage(raw) {
    let message;
    try {
      message = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!message || typeof message !== 'object') return;
    if (message.action === 'event' && message.event) {
      const { event } = message;
      // The rights of the account changed (a group shared, a right removed).
      if (
        event.action === 'accountchange' &&
        event.account &&
        userinfo &&
        event.account._id === userinfo._id
      ) {
        userinfo = event.account;
      }
      for (const listener of eventListeners) listener(event);
      return;
    }
    if (message.action === 'userinfo' && message.userinfo) {
      userinfo = message.userinfo;
    }
    const key =
      message.responseid !== undefined && pending.has(`id:${message.responseid}`)
        ? `id:${message.responseid}`
        : `action:${message.action}`;
    const entry = pending.get(key);
    if (entry) {
      pending.delete(key);
      clearTimeout(entry.timer);
      entry.resolve(message);
    }
  }

  return {
    /**
     * Open the control channel and log in.
     * @returns {Promise<{ userinfo: object, serverinfo: object | null }>}
     */
    connect() {
      const address = controlUrl(url);
      closedByUs = false;
      return new Promise((resolve, reject) => {
        let settled = false;
        const settle = (error) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (error) {
            closedByUs = true;
            try {
              ws.terminate();
            } catch {
              // already closed
            }
            socket = null;
            reject(error);
          } else {
            startKeepalive(ws);
            resolve({ userinfo, serverinfo });
          }
        };
        const ws = new WebSocket(address, {
          headers: { 'x-meshauth': `${b64(username)},${b64(password)}` },
          rejectUnauthorized: !acceptSelfSigned,
          handshakeTimeout: timeoutMs,
          followRedirects: false,
          perMessageDeflate: true,
        });
        socket = ws;
        const timer = setTimeout(
          () => settle(new MeshError(ERROR_KINDS.TIMEOUT, 'no greeting from the server')),
          timeoutMs,
        );
        timer.unref?.();
        ws.on('unexpected-response', (req, res) => {
          const status = res.statusCode;
          res.resume?.();
          settle(
            new MeshError(
              status === 404 || (status >= 300 && status < 400)
                ? ERROR_KINDS.NOT_MESHCENTRAL
                : ERROR_KINDS.REFUSED,
              `HTTP ${status}`,
            ),
          );
        });
        ws.on('error', (err) => settle(transportError(err)));
        ws.on('message', (raw) => {
          if (!settled) {
            let message = null;
            try {
              message = JSON.parse(raw.toString());
            } catch {
              // not JSON: ignored below
            }
            if (message?.action === 'serverinfo') {
              serverinfo = message.serverinfo ?? null;
              return;
            }
            if (message?.action === 'close') {
              settle(new MeshError(refusalKind(message), message.msg ?? message.cause ?? 'closed'));
              return;
            }
            if (message?.action === 'userinfo' && message.userinfo) {
              userinfo = message.userinfo;
              settle(null);
              return;
            }
            return;
          }
          onMessage(raw);
        });
        ws.on('close', () => {
          if (!settled) {
            // An unknown domain path is closed at once, without a word.
            settle(new MeshError(ERROR_KINDS.NOT_MESHCENTRAL, 'connection closed by the server'));
            return;
          }
          if (socket === ws) {
            socket = null;
            clearInterval(keepalive);
            keepalive = null;
          }
          failPending(new MeshError(ERROR_KINDS.NETWORK, 'connection closed'));
          if (!closedByUs) {
            for (const listener of closeListeners) listener();
          }
        });
      });
    },

    /**
     * Send a command and wait for its answer.
     * @param {object} command `{ action, ... }`
     * @param {{ byAction?: boolean }} [options] the server answers without the responseid
     * @returns {Promise<object>}
     */
    request(command, { byAction = false } = {}) {
      if (!socket || socket.readyState !== WebSocket.OPEN) {
        return Promise.reject(new MeshError(ERROR_KINDS.NETWORK, 'not connected'));
      }
      const key = byAction ? `action:${command.action}` : null;
      // The same question in flight, answered without responseid: share it.
      if (key && pending.has(key)) {
        return pending.get(key).promise;
      }
      counter += 1;
      const responseid = `gladys-${counter}`;
      const slot = key ?? `id:${responseid}`;
      const entry = {};
      entry.promise = new Promise((resolve, reject) => {
        entry.resolve = resolve;
        entry.reject = reject;
      });
      entry.timer = setTimeout(() => {
        if (pending.get(slot) === entry) pending.delete(slot);
        entry.reject(new MeshError(ERROR_KINDS.TIMEOUT, `no answer to ${command.action}`));
      }, timeoutMs);
      entry.timer.unref?.();
      pending.set(slot, entry);
      socket.send(JSON.stringify({ ...command, responseid }), (err) => {
        if (err && pending.get(slot) === entry) {
          pending.delete(slot);
          clearTimeout(entry.timer);
          entry.reject(transportError(err));
        }
      });
      return entry.promise;
    },

    /** @param {(event: object) => void} listener */
    onEvent(listener) {
      eventListeners.add(listener);
    },

    /** @param {() => void} listener called when the server closes the channel */
    onClose(listener) {
      closeListeners.add(listener);
    },

    get connected() {
      return Boolean(socket && socket.readyState === WebSocket.OPEN && userinfo);
    },

    get userinfo() {
      return userinfo;
    },

    close() {
      closedByUs = true;
      clearInterval(keepalive);
      keepalive = null;
      failPending(new MeshError(ERROR_KINDS.NETWORK, 'connection closed'));
      if (socket) {
        try {
          socket.close();
        } catch {
          // already closed
        }
      }
      socket = null;
      eventListeners.clear();
      closeListeners.clear();
    },
  };
}
