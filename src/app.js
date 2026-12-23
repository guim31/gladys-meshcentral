// -----------------------------------------------------------------------------
// The integration: keeps a control channel open to MeshCentral, reads it at
// the configured pace and on its events, and turns each read into device
// states, scene events, the Discovery list and the widget content.
//
// Refresh: MeshCentral pushes an event when an agent connects or disconnects,
// when a device is added, renamed or removed: the container reads again a
// moment later (one read for a burst of events). Its own timer reads at the
// configured interval as well, in case an event is missed. Gladys 5.2 does not
// reliably poll external devices (GladysAssistant/Gladys #3198, not fixed in
// 5.2.1), so the core's onPoll is only a fallback: it reads when the timer has
// not done it for 90 % of a period. One read is three requests, whatever the
// number of computers.
//
// A refused login is never retried on a timer, by an action or by a Gladys
// reconnection: MeshCentral bans an address after 10 failed logins in 10
// minutes. Saving the configuration or the connection test tries again.
//
// Logs: info is the lifecycle only (start, connection, MeshCentral or a
// computer lost and back, one line per command); a failure that repeats is
// written once, and once when it ends. The rest is debug (LOG_LEVEL=debug).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { groupFilter, isConfigured, normalizeConfig, pollIntervalMs } from './config.js';
import { createMeshClient } from './meshcentral/client.js';
import { ERROR_KINDS, FINAL_KINDS, MeshError } from './meshcentral/errors.js';
import { filterGroups, readSnapshot } from './meshcentral/model.js';
import { COMPUTER, buildDiscoveredDevices, featureValues, parseDeviceId } from './devices.js';
import { transitionEvents } from './events.js';
import { WIDGET, buildComputersContent } from './widgets.js';
import { ActionFailure, createCommands } from './commands.js';
import { createIssueLog } from './issues.js';
import { TEXT, localized, pick, reasonOf, withReason } from './i18n.js';

/** A value that does not change is published again at least this often. */
export const HEARTBEAT_MS = 6 * 60 * 60 * 1000;

/** Delay between a MeshCentral event and the read it causes (bursts coalesce). */
export const EVENT_DELAY_MS = 2000;

/** Delay before reconnecting when MeshCentral closes the channel. */
export const RECONNECT_DELAY_MS = 10000;

/**
 * After the channel comes back (MeshCentral restarted, network cut), the
 * agents take a while to reconnect: during this window states and scene
 * events are held, then compared with the read before the outage.
 */
export const RECONNECT_GRACE_MS = 3 * 60 * 1000;

/** The MeshCentral events that change what the integration shows. */
const RELEVANT_EVENTS = new Set([
  'nodeconnect',
  'changenode',
  'addnode',
  'removenode',
  'nodemeshchange',
  'createmesh',
  'meshchange',
  'deletemesh',
  'accountchange',
]);

/**
 * @param {object} options
 * @param {object} options.gladys GladysIntegration, or the SDK's fake Gladys
 * @param {boolean} [options.timers] run the refresh timers (tests turn them off)
 * @param {() => number} [options.now]
 * @param {string} [options.timeZone] time zone of the dates shown (TZ of Gladys by default)
 * @param {object} [options.logger]
 * @param {(config: object) => object} [options.createClient]
 */
