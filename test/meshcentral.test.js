// -----------------------------------------------------------------------------
// The MeshCentral client and model: the address, the login and its refusals,
// the requests, and the parsing of the real answers of MeshCentral 1.3.3.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { controlUrl, createMeshClient } from '../src/meshcentral/client.js';
import {
  RIGHTS,
  filterGroups,
  hasRight,
  nodeKey,
  parseSnapshot,
  readSnapshot,
  rightsOn,
} from '../src/meshcentral/model.js';
import { ERROR_KINDS } from '../src/meshcentral/errors.js';
import {
  HOME,
  NODES,
  PASSWORD,
  USERNAME,
  startFakeMeshCentral,
} from './helpers/fakeMeshCentral.js';

const real = JSON.parse(
  await readFile(new URL('./fixtures/meshcentral/real-1.3.3.json', import.meta.url), 'utf8'),
);

test('controlUrl: the address of the web interface becomes the control channel', () => {
  assert.equal(controlUrl('https://mesh.example.com'), 'wss://mesh.example.com/control.ashx');
  assert.equal(controlUrl('mesh.example.com:8443/'), 'wss://mesh.example.com:8443/control.ashx');
  assert.equal(controlUrl('http://192.0.2.5'), 'ws://192.0.2.5/control.ashx');
  assert.equal(
    controlUrl('https://mesh.example.com/customer1/'),
    'wss://mesh.example.com/customer1/control.ashx',
  );
  assert.equal(
    controlUrl('https://mesh.example.com/customer1/login.htm?x=1#y'),
    'wss://mesh.example.com/customer1/control.ashx',
  );
  assert.equal(
    controlUrl('wss://user:pw@mesh.example.com/control.ashx'),
    'wss://mesh.example.com/control.ashx',
  );
  for (const wrong of ['', '   ', 'ftp://mesh.example.com', 'https://']) {
    assert.throws(
      () => controlUrl(wrong),
      (err) => err.kind === ERROR_KINDS.BAD_URL,
      wrong,
    );
  }
});

test('nodeKey: the node id as hex, stable and safe in an external id', () => {
  const key = nodeKey(NODES.officeOnline);
  assert.match(key, /^[0-9a-f]{96}$/);
  assert.equal(nodeKey(NODES.officeOnline), key);
  assert.notEqual(nodeKey(NODES.officeOffline), key);
  assert.equal(nodeKey('mesh//abc'), null);
  assert.equal(nodeKey('node//'), null);
  assert.equal(nodeKey(undefined), null);
});

test('parseSnapshot: the real answers of MeshCentral 1.3.3', () => {
  const snapshot = parseSnapshot({
    meshes: real.meshes.meshes,
    nodes: real.nodes.nodes,
    lastconnects: real.lastconnects.lastconnects,
    user: real.userinfo,
  });
  assert.deepEqual(
    snapshot.groups.map((g) => g.name),
    ['Office'],
  );
  assert.deepEqual(
    snapshot.computers.map((c) => [c.name, c.online, c.os, c.ip]),
    [
      ['office-pc-01', true, 'Debian GNU/Linux 12 (bookworm)', '192.0.2.21'],
      ['office-pc-02', false, 'Debian GNU/Linux 12 (bookworm)', '192.0.2.21'],
    ],
  );
  const [online, offline] = snapshot.computers;
  assert.equal(online.connectedAt, 1798039866369);
  assert.equal(online.bootTime, 1791488030000);
  assert.equal(offline.connectedAt, null);
  assert.equal(offline.lastChange, 1798039574251);
  assert.ok(hasRight(online.rights, RIGHTS.RESET_OFF));
});

test('rightsOn: links of the account, of the group and of its user groups', () => {
  const user = { _id: 'user//bob', links: { 'mesh//a': { rights: 0x8 }, 'ugrp//team': {} } };
  const mesh = { _id: 'mesh//a', links: { 'ugrp//team': { rights: RIGHTS.WAKE } } };
  const node = { _id: 'node//n', links: { 'user//bob': { rights: RIGHTS.RESET_OFF } } };
  const rights = rightsOn(user, mesh, node);
  assert.ok(hasRight(rights, RIGHTS.WAKE));
  assert.ok(hasRight(rights, RIGHTS.RESET_OFF));
  assert.equal(rightsOn(user, { _id: 'mesh//b' }, { _id: 'node//m' }), 0);
  assert.equal(rightsOn(null, mesh, node), null);
  // Rights taken from the account by the administrator.
  const limited = rightsOn({ ...user, removeRights: RIGHTS.RESET_OFF }, mesh, node);
  assert.ok(hasRight(limited, RIGHTS.WAKE));
  assert.ok(!hasRight(limited, RIGHTS.RESET_OFF));
  // A full site admin without a link: unknown, MeshCentral decides.
  assert.equal(rightsOn({ _id: 'user//root', siteadmin: 4294967295, links: {} }, mesh, node), null);
  assert.ok(hasRight(4294967295, RIGHTS.RESET_OFF));
});

