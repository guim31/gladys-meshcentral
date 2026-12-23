// -----------------------------------------------------------------------------
// End to end: the integration between the SDK's fake Gladys and the fake
// MeshCentral. Discovery and states, refresh by the container's own timer
// (no onPoll) and by the MeshCentral events, scene events on transitions
// only, the power actions behind their option and the account's rights, the
// widget, the status, a refused login never retried alone, and quiet logs
// that never show the password.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createWorld, until } from './helpers/world.js';
import { NODES, PASSWORD, createMeshState } from './helpers/fakeMeshCentral.js';
import { EVENT_DELAY_MS, HEARTBEAT_MS, RECONNECT_GRACE_MS } from '../src/app.js';
import { LANGUAGES } from '../src/config.js';
import { nodeKey } from '../src/meshcentral/model.js';

const SEL = 'ext:test-integration';
const device = (node) => `${SEL}:computer:${nodeKey(node)}`;
const feature = (node, key) => `${device(node)}:${key}`;
const server = (key) => `${SEL}:server:meshcentral:${key}`;

const OFFICE_ON = device(NODES.officeOnline);
const OFFICE_OFF = device(NODES.officeOffline);
const LIVING = device(NODES.livingRoom);
const KIDS = device(NODES.kidsLaptop);

/** A clock the tests move by hand. */
function createClock(start = Date.UTC(2026, 10, 2, 9, 0, 0)) {
  let value = start;
  return {
    now: () => value,
    advance(ms) {
      value += ms;
    },
  };
}

test('discovery: the summary and every computer of the agent groups, states once added', async () => {
  const world = await createWorld();
  try {
    const devices = world.gladys.fake.discoveredDevices;
    assert.deepEqual(
      devices.map((d) => d.name),
      ['MeshCentral', 'Kids laptop', 'Living room PC', 'office-pc-01', 'office-pc-02'],
    );
    assert.deepEqual(devices.find((d) => d.external_id === LIVING).params, [
      { name: 'MESHCENTRAL_GROUP', value: 'Home' },
      { name: 'IP_ADDRESS', value: '192.0.2.31' },
    ]);
    // Nothing published before the user adds a device.
    assert.equal(world.gladys.fake.states.length, 0);
    await world.addDevices();
    const last = (id) => world.gladys.fake.lastState(id);
    const text = (id) =>
      world.gladys.fake.states.findLast((s) => s.device_feature_external_id === id)?.text;
    assert.equal(last(feature(NODES.livingRoom, 'online')), 1);
    assert.equal(last(feature(NODES.livingRoom, 'session')), 1);
    assert.equal(text(feature(NODES.livingRoom, 'users')), 'LIVINGROOM\\alice');
    assert.equal(text(feature(NODES.livingRoom, 'os')), 'Microsoft Windows 11 Pro - 24H2/26100');
    assert.equal(text(feature(NODES.livingRoom, 'last_seen')), 'Maintenant');
    // Booted on 1 Nov 07:00 UTC, read on 2 Nov 09:00 UTC.
    assert.equal(last(feature(NODES.livingRoom, 'uptime')), 26);
    assert.equal(last(feature(NODES.kidsLaptop, 'online')), 0);
    assert.equal(last(feature(NODES.kidsLaptop, 'session')), 0);
    assert.equal(text(feature(NODES.kidsLaptop, 'users')), 'Personne');
    assert.equal(text(feature(NODES.kidsLaptop, 'last_seen')), '01/11/2026 21:15');
    // An offline computer keeps no invented uptime.
    assert.equal(last(feature(NODES.kidsLaptop, 'uptime')), undefined);
    // The real agent of the fixture: a Linux container, no user session.
    assert.equal(text(feature(NODES.officeOnline, 'users')), 'Personne');
    assert.equal(last(server('computers_online')), 2);
    assert.equal(last(server('computers_offline')), 2);
    // The widget is told about the new devices.
    assert.ok(world.gladys.fake.widgetRefreshes.includes('computers'));
  } finally {
    await world.close();
  }
});

test('the names follow the configured language, dates in the time zone of Gladys', async () => {
  const world = await createWorld({ config: { language: 'en' } });
  try {
    const living = world.gladys.fake.discoveredDevices.find((d) => d.external_id === LIVING);
    assert.deepEqual(
      living.features.map((f) => f.name),
      ['Online', 'User session open', 'Logged-in users', 'Operating system', 'Last seen', 'Uptime'],
    );
    await world.addDevices((d) => d.external_id === KIDS);
    const lastSeen = world.gladys.fake.states.find(
      (s) => s.device_feature_external_id === feature(NODES.kidsLaptop, 'last_seen'),
    );
    assert.equal(lastSeen.text, '01/11/2026, 21:15');
  } finally {
    await world.close();
  }
});