export function createApp({
  gladys,
  timers = true,
  now = () => Date.now(),
  timeZone = process.env.TZ || undefined,
  logger = createLogger({ name: 'meshcentral' }),
  createClient = (config) =>
    createMeshClient({
      url: config.meshcentral_url,
      username: config.username,
      password: config.password,
      acceptSelfSigned: config.accept_self_signed,
    }),
}) {
  const issues = createIssueLog(logger);

  let config = normalizeConfig();
  /** @type {object | null} connected MeshCentral client */
  let connection = null;
  let snapshot = null;
  let lastError = null;
  /** The connection being opened, shared by concurrent callers. */
  let connecting = null;
  /** A refused login: no new attempt until the credentials change or a test. */
  let blocked = false;
  let credentialsKey = null;
  /** Bumped by restart(): a connection opened for an older config is dropped. */
  let generation = 0;
  let everConnected = false;
  /** The channel was lost after a read: the next connection opens a grace window. */
  let lost = false;
  let graceUntil = 0;
  /** The read before the outage, the reference of the events after the window. */
  let eventBase = null;
  let graceTimer = null;
  let connectingGeneration = -1;
  // Computer key -> last time a read saw it online (offline_minutes).
  const lastOnline = new Map();
  let lastReadAt = 0;
  let inFlight = null;
  let rerun = false;
  let timer = null;
  let eventTimer = null;
  let stopped = true;
  let statusKey = null;
  let discoveredFingerprint = null;
  let widgetFingerprint = null;
  // Computer key -> when this container saw it go offline (logs, back-online event).
  const offline = new Map();

  // --- Gladys side ----------------------------------------------------------

  async function setStatus(key, connected, message) {
    if (statusKey === key) return;
    statusKey = key;
    await gladys.setConnectionStatus(connected, message).catch((err) => {
      statusKey = null;
      logger.debug(`setConnectionStatus failed (${err.message})`);
    });
  }

  /** Our devices the user added to Gladys. */
  function createdDevices() {
    return (gladys.devices ?? []).filter((device) => parseDeviceId(gladys, device.external_id));
  }

  /** The name given in Gladys to a computer, by key. */
  function nameOf(key) {
    const externalId = gladys.externalIds(COMPUTER, key).device;
    return (gladys.devices ?? []).find((d) => d.external_id === externalId)?.name ?? null;
  }

  /**
   * Publish the states of the devices added to Gladys, changed values only
   * (plus the heartbeat). `onlyDevice` limits it to one device.
   */
  async function publishStates(onlyDevice = null) {
    if (!snapshot) return;
    const created = createdDevices().filter(
      (device) => !onlyDevice || device.external_id === onlyDevice,
    );
    if (created.length === 0) return;
    const values = featureValues(gladys, shown(), config, { now: now(), timeZone });
    const states = [];
    for (const device of created) {
      for (const feature of device.features ?? []) {
        const value = values.get(feature.external_id);
        if (typeof value === 'number') {
          states.push({ device_feature_external_id: feature.external_id, state: value });
        } else if (typeof value === 'string' && value !== '') {
          states.push({ device_feature_external_id: feature.external_id, text: value });
        }
      }
    }
    if (states.length === 0) return;
    try {
      const { count } = await gladys.publishChangedStates(states, { heartbeat: HEARTBEAT_MS });
      logger.debug(`${count} state(s) published`);
      issues.ok('states', 'States are accepted by Gladys again');
    } catch (err) {
      issues.fail('states', `Publishing the states failed (${err.message})`);
    }
  }

  async function publishDiscovered({ force = false } = {}) {
    if (!snapshot) return;
    const devices = buildDiscoveredDevices(gladys, snapshot, config);
    const fingerprint = JSON.stringify(devices);
    if (!force && fingerprint === discoveredFingerprint) return;
    try {
      await gladys.publishDiscoveredDevices(devices);
      discoveredFingerprint = fingerprint;
      issues.ok('discovery', 'Discovered devices accepted by Gladys again');
    } catch (err) {
      issues.fail('discovery', `Publishing the discovered devices failed (${err.message})`);
    }
  }

  /** What Gladys is shown: the read before the outage while the agents reconnect. */
  function shown() {
    return now() < graceUntil && eventBase ? eventBase : snapshot;
  }

  function widgetContent(language, settings = {}) {
    return buildComputersContent({
      snapshot: shown(),
      language,
      configured: isConfigured(config),
      error: lastError,
      nameOf,
      settings,
    });
  }

  function refreshWidget({ force = false } = {}) {
    const fingerprint = JSON.stringify(widgetContent('en'));
    if (!force && fingerprint === widgetFingerprint) return;
    widgetFingerprint = fingerprint;
    Promise.resolve(gladys.requestWidgetRefresh(WIDGET.COMPUTERS)).catch(() => {});
  }

  async function fireEvents(previous) {
    for (const event of transitionEvents(gladys, previous, snapshot, offline, now(), lastOnline)) {
      try {
        await gladys.publishSceneEvent(event.key, event.data);
        logger.debug(`Scene event ${event.key}`);
        issues.ok('scene-events', 'Scene events accepted by Gladys again');
      } catch (err) {
        issues.fail('scene-events', `Scene event ${event.key} refused (${err.message})`);
      }
    }
  }

  function trackOffline(previous) {
    const present = new Set(snapshot.computers.map((computer) => computer.key));
    for (const key of offline.keys()) {
      if (!present.has(key)) offline.delete(key);
    }
    for (const computer of snapshot.computers) {
      if (computer.online) lastOnline.set(computer.key, now());
      if (!computer.online && !offline.has(computer.key)) {
        offline.set(computer.key, now());
        // At the first read, an offline computer is a state, not news.
        if (previous) logger.info(`${computer.name} is offline`);
      } else if (computer.online && offline.has(computer.key)) {
        offline.delete(computer.key);
        logger.info(`${computer.name} is back online`);
      }
    }
  }

  // --- MeshCentral side -----------------------------------------------------

  function dropConnection() {
    if (connection) {
      connection.close();
      connection = null;
    }
  }

  function onMeshEvent(event) {
    if (!RELEVANT_EVENTS.has(event?.action)) return;
    logger.debug(`MeshCentral event ${event.action}`);
    if (!timers) {
      readNow();
      return;
    }
    if (eventTimer) return;
    eventTimer = setTimeout(() => {
      eventTimer = null;
      readNow();
    }, EVENT_DELAY_MS);
    eventTimer.unref?.();
  }

  function onMeshClose(client) {
    if (connection !== client) return;
    connection = null;
    if (snapshot) lost = true;
    issues.fail('meshcentral', 'MeshCentral closed the connection, reconnecting');
    if (timers && !stopped) {
      setTimeout(() => readNow(), RECONNECT_DELAY_MS).unref?.();
    }
  }

  function ensureConnection() {
    if (connection?.connected) return Promise.resolve(connection);
    if (connecting && connectingGeneration === generation) return connecting;
    // A channel found dead (its close not seen yet) is an outage too.
    if (connection && snapshot) lost = true;
    dropConnection();
    const opened = generation;
    const client = createClient(config);
    const attempt = client
      .connect()
      .then(
        () => {
          if (opened !== generation || stopped) {
            client.close();
            throw new MeshError(ERROR_KINDS.NETWORK, 'configuration changed');
          }
          client.onEvent(onMeshEvent);
          client.onClose(() => onMeshClose(client));
          connection = client;
          if (!everConnected) {
            everConnected = true;
            logger.info('Connected to MeshCentral');
          }
          // A running window is never extended by a flapping channel; a
          // reconnection after it ends (read failed meanwhile) opens a new one,
          // with the oldest reference kept.
          if (lost && snapshot && now() >= graceUntil) {
            graceUntil = now() + RECONNECT_GRACE_MS;
            eventBase = eventBase ?? snapshot;
            logger.debug('Channel back: states and events held while the agents reconnect');
            if (timers && !stopped) {
              clearTimeout(graceTimer);
              graceTimer = setTimeout(() => readNow(), RECONNECT_GRACE_MS + 1000);
              graceTimer.unref?.();
            }
          }
          lost = false;
          return client;
        },
        (err) => {
          client.close();
          // A refused login found by an action counts as much as one found by a read.
          if (opened === generation && FINAL_KINDS.has(err.kind)) {
            blocked = true;
            lastError = withReason(TEXT.unreachable, err);
          }
          throw err;
        },
      )
      .finally(() => {
        if (connecting === attempt) connecting = null;
      });
    connecting = attempt;
    connectingGeneration = opened;
    return attempt;
  }

  /** One read of MeshCentral, and everything that follows from it. */
  async function read() {
    if (!isConfigured(config)) {
      lastError = null;
      await setStatus('not-configured', false, localized(TEXT.notConfigured));
      refreshWidget();
      return;
    }
    if (blocked) {
      logger.debug('Login refused earlier: read skipped until the configuration changes');
      if (lastError) {
        await setStatus(`error:${JSON.stringify(lastError)}`, false, lastError);
      }
      refreshWidget();
      return;
    }
    if (gladys.connected === false) {
      logger.debug('Gladys unreachable: read skipped');
      return;
    }
    lastReadAt = now();
    let fresh;
    try {
      const client = await ensureConnection();
      fresh = await readSnapshot(client);
    } catch (err) {
      dropConnection();
      // Even a timeout may be MeshCentral hanging (its agents drop too):
      // holding the states a while costs less than false events.
      if (snapshot) lost = true;
      if (FINAL_KINDS.has(err.kind)) {
        blocked = true;
      }
      lastError = withReason(TEXT.unreachable, err);
      issues.fail('meshcentral', `MeshCentral unreachable: ${pick(reasonOf(err), 'en')}`);
      logger.debug(`Read failed: ${err.message}`);
      await setStatus(`error:${JSON.stringify(lastError)}`, false, lastError);
      refreshWidget();
      return;
    }
    issues.ok('meshcentral', 'MeshCentral reachable again');
    lastError = null;
    await setStatus('ok', true);

    const previous = snapshot;
    snapshot = filterGroups(fresh, groupFilter(config));
    if (snapshot.computers.length === 0 && fresh.computers.length > 0) {
      issues.fail(
        'groups',
        `No computer in the followed groups (${fresh.groups.length} group(s) in MeshCentral)`,
      );
    } else {
      issues.ok('groups', 'Computers found in the followed groups');
    }
    logger.debug(
      `Read: ${snapshot.computers.length} computers, ${snapshot.computers.filter((c) => c.online).length} online`,
    );
    await publishDiscovered();
    if (now() < graceUntil) {
      // The agents are reconnecting: an offline state now is not news.
      logger.debug('Agents reconnecting: states and events held');
      refreshWidget();
      return;
    }
    const base = eventBase ?? previous;
    eventBase = null;
    await publishStates();
    // Events first: they read when a computer that is back went offline.
    await fireEvents(base);
    trackOffline(base);
    refreshWidget();
  }

  /** Read now, or once more right after the read in progress. */
  function readNow() {
    if (stopped) return Promise.resolve();
    if (inFlight) {
      // An event during a read: its change may not be in it, read again.
      rerun = true;
      return inFlight;
    }
    inFlight = read()
      .catch((err) => logger.error(`Read cycle failed (${err.message})`))
      .finally(() => {
        inFlight = null;
        if (rerun && !stopped) {
          rerun = false;
          readNow();
        }
      });
    return inFlight;
  }

  function schedule() {
    clearTimeout(timer);
    timer = null;
    if (!timers || stopped) return;
    timer = setTimeout(async () => {
      timer = null;
      // The core's onPoll or an event may just have read MeshCentral.
      if (now() - lastReadAt >= pollIntervalMs(config) / 2) {
        await readNow();
      }
      schedule();
    }, pollIntervalMs(config));
    timer.unref?.();
  }

  /** Wait until no read runs, a read queued meanwhile included. */
  async function settle() {
    while (inFlight) {
      rerun = false;
      await inFlight;
    }
  }

  /**
   * A new config, a (re)connection to Gladys: start over. `keepBlocked`: a
   * Gladys reconnection gives the same config, a refused login stays refused
   * as long as the credentials do not change.
   */
  async function restart(newConfig, { keepBlocked = false } = {}) {
    // A read in progress uses the previous config: let it end, then start over.
    await settle();
    config = normalizeConfig(newConfig);
    generation += 1;
    dropConnection();
    connecting = null;
    const key = JSON.stringify([
      config.meshcentral_url,
      config.username,
      config.password,
      config.accept_self_signed,
    ]);
    if (!keepBlocked || key !== credentialsKey) blocked = false;
    credentialsKey = key;
    everConnected = false;
    lost = false;
    graceUntil = 0;
    clearTimeout(graceTimer);
    eventBase = null;
    snapshot = null;
    // Kept when the login stays refused: the status and the widget say why.
    if (!blocked) lastError = null;
    offline.clear();
    lastOnline.clear();
    discoveredFingerprint = null;
    statusKey = null;
    stopped = false;
    schedule();
    await readNow();
  }

  const commands = createCommands({
    gladys,
    getConfig: () => config,
    session: async () => {
      if (blocked) {
        // Each attempt counts towards the ban of MeshCentral: not again.
        throw new ActionFailure(lastError ?? localized(TEXT.notReady));
      }
      const client = await ensureConnection();
      return { client, snapshot };
    },
    refresh: () => {
      // The agent reports its new state by an event; read again anyway.
      if (timers) setTimeout(() => readNow(), 15000).unref?.();
    },
    logger,
  });

  // --- Handlers -------------------------------------------------------------

  function register() {
    gladys.onScanRequest(async () => {
      logger.debug('Scan requested');
      await readNow();
      await publishDiscovered({ force: true });
    });

    gladys.onPoll(async (device) => {
      // Fallback of the timer: one read covers every device.
      if (now() - lastReadAt >= pollIntervalMs(config) * 0.9) {
        await readNow();
      } else {
        logger.debug(
          `onPoll skipped (read ${now() - lastReadAt} ms ago) for ${device.external_id}`,
        );
      }
    });

    const onAdded = async (device) => {
      // The SDK forgot what it had published for this device: send it now.
      await publishStates(device.external_id);
      refreshWidget({ force: true });
    };
    gladys.onDeviceCreated(onAdded);
    gladys.onDeviceUpdated(onAdded);
    gladys.onDeviceDeleted(async () => {
      refreshWidget({ force: true });
    });

    gladys.onConfigUpdated(async (newConfig) => {
      logger.info('Configuration updated');
      await restart(newConfig);
    });

    gladys.onAction('test_connection', async () => {
      logger.info('Action: connection test');
      await settle();
      // A fresh login: the credentials are checked again.
      blocked = false;
      dropConnection();
      await readNow();
      if (!isConfigured(config)) {
        throw new ActionFailure(localized(TEXT.notConfigured));
      }
      if (!snapshot || lastError) {
        throw new ActionFailure(lastError ?? localized(TEXT.notReady));
      }
      if (snapshot.computers.length === 0) {
        throw new ActionFailure(localized(TEXT.noGroup));
      }
      return localized(TEXT.testOk, {
        computers: snapshot.computers.length,
        groups: new Set(snapshot.computers.map((c) => c.groupId)).size,
        online: snapshot.computers.filter((c) => c.online).length,
      });
    });

    for (const [key, run] of [
      ['wake_device', (fields) => commands.wake(fields)],
      ['restart_device', (fields) => commands.restart(fields)],
      ['shutdown_device', (fields) => commands.shutdown(fields)],
    ]) {
      gladys.onAction(key, (fields) => run(fields));
      gladys.onSceneAction(key, async (fields) => {
        await run(fields);
      });
    }

    gladys.onWidgetGet(WIDGET.COMPUTERS, async ({ language, settings }) =>
      widgetContent(language, settings ?? {}),
    );

    gladys.on('connected', async () => {
      try {
        await restart(await gladys.getConfig(), { keepBlocked: true });
      } catch (err) {
        logger.error(`Post-connection initialization failed (${err.message})`);
        await gladys.setConnectionStatus(false, localized(TEXT.initFailed)).catch(() => {});
      }
    });
  }

  return {
    register,
    restart,
    readNow,
    stop() {
      stopped = true;
      clearTimeout(timer);
      clearTimeout(eventTimer);
      clearTimeout(graceTimer);
      timer = null;
      eventTimer = null;
      dropConnection();
    },
    /** For the tests. */
    get snapshot() {
      return snapshot;
    },
    get config() {
      return config;
    },
  };
}
