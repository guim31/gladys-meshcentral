# Security policy

## Reporting a vulnerability

Please do **not** report a security problem in a public issue, pull request or
forum post.

Report it privately through GitHub instead: open the **Security** tab of this
repository, then **Report a vulnerability**.

No such button? Private reporting is not enabled yet: open an issue that only
asks the maintainers for a private contact, without any detail of the problem,
and send the report there.

Include, when you can:

- the version of the integration and of Gladys;
- what an attacker can do, and the steps to reproduce it;
- the log lines that help (remove tokens, passwords and addresses first).

The fix ships as a new version of the integration, and the advisory is
published once users can update.

## Supported versions

Only the latest release receives security fixes: update the integration from
Gladys before reporting a problem.

## Scope

In scope: the code of this repository and the Docker image it publishes.

What the integration handles:

- **The MeshCentral password** (or the password of a login token), stored by
  Gladys in the integration configuration (not in `/data`). It is sent only to
  the MeshCentral address you configured, in the `x-meshauth` header of the
  control connection, and never written to the logs. A dedicated account with
  only the rights it needs, or a login token, is recommended.
- **Nothing is stored in `/data`**: the state of the computers lives in memory.
- **Network**: one WebSocket connection (HTTPS, or HTTP if you typed it) to
  your MeshCentral server only. A self-signed certificate is accepted only when
  you turn the option on. A refused login is never retried by itself.
- **Commands**: wake, restart and shut down are off by default, and are sent
  only for a computer of the followed groups on which the account has the
  matching right.

Out of scope: Gladys Assistant itself (see its
[security policy](https://github.com/GladysAssistant/Gladys/security/policy)),
MeshCentral and the computers it manages.