test('the followed groups limit the computers and the counters', async () => {
  const world = await createWorld({ config: { groups: 'home' } });
  try {
    assert.deepEqual(
      world.gladys.fake.discoveredDevices.map((d) => d.name),
      ['MeshCentral', 'Kids laptop', 'Living room PC'],
    );
    await world.addDevices((d) => d.name === 'MeshCentral');
    assert.equal(world.gladys.fake.lastState(server('computers_online')), 1);
    assert.equal(world.gladys.fake.lastState(server('computers_offline')), 1);
  } finally {
    await world.close();
  }
});

test('a MeshCentral event is read at once: states and scene event without waiting', async () => {
  const world = await createWorld();
  try {
    await world.addDevices((d) => d.external_id === OFFICE_ON);
    world.mesh.state.setOnline(NODES.officeOnline, false);
    world.mesh.emit({ action: 'nodeconnect', nodeid: NODES.officeOnline, conn: 0, pwr: 0 });
    await until(
      () => world.gladys.fake.lastState(feature(NODES.officeOnline, 'online')) === 0,
      'the offline state',
    );
    await until(() => world.gladys.fake.sceneEvents.length === 1, 'the scene event');
    assert.equal(world.gladys.fake.sceneEvents[0].key, 'computer_offline');
    // An event the integration does not show changes nothing.
    const reads = world.mesh.calls('nodes').length;
    world.mesh.emit({ action: 'agentlog', nodeid: NODES.officeOnline });
    world.mesh.emit({ action: 'nodeconnect', nodeid: NODES.officeOnline, conn: 0 });
    await until(() => world.mesh.calls('nodes').length === reads + 1, 'one more read');
  } finally {
    await world.close();
  }
});

test('with timers, a burst of events is one read, and the timer reads without onPoll', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const clock = createClock();
  const world = await createWorld({ timers: true, now: clock.now });
  try {
    await world.addDevices((d) => d.external_id === KIDS);
    const reads = () => world.mesh.calls('nodes').length;
    const before = reads();
    world.mesh.state.setOnline(NODES.kidsLaptop, true);
    for (let i = 0; i < 3; i += 1) {
      world.mesh.emit({ action: 'nodeconnect', nodeid: NODES.kidsLaptop, conn: 1 });
    }
    await until(() => world.mesh.state.commands.length >= 0, 'events delivered');
    for (let i = 0; i < 50; i += 1) await new Promise((resolve) => setImmediate(resolve));
    t.mock.timers.tick(EVENT_DELAY_MS);
    await until(
      () => world.gladys.fake.lastState(feature(NODES.kidsLaptop, 'online')) === 1,
      'the online state',
    );
    assert.equal(reads(), before + 1, 'three events, one read');

    world.mesh.state.setOnline(NODES.kidsLaptop, false);
    clock.advance(60000);
    t.mock.timers.tick(60000);
    await until(
      () => world.gladys.fake.lastState(feature(NODES.kidsLaptop, 'online')) === 0,
      'the offline state by the timer',
    );
    assert.ok(!world.gladys.fake.wsMessages.some((m) => m.type === 'device.poll'));
  } finally {
    await world.close();
  }
});

test('onPoll is a fallback: it reads only when the timer has not for 90 % of a period', async () => {
  const clock = createClock();
  const world = await createWorld({ now: clock.now });
  try {
    const [added] = await world.addDevices((d) => d.external_id === OFFICE_ON);
    const reads = () => world.mesh.calls('nodes').length;
    const before = reads();
    assert.deepEqual(await world.gladys.fake.poll(added), { success: true });
    assert.equal(reads(), before, 'read just done: skipped');
    clock.advance(55000);
    await world.gladys.fake.poll(added);
    assert.equal(reads(), before + 1);
  } finally {
    await world.close();
  }
});

