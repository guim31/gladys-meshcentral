// -----------------------------------------------------------------------------
// One read of MeshCentral, turned into the plain objects the rest of the code
// uses: the device groups and the computers of the followed groups.
//
// Three commands per read, whatever the number of computers: `meshes` (the
// groups and who has which rights on them), `nodes` (the devices, with their
// connection state), `lastconnects` (when each device last connected or
// disconnected).
//
// Only the groups "managed using a software agent" (mtype 2) are kept: their
// devices run the MeshAgent, whose connection is the online state. Agentless
// groups (Intel AMT only, local devices, IP-KVM) have no such state.
// -----------------------------------------------------------------------------

/** Rights of MeshCentral (meshuser.js). */
export const RIGHTS = {
  WAKE: 0x40,
  RESET_OFF: 0x40000,
};

const AGENT_GROUP = 2;

/**
 * The stable key of a device: its MeshCentral node id (48 random bytes, in
 * MeshCentral's base64 with `@` and `$`) as 96 lowercase hex digits, safe in
 * a Gladys external id.
 * @param {string} nodeId `node/<domain>/<id>`
 * @returns {string | null}
 */
export function nodeKey(nodeId) {
  if (typeof nodeId !== 'string') return null;
  const parts = nodeId.split('/');
  if (parts.length !== 3 || parts[0] !== 'node' || !parts[2]) return null;
  const bytes = Buffer.from(parts[2].replace(/@/g, '+').replace(/\$/g, '/'), 'base64');
  if (bytes.length < 16) return null;
  return bytes.toString('hex');
}

/**
 * The rights of the logged-in account on a device: its own links to the
 * group and to the device, and those of its user groups.
 * @param {object | null} user userinfo
 * @param {object | undefined} mesh
 * @param {object} node
 * @returns {number | null} null when the account is unknown
 */
export function rightsOn(user, mesh, node) {
  if (!user || typeof user._id !== 'string') return null;
  const links = user.links ?? {};
  let rights = 0;
  const add = (value) => {
    if (typeof value === 'number') rights |= value;
  };
  add(links[mesh?._id]?.rights);
  add(links[node._id]?.rights);
  add(mesh?.links?.[user._id]?.rights);
  add(node.links?.[user._id]?.rights);
  for (const id of Object.keys(links)) {
    if (!id.startsWith('ugrp/')) continue;
    add(mesh?.links?.[id]?.rights);
    add(node.links?.[id]?.rights);
  }
  // A full site admin may manage every group without a link: let MeshCentral judge.
  if (rights === 0 && user.siteadmin === 0xffffffff) return null;
  // Rights the administrator took from this account (webserver.js removeUserRights).
  if (typeof user.removeRights === 'number') {
    for (const right of [RIGHTS.WAKE, RIGHTS.RESET_OFF]) {
      if (user.removeRights & right) rights &= ~right;
    }
  }
  return rights;
}

/** Whether `rights` include `right`, 0xFFFFFFFF (full rights) included. */
export const hasRight = (rights, right) => (rights & right) !== 0;

/**
 * @typedef {object} Computer
 * @property {string} key stable key (hex of the node id)
 * @property {string} nodeId
 * @property {string} name
 * @property {string} groupId
 * @property {string} groupName
 * @property {boolean} online the MeshAgent is connected
 * @property {string | null} os
 * @property {string[]} users the user sessions the agent reports
 * @property {number | null} connectedAt when the agent connected (online)
 * @property {number | null} lastChange last connection or disconnection seen by MeshCentral
 * @property {number | null} bootTime
 * @property {string | null} ip
 * @property {number | null} rights rights of the account on it
 */

/**
 * @typedef {object} Snapshot
 * @property {Array<{ id: string, name: string }>} groups every agent group the account sees
 * @property {Computer[]} computers
 */

const text = (value) => (typeof value === 'string' && value.trim() !== '' ? value.trim() : null);
const time = (value) => (Number.isFinite(value) && value > 0 ? value : null);

/**
 * @param {object} answers
 * @param {object[]} answers.meshes the `meshes` answer's list
 * @param {Record<string, object[]>} answers.nodes the `nodes` answer's map
 * @param {Record<string, number>} [answers.lastconnects]
 * @param {object | null} [answers.user] userinfo
 * @returns {Snapshot}
 */
export function parseSnapshot({ meshes, nodes, lastconnects = {}, user = null }) {
  const groups = new Map();
  for (const mesh of Array.isArray(meshes) ? meshes : []) {
    if (mesh && typeof mesh._id === 'string' && mesh.mtype === AGENT_GROUP && !mesh.deleted) {
      groups.set(mesh._id, mesh);
    }
  }
  const computers = [];
  const seen = new Set();
  for (const [meshId, list] of Object.entries(nodes ?? {})) {
    const mesh = groups.get(meshId);
    if (!mesh || !Array.isArray(list)) continue;
    for (const node of list) {
      const key = nodeKey(node?._id);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const online = ((node.conn ?? 0) & 1) !== 0;
      computers.push({
        key,
        nodeId: node._id,
        name: text(node.name) ?? text(node.rname) ?? text(node.host) ?? key.slice(0, 12),
        groupId: meshId,
        groupName: text(mesh.name) ?? meshId,
        online,
        os: text(node.osdesc),
        users: Array.isArray(node.users)
          ? [...new Set(node.users.filter((u) => typeof u === 'string' && u.trim() !== ''))]
          : [],
        connectedAt: online ? time(node.agct) : null,
        lastChange: time(lastconnects?.[node._id]),
        bootTime: time(node.lastbootuptime),
        ip: text(node.ip) ?? text(node.host),
        rights: rightsOn(user, mesh, node),
      });
    }
  }
  computers.sort((a, b) => a.groupName.localeCompare(b.groupName) || a.name.localeCompare(b.name));
  return {
    groups: [...groups.values()].map((mesh) => ({
      id: mesh._id,
      name: text(mesh.name) ?? mesh._id,
    })),
    computers,
  };
}

/**
 * Keep the computers of the followed groups (names, compared without case).
 * @param {Snapshot} snapshot
 * @param {string[]} filter lowercase group names; empty: every group
 * @returns {Snapshot}
 */
export function filterGroups(snapshot, filter) {
  if (filter.length === 0) return snapshot;
  return {
    groups: snapshot.groups,
    computers: snapshot.computers.filter((c) => filter.includes(c.groupName.toLowerCase())),
  };
}

/**
 * Read MeshCentral once.
 * @param {ReturnType<import('./client.js').createMeshClient>} client a connected client
 * @returns {Promise<Snapshot>}
 */
export async function readSnapshot(client) {
  const [meshes, nodes, lastconnects] = await Promise.all([
    client.request({ action: 'meshes' }, { byAction: true }),
    client.request({ action: 'nodes' }),
    client.request({ action: 'lastconnects' }, { byAction: true }),
  ]);
  return parseSnapshot({
    meshes: meshes.meshes,
    nodes: nodes.nodes,
    lastconnects: lastconnects.lastconnects,
    user: client.userinfo,
  });
}
