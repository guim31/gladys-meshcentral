# MeshCentral

Brings your **MeshCentral** computers into Gladys: which ones are online, who is logged in, their
operating system, when they were last seen, and wake, restart and shutdown commands for your scenes.

Not affiliated with MeshCentral or its authors. Tested against a real **MeshCentral 1.3.3** server
with a real Linux MeshAgent; Windows sessions and Wake-on-LAN on a real network were not: feedback
welcome.

## Overview

- **Computers**: one Gladys device per computer of your device groups: online (its MeshAgent is
  connected), user session open, logged-in users, operating system, last seen, uptime.
- **MeshCentral summary**: one device with the computers online and offline.
- **Scene triggers**: a computer goes offline, a computer is back online (with how long it was
  away).
- **Commands** (off by default): wake a computer (Wake-on-LAN through MeshCentral), restart it, shut
  it down.
- **Dashboard widget**: computers online and offline, open sessions, and the list of the computers
  that are offline.

The integration keeps a connection open to MeshCentral: a computer that connects or disconnects shows
in Gladys within seconds.

## Requirements

- A **MeshCentral** server reachable from Gladys (self-hosted, Docker or not).
- A MeshCentral **account** that sees the device groups to follow. A dedicated account is best,
  with only the rights it needs ("Reset / Power Off" and "Wake Devices" for the commands).
- An account with **two-factor authentication** cannot log in with its password alone: create a
  **login token** instead (My Account → Login tokens) and use the user name (`~t:...`) and password
  MeshCentral gives you.

## Configuration

| Field                            | What to enter                                                                   |
| -------------------------------- | ------------------------------------------------------------------------------- |
| MeshCentral address              | The address you open MeshCentral with, e.g. `https://mesh.example.com`.         |
| User name                        | The MeshCentral account, or the user name of a login token.                     |
| Password                         | Its password.                                                                   |
| Followed groups                  | Device group names, separated by commas. Empty: every group the account sees.   |
| Accept a self-signed certificate | MeshCentral creates one at installation: turn this on for your own server only. |
| Refresh interval                 | 1 to 10 minutes. Connections and disconnections arrive at once anyway.          |
| Allow power actions              | Off by default. Wake, restart and shutdown.                                     |
| Language of the feature names    | Set when a device is added to Gladys; also used for the messages.               |

With several domains, add the domain path to the address (`https://mesh.example.com/customer1/`).
Then use **Test the connection**: it gives the number of computers followed, in how many groups, and
how many are online — or why it failed.

## Devices

Open the **Discovery** tab of the integration and add the computers to follow.

| Feature           | Unit   | Notes                                                           |
| ----------------- | ------ | --------------------------------------------------------------- |
| Online            | yes/no | The MeshAgent of the computer is connected to MeshCentral.      |
| User session open | yes/no | At least one user is logged in, as the MeshAgent reports it.    |
| Logged-in users   | text   | Their names (`DOMAIN\user` on Windows), or "Nobody".            |
| Operating system  | text   | As MeshCentral shows it.                                        |
| Last seen         | text   | "Now" when online, else the date and time of its disconnection. |
| Uptime            | hours  | Since the last start of the computer, while online.             |
| Computers online  | number | Summary device, followed groups only.                           |
| Computers offline | number | Summary device, followed groups only.                           |

Only the groups "managed using a software agent" are read: Intel AMT only groups, agentless
devices and IP-KVM ports have no MeshAgent to tell whether they are online.

## Widget

The **MeshCentral computers** widget shows the computers online and offline, the open sessions, and
the list of the computers that are offline, under the name you gave them in Gladys. Two settings
hide the sessions and the list.

## Scene triggers

- **MeshCentral computer offline**: its MeshAgent disconnects (computer shut down, asleep, or off the
  network). Any computer of the followed groups, added to Gladys or not. Variables: computer name,
  device group, operating system.
- **MeshCentral computer back online**: the same variables, plus the minutes it was offline.

Both can be limited to one computer. They only fire on a change: a restart of Gladys, of the
integration or of MeshCentral never fires them (after MeshCentral comes back, the integration waits 3 minutes for the agents to reconnect).

## Commands

**Wake a computer**, **Restart a computer** and **Shut down a computer**, as buttons of the
integration page and as scene actions. Off by default: turn on "Allow power actions".

- The MeshCentral account needs the **"Wake Devices"** right on the group to wake, and the **"Reset / Power Off"** right to restart or shut down. The integration checks them first: MeshCentral itself
  would accept the command and silently do nothing.
- Restart and shutdown need the computer online; they close the open sessions without asking, and
  unsaved work is lost.
- Wake-on-LAN is sent by the MeshAgents online in your groups and by the server: it needs a
  computer that MeshCentral has already seen (it knows its network card), Wake-on-LAN turned on in
  its firmware, and another agent on the same network.

## Scene examples

- When a MeshCentral computer goes offline, send a message: "{{triggerEvent.data.device_name}} ({{triggerEvent.data.group}}) is offline".
- Every weekday at 7:30, wake the office computer.
- At 23:00, when "User session open" of the children's computer is "no", shut it down.

## Troubleshooting

| Message                              | What to do                                                                  |
| ------------------------------------ | --------------------------------------------------------------------------- |
| User name or password refused        | Check them; the integration does not try again until you save or test.      |
| Two-factor authentication            | Create a login token in MeshCentral and use its user name and password.     |
| Blocked after too many failed logins | MeshCentral blocks for 10 minutes by default: wait, then test again.        |
| Certificate refused                  | Turn on "Accept a self-signed certificate", or give MeshCentral a real one. |
| Does not answer like MeshCentral     | Check the address, and the domain path if your server has several domains.  |
| No followed group                    | Check "Followed groups" and that the account sees these groups.             |

## Limits

- Tested against a real MeshCentral 1.3.3 with a real Linux MeshAgent (in a container); the
  Windows sessions, Wake-on-LAN and the effect of restart and shutdown on a real computer were not:
  feedback welcome on the forum.
- The logged-in users are what the MeshAgent reports; an offline computer shows "Nobody".
- A wrong password is not retried by itself, so that MeshCentral does not block the address of
  Gladys.
- Computers of agentless groups are not shown, nor a computer shared with the account without its group.
- A server that pages the device list (`maxDeviceView`) only gives its first page.
