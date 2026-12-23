// -----------------------------------------------------------------------------
// Power commands: wake (Wake-on-LAN through MeshCentral), restart, shut down.
//
// Off by default (their own option in the configuration), and actions — a
// button of the Configuration screen or a scene action — never a device
// switch: shutting a computer down by a misclick or a voice assistant loses
// its user's work. One info line per command, never a secret.
//
// MeshCentral answers "ok" to a restart or shutdown even when the account
// lacks the right (meshuser.js, `poweraction`): the rights are checked here,
// from the links of the account, before anything is sent.
//
// Gladys shows in green what a handler returns and in red what it throws:
// every failure throws an ActionFailure whose message is the multi-language
// object.
// -----------------------------------------------------------------------------

import { RIGHT_NAMES, TEXT, localized, withReason } from './i18n.js';
import { COMPUTER, parseDeviceId } from './devices.js';
import { RIGHTS, hasRight } from './meshcentral/model.js';
import { ERROR_KINDS, MeshError } from './meshcentral/errors.js';

/** A refused command: `message` is `{ en, fr, de, es }`. */
export class ActionFailure extends Error {
  constructor(text) {
    super(text.en);
    this.name = 'ActionFailure';
    this.message = text;
  }
}

/** MeshCentral power action types (meshuser.js `poweraction`). */
const POWER = { SHUTDOWN: 2, RESTART: 3 };

/**
 * @param {object} options
 * @param {object} options.gladys
 * @param {() => object} options.getConfig
 * @param {() => Promise<{ client: object, snapshot: object | null }>} options.session
 *   the MeshCentral client and the latest read (filtered on the followed groups)
 * @param {() => void} options.refresh read MeshCentral again soon
 * @param {{ info: Function }} options.logger
 */
export function createCommands({ gladys, getConfig, session, refresh, logger }) {
  const fail = (entry, vars) => {
    throw new ActionFailure(localized(entry, vars));
  };

  /** The computer a command targets, after the common checks. */
  async function target(fields, right) {
    if (!getConfig().allow_power_actions) {
      fail(TEXT.actionsDisabled);
    }
    if (!fields?.device) {
      fail(TEXT.noDevice);
    }
    const parsed = parseDeviceId(gladys, fields.device);
    if (!parsed || parsed.kind !== COMPUTER) {
      fail(TEXT.notComputer);
    }
    let state;
    try {
      state = await session();
    } catch (err) {
      if (err instanceof ActionFailure) throw err;
      throw new ActionFailure(withReason(TEXT.unreachable, err));
    }
    if (!state.snapshot) {
      fail(TEXT.notReady);
    }
    const computer = state.snapshot.computers.find((c) => c.key === parsed.key);
    if (!computer) {
      fail(TEXT.unknownDevice);
    }
    if (computer.rights !== null && !hasRight(computer.rights, right.bit)) {
      throw new ActionFailure(
        localized(TEXT.noRight, (lang) => ({
          right: RIGHT_NAMES[right.name][lang],
          group: computer.groupName,
        })),
      );
    }
    return { client: state.client, computer };
  }

  async function send(client, command) {
    try {
      return await client.request(command);
    } catch (err) {
      throw new ActionFailure(withReason(TEXT.commandFailed, err));
    }
  }

  async function power(fields, actiontype, done, label) {
    const { client, computer } = await target(fields, {
      name: 'resetOff',
      bit: RIGHTS.RESET_OFF,
    });
    if (!computer.online) {
      fail(TEXT.offline, { device: computer.name });
    }
    const answer = await send(client, {
      action: 'poweraction',
      nodeids: [computer.nodeId],
      actiontype,
    });
    if (answer.result !== undefined && answer.result !== 'ok') {
      throw new ActionFailure(
        withReason(TEXT.commandFailed, new MeshError(ERROR_KINDS.REFUSED, String(answer.result))),
      );
    }
    logger.info(`Command: ${label} of ${computer.name}`);
    refresh();
    return localized(done, { device: computer.name });
  }

  return {
    /** @param {{ device?: string }} fields */
    async wake(fields = {}) {
      const { client, computer } = await target(fields, { name: 'wake', bit: RIGHTS.WAKE });
      if (computer.online) {
        return localized(TEXT.alreadyOnline, { device: computer.name });
      }
      const answer = await send(client, { action: 'wakedevices', nodeids: [computer.nodeId] });
      const result = String(answer.result ?? '');
      const used = result.match(/^Used (\d+) device/);
      if (!used) {
        if (/MAC|network information/i.test(result)) {
          fail(TEXT.wakeNoMac, { device: computer.name });
        }
        throw new ActionFailure(
          withReason(TEXT.commandFailed, new MeshError(ERROR_KINDS.REFUSED, result || 'no answer')),
        );
      }
      logger.info(`Command: wake of ${computer.name}`);
      refresh();
      return localized(TEXT.wakeSent, { device: computer.name, relays: Number(used[1]) });
    },

    /** @param {{ device?: string }} fields */
    restart(fields = {}) {
      return power(fields, POWER.RESTART, TEXT.restartSent, 'restart');
    },

    /** @param {{ device?: string }} fields */
    shutdown(fields = {}) {
      return power(fields, POWER.SHUTDOWN, TEXT.shutdownSent, 'shutdown');
    },
  };
}