test('only the changes are published, and everything again when a device is updated', async () => {
  const clock = createClock();
  const world = await createWorld({ now: clock.now });
  try {
    await world.addDevices((d) => d.external_id === LIVING);
    const count = world.gladys.fake.states.length;
    clock.advance(60000);
    await world.app.readNow();
    assert.equal(world.gladys.fake.states.length, count, 'nothing changed, nothing sent');
    world.mesh.state.setUsers(NODES.livingRoom, ['LIVINGROOM\\alice', 'LIVINGROOM\\bob']);
    await world.app.readNow();
    assert.equal(world.gladys.fake.states.length, count + 1);
    assert.equal(world.gladys.fake.states.at(-1).text, 'LIVINGROOM\\alice, LIVINGROOM\\bob');
    await world.gladys.fake.deviceUpdated(
      structuredClone(world.gladys.fake.discoveredDevices.find((d) => d.external_id === LIVING)),
    );
    assert.ok(world.gladys.fake.states.length > count + 1, 'republished on onDeviceUpdated');
    assert.ok(HEARTBEAT_MS <= 12 * 60 * 60 * 1000);
  } finally {
    await world.close();
  }
});

test('scene events: offline and back online on transitions only, with the duration', async () => {
  const clock = createClock();
  const world = await createWorld({ now: clock.now });
  try {
    assert.deepEqual(world.gladys.fake.sceneEvents, [], 'the first read only learns');
    world.mesh.state.setOnline(NODES.livingRoom, false);
    clock.advance(60000);
    await world.app.readNow();
    assert.deepEqual(world.gladys.fake.sceneEvents, [
      {
        key: 'computer_offline',
        data: {
          device: LIVING,
          device_name: 'Living room PC',
          group: 'Home',
          os: 'Microsoft Windows 11 Pro - 24H2/26100',
        },
      },
    ]);
    clock.advance(60000);
    await world.app.readNow();
    assert.equal(world.gladys.fake.sceneEvents.length, 1, 'still offline: no new event');
    world.mesh.state.setOnline(NODES.livingRoom, true);
    world.mesh.state.setOnline(NODES.kidsLaptop, true);
    clock.advance(4 * 60000);
    await world.app.readNow();
    const back = world.gladys.fake.sceneEvents.filter((e) => e.key === 'computer_back_online');
    assert.deepEqual(
      back.map((e) => [e.data.device_name, e.data.offline_minutes]),
      [
        // From MeshCentral's date of the disconnection (lastconnects).
        ['Kids laptop', 711],
        ['Living room PC', 6],
      ],
    );
    const info = world.logger.at('info').map((l) => l.text);
    assert.ok(info.includes('Living room PC is offline'));
    assert.ok(info.includes('Living room PC is back online'));
  } finally {
    await world.close();
  }
});

