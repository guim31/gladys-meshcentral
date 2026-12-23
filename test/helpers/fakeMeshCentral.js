// -----------------------------------------------------------------------------
// A fake MeshCentral control channel (`/control.ashx`), on 127.0.0.1.
//
// Its answers start from those of a real MeshCentral 1.3.3 with a real
// MeshAgent (test/fixtures/meshcentral/real-1.3.3.json): the "Office" group
// and its two computers. A "Home" group follows the same schema, with what a
// container agent cannot show: Windows computers, a user session open (the
// `users` field the agent reports, meshagent.js), and rights without "Power
// actions"; an agentless group must be left out. The login, the refusals and
// the commands follow meshuser.js and webserver.js of that same release.
// -----------------------------------------------------------------------------

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { WebSocketServer } from 'ws';

export const USERNAME = 'gladys';
export const PASSWORD = 'correct horse';

const real = JSON.parse(
  await readFile(new URL('../fixtures/meshcentral/real-1.3.3.json', import.meta.url), 'utf8'),
);

export const OFFICE = 'mesh//Vy6213Ksjd6QNnrpDsiULJ4akjDYsawPRWV2rk8j5hDATKSgVDWbX8wqDcxUldqI';
export const HOME = 'mesh//zPOi1SLVE2rcaXiRweemhv1aRvLh7B$d59a51nnAr6yB$VUHmNLZji@6NQbHts@W';
export const PRINTERS = 'mesh//mAvlWqjqIl7n5$TmaY2Hv$WaeuUsmP7Bkalw$FCjfayKjqGZLs0a6DuDUzVusSXM';

/** Node ids of the scenario. */
export const NODES = {
  officeOnline: 'node//UVO6hIoPCZbbq1W1Ki5cdJhgQXuAhJPhW4ITmGFpwlVy$GFrSbJjGjNUSw6zhog7',
  officeOffline: 'node//R2i8IqPhulgTddjYLsnq7sw@TqkKqrP1LA9YSOgdNsWwjQpOmDgzYSRZzarlNEFU',
  livingRoom: 'node//vlnnW7skqg@upNqMQusGegsYoTS07oy8OJaFSS6BjlKoaA@m5PiuL1GTM9nnojCj',
  kidsLaptop: 'node//rJPhyEGWy6dk8AbS5bEhaeOKYp5KFaJIZ5n4RIwrbL7ckmNFyr4MQOALX@FBvBnY',
  printer: 'node//I56MP25FDTVUlCisZFHllFz6MDkJEeaFmbS$o9qvCx9jkXHiBIJYe6gm5iD6dLL@',
};

const FULL = 4294967295;
/** Wake (0x40) and remote control (0x08), no "Power actions" (0x40000). */
const HOME_RIGHTS = 0x48;

const BOOT = Date.UTC(2026, 10, 1, 7, 0, 0);

function windowsNode(id, name, extra) {
  return {
    type: 'node',
    mtype: 2,
    _id: id,
    icon: 1,
    name,
    rname: name,
    domain: '',
    agent: { ver: 0, id: 4, caps: 31, core: 'Feb 15 2026, 268273611', root: true },
    host: '192.0.2.31',
    firstconnect: Date.UTC(2026, 9, 1),
    ip: '192.0.2.31',
    osdesc: 'Microsoft Windows 11 Pro - 24H2/26100',
    lastbootuptime: BOOT,
    ...extra,
  };
}

