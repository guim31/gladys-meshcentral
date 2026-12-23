# MeshCentral for Gladys Assistant

A [Gladys Assistant](https://gladysassistant.com) external integration for
[**MeshCentral**](https://meshcentral.com), the open-source remote management
server, through its control channel (`control.ashx`, the one of its web
interface and of `meshctrl.js`).

- One Gladys device per computer of your device groups: online (its MeshAgent
  is connected), user session open, logged-in users, operating system, last
  seen, uptime.
- A summary device: computers online and offline.
- Scene triggers: a computer goes offline, a computer is back online.
- Wake (Wake-on-LAN through MeshCentral), restart and shut down a computer, as
  buttons and scene actions, **off by default**, checked against the rights of
  the account.
- A dashboard widget: computers online and offline, open sessions, the
  computers that are offline.
- Followed groups; connections and disconnections arrive at once (MeshCentral
  events), and a full read every 1 to 10 minutes (three requests).

Tested against a real **MeshCentral 1.3.3** (official Docker image) with a real
Linux MeshAgent in a second container: login and its refusals, discovery,
states, a real disconnection and its scene event, Wake-on-LAN and restart
requests. Windows sessions, Wake-on-LAN on a real network and the effect of a
restart or a shutdown on a real computer were not: feedback welcome.

Not affiliated with MeshCentral or its authors.

## Requirements

- Gladys Assistant 5.1.0 or later.
- A MeshCentral server reachable from Gladys, and an account that sees the
  device groups to follow. With two-factor authentication, use a login token
  (My Account → Login tokens).

## Installation

In Gladys, open **Integrations → Install from GitHub** and enter
`https://github.com/guim31/gladys-meshcentral`. Then fill in the MeshCentral
address, the user name and the password, and use **Test the connection**.

User documentation: [English](docs/en.md), [français](docs/fr.md),
[Deutsch](docs/de.md), [español](docs/es.md).

## Limits

- Only the groups managed by a software agent: Intel AMT only groups,
  agentless devices and IP-KVM ports have no online state.
- The logged-in users are what the MeshAgent reports.
- A refused login is not retried by itself (MeshCentral blocks an address
  after 10 failed logins in 10 minutes): save the configuration or test the
  connection to try again.

## Development

```bash
npm ci
npm run format:check
npm run lint
npm test
npx -y github:GladysAssistant/integration-store --skip-image-check .
```

Rules for contributors and coding assistants: [CLAUDE.md](CLAUDE.md).

## Credits

- Started from the official
  [integration template](https://github.com/GladysAssistant/integration-template-js)
  and built on the
  [Gladys integration SDK](https://github.com/GladysAssistant/integration-sdk-js).
- The protocol follows [MeshCentral](https://github.com/Ylianst/MeshCentral)
  (Apache-2.0, Ylian Saint-Hilaire and contributors): `meshuser.js`,
  `webserver.js` and `meshctrl.js` of release 1.3.3.
- The architecture follows [gladys-uisp](https://github.com/guim31/gladys-uisp).
- Cover: the MeshCentral logo, from the MeshCentral repository
  (`public/android-chrome-512x512.png`, Apache-2.0), used to name the product.

## License

Apache-2.0, see [LICENSE](LICENSE).