test('power actions: off by default, then refused or done with a message in red or green', async () => {
  const world = await createWorld();
  try {
    let ack = await world.gladys.fake.action('restart_device', { device: OFFICE_ON });
    assert.equal(ack.success, false);
    assert.match(ack.error.fr, /Autoriser les actions d'alimentation/);
    assert.match(ack.error.de, /Energieaktionen erlauben/);

    await world.gladys.fake.configUpdated({ ...world.config, allow_power_actions: true });
    ack = await world.gladys.fake.action('restart_device', {});
    assert.equal(ack.success, false);
    assert.match(ack.error.fr, /Choisissez l'ordinateur/);
    ack = await world.gladys.fake.action('shutdown_device', {
      device: `${SEL}:server:meshcentral`,
    });
    assert.equal(ack.success, false);
    assert.match(ack.error.en, /not the MeshCentral summary/);
    ack = await world.gladys.fake.action('restart_device', { device: OFFICE_OFF });
    assert.equal(ack.success, false);
    assert.match(ack.error.fr, /office-pc-02 est hors ligne/);
    ack = await world.gladys.fake.action('restart_device', {
      device: `${SEL}:computer:${'ab'.repeat(48)}`,
    });
    assert.equal(ack.success, false);
    assert.match(ack.error.es, /ya no está en MeshCentral/);
    // MeshCentral would say "ok" and do nothing: refused here, from the rights.
    ack = await world.gladys.fake.action('shutdown_device', { device: LIVING });
    assert.equal(ack.success, false);
    assert.equal(
      ack.error.fr,
      "Le compte MeshCentral n'a pas le droit « Réinitialiser / Éteindre » sur le groupe Home.",
    );
    assert.equal(world.mesh.calls('poweraction').length, 0);

    ack = await world.gladys.fake.action('restart_device', { device: OFFICE_ON });
    assert.equal(ack.success, true);
    assert.equal(ack.data.message.fr, 'office-pc-01 redémarre.');
    ack = await world.gladys.fake.sceneAction('shutdown_device', { device: OFFICE_ON });
    assert.equal(ack.success, true);
    assert.deepEqual(
      world.mesh.calls('poweraction').map((c) => [c.nodeids, c.actiontype]),
      [
        [[NODES.officeOnline], 3],
        [[NODES.officeOnline], 2],
      ],
    );
    const info = world.logger.at('info').map((l) => l.text);
    assert.ok(info.includes('Command: restart of office-pc-01'));
    assert.ok(info.includes('Command: shutdown of office-pc-01'));
  } finally {
    await world.close();
  }
});

test('wake: through MeshCentral, green when sent or already online, red without a MAC', async () => {
  const world = await createWorld({ config: { allow_power_actions: true } });
  try {
    let ack = await world.gladys.fake.action('wake_device', { device: LIVING });
    assert.equal(ack.success, true);
    assert.match(ack.data.message.en, /already online/);
    assert.equal(world.mesh.calls('wakedevices').length, 0);

    ack = await world.gladys.fake.action('wake_device', { device: KIDS });
    assert.equal(ack.success, true);
    assert.equal(
      ack.data.message.fr,
      'Wake-on-LAN envoyé à Kids laptop par 2 MeshAgent(s) et le serveur.',
    );
    assert.deepEqual(world.mesh.calls('wakedevices').at(-1).nodeids, [NODES.kidsLaptop]);

    world.mesh.state.wakeResult = 'No known MAC addresses for this device';
    ack = await world.gladys.fake.sceneAction('wake_device', { device: KIDS });
    assert.equal(ack.success, false);
    assert.match(ack.error.fr, /aucune carte réseau de Kids laptop/);

    world.mesh.state.wakeResult = 'Invalid nodeid';
    ack = await world.gladys.fake.action('wake_device', { device: OFFICE_OFF });
    assert.equal(ack.success, false);
    assert.match(ack.error.en, /refused the command: unexpected answer \(Invalid nodeid\)/);
  } finally {
    await world.close();
  }
});

test('connection test: green with the figures, red with the reason', async () => {
  const world = await createWorld();
  try {
    let ack = await world.gladys.fake.action('test_connection', {});
    assert.equal(ack.success, true);
    assert.equal(
      ack.data.message.fr,
      'Connecté à MeshCentral : 4 ordinateurs suivis dans 2 groupe(s), 2 en ligne.',
    );
    await world.gladys.fake.configUpdated({ ...world.config, groups: 'Lab' });
    ack = await world.gladys.fake.action('test_connection', {});
    assert.equal(ack.success, false);
    assert.match(ack.error.fr, /aucun groupe suivi/);

    world.mesh.state.twoFactor = true;
    ack = await world.gladys.fake.action('test_connection', {});
    assert.equal(ack.success, false);
    assert.match(ack.error.fr, /jeton de connexion/);
    world.mesh.state.twoFactor = false;

    await world.gladys.fake.configUpdated({ meshcentral_url: '', username: '', password: '' });
    ack = await world.gladys.fake.action('test_connection', {});
    assert.equal(ack.success, false);
    assert.match(ack.error.en, /Fill in the MeshCentral address/);
  } finally {
    await world.close();
  }
});

test('a refused login is never retried alone: a new config or the test tries again', async () => {
  const world = await createWorld({ config: { password: 'wrong' } });
  try {
    const status = world.gladys.fake.connectionStatus;
    assert.equal(status.connected, false);
    assert.deepEqual(Object.keys(status.message).sort(), [...LANGUAGES].sort());
    assert.equal(
      status.message.fr,
      "MeshCentral injoignable : nom d'utilisateur ou mot de passe refusé.",
    );
    assert.equal(world.mesh.state.logins, 1);
    for (let i = 0; i < 3; i += 1) await world.app.readNow();
    await world.gladys.fake.scanRequest();
    assert.equal(world.mesh.state.logins, 1, 'no new login attempt');
    assert.deepEqual(world.gladys.fake.discoveredDevices, []);
    let ack = await world.gladys.fake.action('test_connection', {});
    assert.equal(ack.success, false);
    assert.match(ack.error.de, /Benutzername oder Passwort abgelehnt/);
    assert.equal(world.mesh.state.logins, 2, 'the test tries again');

    await world.gladys.fake.configUpdated({ ...world.config, password: PASSWORD });
    assert.equal(world.gladys.fake.connectionStatus.connected, true);
    ack = await world.gladys.fake.action('test_connection', {});
    assert.equal(ack.success, true);
  } finally {
    await world.close();
  }
});

test('MeshCentral restarting: the channel drops, the next read connects again', async () => {
  const world = await createWorld();
  try {
    assert.equal(world.mesh.sessions, 1);
    world.mesh.dropSessions();
    await until(() => world.mesh.sessions === 0, 'the session dropped');
    await until(
      () => world.logger.at('warn').some((l) => /closed the connection/.test(l.text)),
      'the warning',
    );
    world.mesh.state.silent = true;
    await world.app.readNow();
    assert.match(
      world.gladys.fake.connectionStatus.message.en,
      /does not answer like a MeshCentral server/,
    );
    world.mesh.state.silent = false;
    await world.app.readNow();
    assert.equal(world.gladys.fake.connectionStatus.connected, true);
    assert.equal(world.mesh.sessions, 1);
    assert.ok(world.logger.at('info').some((l) => l.text === 'MeshCentral reachable again'));
  } finally {
    await world.close();
  }
});

test('the widget: counts, offline computers under their Gladys name, settings to hide', async () => {
  const world = await createWorld();
  try {
    const [kids] = await world.addDevices((d) => d.external_id === KIDS);
    await world.gladys.fake.deviceUpdated({
      ...structuredClone(kids),
      name: 'Portable des enfants',
    });
    let ack = await world.gladys.fake.widgetGet('computers', { settings: {}, language: 'fr' });
    assert.equal(ack.success, true);
    const content = ack.data.content ?? ack.data;
    validateWidgetContent(content);
    assert.deepEqual(
      content.components.slice(0, 3).map((c) => [c.label, c.value]),
      [
        ['En ligne', 2],
        ['Hors ligne', 2],
        ['Sessions', 1],
      ],
    );
    assert.deepEqual(content.components[3].items[0], {
      label: 'Portable des enfants',
      value: 'Home',
      color: 'danger',
      icon: 'power',
    });
    ack = await world.gladys.fake.widgetGet('computers', {
      settings: { show_offline_list: false, show_sessions: false },
      language: 'de',
    });
    const hidden = ack.data.content ?? ack.data;
    validateWidgetContent(hidden);
    assert.deepEqual(
      hidden.components.map((c) => c.label),
      ['Online', 'Offline'],
    );

    world.mesh.dropSessions();
    world.mesh.state.password = 'changed';
    await until(() => world.mesh.sessions === 0, 'the session dropped');
    await world.app.readNow();
    ack = await world.gladys.fake.widgetGet('computers', { settings: {}, language: 'es' });
    const failed = ack.data.content ?? ack.data;
    validateWidgetContent(failed);
    assert.match(failed.components[0].text, /MeshCentral inaccesible/);
  } finally {
    await world.close();
  }
});

test('quiet logs: a normal cycle writes nothing in info, a failure once, never the password', async () => {
  const clock = createClock();
  const state = createMeshState();
  const world = await createWorld({ now: clock.now, state });
  try {
    await world.addDevices();
    const infoBefore = world.logger.at('info').length;
    for (let i = 0; i < 3; i += 1) {
      clock.advance(60000);
      await world.app.readNow();
    }
    assert.equal(world.logger.at('info').length, infoBefore, 'a normal cycle is silent');
    state.silent = true;
    world.mesh.dropSessions();
    await until(() => world.mesh.sessions === 0, 'the session dropped');
    for (let i = 0; i < 3; i += 1) {
      clock.advance(60000);
      await world.app.readNow();
    }
    const warnings = world.logger.at('warn').map((l) => l.text);
    assert.equal(
      warnings.filter((text) => text.startsWith('MeshCentral unreachable')).length,
      1,
      'one warning for a repeated failure',
    );
    state.silent = false;
    clock.advance(60000);
    await world.app.readNow();
    assert.ok(world.logger.at('info').some((l) => l.text === 'MeshCentral reachable again'));
    assert.ok(!world.logger.lines.some((l) => l.text.includes(PASSWORD)));
  } finally {
    await world.close();
  }
});

test('MeshCentral restarting fires nothing while the agents reconnect, a real loss after', async () => {
  const clock = createClock();
  const world = await createWorld({ now: clock.now });
  try {
    await world.addDevices((d) => d.external_id === LIVING || d.external_id === OFFICE_ON);
    const states = world.gladys.fake.states.length;
    // MeshCentral restarts: every agent is disconnected for a while.
    world.mesh.dropSessions();
    world.mesh.state.setOnline(NODES.livingRoom, false);
    world.mesh.state.setOnline(NODES.officeOnline, false);
    await until(() => world.mesh.sessions === 0, 'the session dropped');
    clock.advance(30000);
    await world.app.readNow();
    assert.equal(world.gladys.fake.connectionStatus.connected, true);
    assert.deepEqual(world.gladys.fake.sceneEvents, [], 'held while the agents reconnect');
    assert.equal(world.gladys.fake.states.length, states, 'no offline state published');
    assert.ok(!world.logger.at('info').some((l) => /is offline/.test(l.text)));
    // One agent is back, the other really is lost.
    world.mesh.state.setOnline(NODES.officeOnline, true);
    clock.advance(RECONNECT_GRACE_MS);
    await world.app.readNow();
    assert.deepEqual(
      world.gladys.fake.sceneEvents.map((e) => [e.key, e.data.device_name]),
      [['computer_offline', 'Living room PC']],
    );
    assert.equal(world.gladys.fake.lastState(feature(NODES.livingRoom, 'online')), 0);
    assert.equal(world.gladys.fake.lastState(feature(NODES.officeOnline, 'online')), 1);
  } finally {
    await world.close();
  }
});

test('one connection for concurrent callers, and no login for an action after a refusal', async () => {
  const world = await createWorld({ config: { allow_power_actions: true } });
  try {
    assert.equal(world.mesh.state.logins, 1);
    world.mesh.dropSessions();
    await until(() => world.mesh.sessions === 0, 'the session dropped');
    await Promise.all([
      world.app.readNow(),
      world.gladys.fake.action('restart_device', { device: OFFICE_ON }),
    ]);
    assert.equal(world.mesh.state.logins, 2, 'one login for the read and the action');
    assert.equal(world.mesh.sessions, 1);

    await world.gladys.fake.configUpdated({
      ...world.config,
      allow_power_actions: true,
      password: 'x',
    });
    const logins = world.mesh.state.logins;
    const ack = await world.gladys.fake.action('restart_device', { device: OFFICE_ON });
    assert.equal(ack.success, false);
    assert.match(ack.error.en, /user name or password refused/);
    assert.equal(world.mesh.state.logins, logins, 'no new login');
    // A Gladys reconnection gives the same refused credentials: not tried again.
    await world.app.restart(await world.gladys.getConfig(), { keepBlocked: true });
    assert.equal(world.mesh.state.logins, logins);
    // ...and the status and the widget still say why.
    assert.match(world.gladys.fake.connectionStatus.message.en, /password refused/);
    const widget = await world.gladys.fake.widgetGet('computers', { settings: {}, language: 'en' });
    assert.match((widget.data.content ?? widget.data).components[0].text, /password refused/);
    // Saving the configuration tries again.
    await world.gladys.fake.configUpdated({ ...world.config, allow_power_actions: true });
    assert.equal(world.mesh.state.logins, logins + 1);
    assert.equal(world.gladys.fake.connectionStatus.connected, true);
  } finally {
    await world.close();
  }
});

test('with timers, the end of the grace window reads by itself, a flapping channel never extends it', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const clock = createClock();
  const world = await createWorld({ timers: true, now: clock.now });
  try {
    await world.addDevices((d) => d.external_id === LIVING);
    world.mesh.state.setOnline(NODES.livingRoom, false);
    world.mesh.dropSessions();
    await until(() => world.mesh.sessions === 0, 'the session dropped');
    await world.app.readNow();
    // The channel drops again two minutes later: same window.
    clock.advance(2 * 60000);
    world.mesh.dropSessions();
    await until(() => world.mesh.sessions === 0, 'the second drop');
    await world.app.readNow();
    assert.deepEqual(world.gladys.fake.sceneEvents, []);
    clock.advance(RECONNECT_GRACE_MS);
    t.mock.timers.tick(RECONNECT_GRACE_MS + 1000);
    await until(() => world.gladys.fake.sceneEvents.length === 1, 'the event after the window');
    assert.equal(world.gladys.fake.sceneEvents[0].key, 'computer_offline');
  } finally {
    await world.close();
  }
});