/** A fresh scenario, the tests change it through the helpers. */
export function createMeshState() {
  const office = structuredClone(real.nodes.nodes[OFFICE]);
  const userinfo = {
    ...structuredClone(real.userinfo),
    _id: `user//${USERNAME}`,
    name: USERNAME,
    links: { [OFFICE]: { rights: FULL }, [HOME]: { rights: HOME_RIGHTS } },
  };
  const meshes = [
    ...structuredClone(real.meshes.meshes).map((mesh) => ({
      ...mesh,
      links: { [`user//${USERNAME}`]: { name: USERNAME, rights: FULL } },
    })),
    {
      type: 'mesh',
      _id: HOME,
      name: 'Home',
      mtype: 2,
      domain: '',
      links: { [`user//${USERNAME}`]: { name: USERNAME, rights: HOME_RIGHTS } },
    },
    {
      type: 'mesh',
      _id: PRINTERS,
      name: 'Printers',
      mtype: 3,
      domain: '',
      links: { [`user//${USERNAME}`]: { name: USERNAME, rights: FULL } },
    },
  ];
  const nodes = {
    [OFFICE]: office,
    [HOME]: [
      windowsNode(NODES.livingRoom, 'Living room PC', {
        conn: 1,
        pwr: 1,
        agct: Date.UTC(2026, 10, 2, 6, 30),
        users: ['LIVINGROOM\\alice'],
      }),
      windowsNode(NODES.kidsLaptop, 'Kids laptop', {
        osdesc: 'Microsoft Windows 10 Home - 22H2/19045',
        host: '192.0.2.32',
        ip: '192.0.2.32',
      }),
    ],
    [PRINTERS]: [
      {
        type: 'node',
        mtype: 3,
        _id: NODES.printer,
        name: 'Hall printer',
        host: '192.0.2.40',
        domain: '',
      },
    ],
  };
  const lastconnects = {
    ...structuredClone(real.lastconnects.lastconnects),
    [NODES.livingRoom]: Date.UTC(2026, 10, 2, 6, 30),
    [NODES.kidsLaptop]: Date.UTC(2026, 10, 1, 21, 15),
  };

  const find = (id) =>
    Object.values(nodes)
      .flat()
      .find((node) => node._id === id);

  return {
    username: USERNAME,
    password: PASSWORD,
    /** Answer the login with `tokenrequired` (an account with 2FA). */
    twoFactor: false,
    /** Close the socket without a word (an unknown domain). */
    silent: false,
    userinfo,
    meshes,
    nodes,
    lastconnects,
    /** Login attempts received. */
    logins: 0,
    /** Every command received, in order. */
    commands: [],
    /** The answer of `wakedevices` for one device. */
    wakeResult: 'Used 2 device(s) to send wake packets',

    /** An agent connects or disconnects (state only, no event). */
    setOnline(id, online, at = Date.UTC(2026, 10, 2, 9, 0)) {
      const node = find(id);
      if (online) {
        node.conn = 1;
        node.pwr = 1;
        node.agct = at;
      } else {
        delete node.conn;
        delete node.pwr;
        delete node.agct;
      }
      this.lastconnects[id] = at;
    },

    setUsers(id, users) {
      find(id).users = users;
    },
  };
}

/**
 * @param {{ state?: ReturnType<typeof createMeshState> }} [options]
 */
export async function startFakeMeshCentral({ state = createMeshState() } = {}) {
  const sockets = new Set();
  const wss = new WebSocketServer({ noServer: true });
  const server = createServer((req, res) => {
    res.writeHead(404);
    res.end();
  });
  server.on('upgrade', (req, socket, head) => {
    if (!req.url.startsWith('/control.ashx')) {
      socket.end('HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\n\r\n');
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => onConnection(ws, req));
  });

  function onConnection(ws, req) {
    state.logins += 1;
    if (state.silent) {
      ws.close();
      return;
    }
    const [user, pass] = String(req.headers['x-meshauth'] ?? '')
      .split(',')
      .map((part) => Buffer.from(part, 'base64').toString());
    const refuse = (msg) => {
      ws.send(JSON.stringify({ action: 'close', cause: 'noauth', msg }));
      ws.close();
    };
    if (user !== state.username || pass !== state.password) {
      refuse('noauth-2d');
      return;
    }
    if (state.twoFactor) {
      refuse('tokenrequired');
      return;
    }
    sockets.add(ws);
    ws.on('close', () => sockets.delete(ws));
    ws.send(JSON.stringify({ action: 'serverinfo', serverinfo: real.serverinfo }));
    ws.send(JSON.stringify({ action: 'userinfo', userinfo: state.userinfo }));
    ws.send(JSON.stringify({ action: 'traceinfo', traceSources: null }));
    ws.on('message', (raw) => {
      const command = JSON.parse(raw.toString());
      state.commands.push(command);
      const send = (message) => ws.send(JSON.stringify(message));
      switch (command.action) {
        case 'meshes':
          // No responseid in this answer (meshuser.js serverCommandMeshes).
          send({ action: 'meshes', meshes: state.meshes });
          break;
        case 'nodes':
          send({ action: 'nodes', responseid: command.responseid, nodes: state.nodes });
          break;
        case 'lastconnects':
          send({ action: 'lastconnects', lastconnects: state.lastconnects });
          break;
        case 'wakedevices':
          send({ action: 'wakedevices', responseid: command.responseid, result: state.wakeResult });
          break;
        case 'poweraction':
          // Always "ok", whatever the rights (meshuser.js).
          send({ action: 'poweraction', responseid: command.responseid, result: 'ok' });
          break;
        case 'ping':
          send({ action: 'pong' });
          break;
        default:
          break;
      }
    });
  }

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}`,
    state,
    /** Push an event to every connected session, as MeshCentral does. */
    emit(event) {
      for (const ws of sockets) ws.send(JSON.stringify({ action: 'event', event }));
    },
    /** Stop answering, pings included, as a dead network link does. */
    freeze() {
      for (const ws of sockets) ws._socket.pause();
    },
    /** Close every session, as a restart of MeshCentral does. */
    dropSessions() {
      for (const ws of sockets) ws.terminate();
    },
    get sessions() {
      return sockets.size;
    },
    /** Commands of one action. */
    calls(action) {
      return state.commands.filter((command) => command.action === action);
    },
    async close() {
      for (const ws of sockets) ws.terminate();
      wss.close();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}