test('the client logs in, reads, and keeps only the agent groups', async () => {
  const mesh = await startFakeMeshCentral();
  const client = createMeshClient({ url: mesh.url, username: USERNAME, password: PASSWORD });
  try {
    const { userinfo } = await client.connect();
    assert.equal(userinfo.name, USERNAME);
    assert.ok(client.connected);
    const snapshot = await readSnapshot(client);
    assert.deepEqual(
      snapshot.groups.map((g) => g.name),
      ['Office', 'Home'],
    );
    assert.deepEqual(
      snapshot.computers.map((c) => c.name),
      ['Kids laptop', 'Living room PC', 'office-pc-01', 'office-pc-02'],
    );
    const living = snapshot.computers.find((c) => c.name === 'Living room PC');
    assert.deepEqual(living.users, ['LIVINGROOM\\alice']);
    assert.ok(hasRight(living.rights, RIGHTS.WAKE));
    assert.ok(!hasRight(living.rights, RIGHTS.RESET_OFF));
    assert.deepEqual(
      filterGroups(snapshot, ['home']).computers.map((c) => c.groupId),
      [HOME, HOME],
    );
    // The header carries the login, the password never appears elsewhere.
    for (const command of mesh.state.commands) {
      assert.ok(!JSON.stringify(command).includes(PASSWORD));
    }
  } finally {
    client.close();
    await mesh.close();
  }
});

test('the client tells a wrong password, two-factor, an unknown path and no server apart', async () => {
  const mesh = await startFakeMeshCentral();
  const kindOf = async (options) => {
    const client = createMeshClient({
      url: mesh.url,
      username: USERNAME,
      password: PASSWORD,
      timeoutMs: 2000,
      ...options,
    });
    try {
      await client.connect();
      return 'connected';
    } catch (err) {
      assert.ok(!err.message.includes(PASSWORD), 'no password in an error');
      return err.kind;
    } finally {
      client.close();
    }
  };
  try {
    assert.equal(await kindOf({ password: 'wrong' }), ERROR_KINDS.AUTH);
    mesh.state.twoFactor = true;
    assert.equal(await kindOf({}), ERROR_KINDS.TWO_FACTOR);
    mesh.state.twoFactor = false;
    assert.equal(await kindOf({ url: `${mesh.url}/` }), 'connected');
    assert.equal(await kindOf({ url: `${mesh.url}/nms` }), ERROR_KINDS.NOT_MESHCENTRAL);
    mesh.state.silent = true;
    assert.equal(await kindOf({}), ERROR_KINDS.NOT_MESHCENTRAL);
    mesh.state.silent = false;
  } finally {
    await mesh.close();
  }
  assert.equal(await kindOf({}), ERROR_KINDS.NETWORK);
});

test('a request of a closed client fails at once, a dropped channel is reported', async () => {
  const mesh = await startFakeMeshCentral();
  const client = createMeshClient({ url: mesh.url, username: USERNAME, password: PASSWORD });
  try {
    await client.connect();
    let closed = 0;
    client.onClose(() => {
      closed += 1;
    });
    const events = [];
    client.onEvent((event) => events.push(event.action));
    mesh.emit({ action: 'nodeconnect', nodeid: NODES.officeOnline, conn: 0 });
    for (let i = 0; i < 200 && events.length === 0; i += 1) {
      await new Promise((resolve) => setImmediate(resolve));
    }
    assert.deepEqual(events, ['nodeconnect']);
    mesh.dropSessions();
    for (let i = 0; i < 200 && closed === 0; i += 1) {
      await new Promise((resolve) => setImmediate(resolve));
    }
    assert.equal(closed, 1);
    assert.ok(!client.connected);
    await assert.rejects(client.request({ action: 'nodes' }), (err) => err.kind === 'network');
  } finally {
    client.close();
    await mesh.close();
  }
});

test('keepalive: a link that stops answering pings is closed and reported', async () => {
  const mesh = await startFakeMeshCentral();
  const client = createMeshClient({
    url: mesh.url,
    username: USERNAME,
    password: PASSWORD,
    keepaliveMs: 30,
  });
  try {
    await client.connect();
    let closed = 0;
    client.onClose(() => {
      closed += 1;
    });
    await new Promise((resolve) => setTimeout(resolve, 120));
    assert.equal(closed, 0, 'pongs keep it open');
    mesh.freeze();
    for (let i = 0; i < 50 && closed === 0; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.equal(closed, 1);
    assert.ok(!client.connected);
  } finally {
    client.close();
    await mesh.close();
  }
});
