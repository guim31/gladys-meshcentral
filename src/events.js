// -----------------------------------------------------------------------------
// Scene triggers, from the difference between two successive reads.
//
// - computer_offline: the MeshAgent of a computer disconnects (the computer is
//   shut down, asleep, or lost its network). Unlike its "Online" feature, it
//   covers every computer of the followed groups without adding them all to
//   Gladys, and carries the name, group and system for the notification text.
// - computer_back_online: the same computer's agent connects again, with how
//   long it was away (from MeshCentral's date of the disconnection).
//
// Only transitions fire: the first read after a restart of the container only
// sets the reference. After MeshCentral restarts, src/app.js holds the events
// while the agents reconnect, then compares with the read before the outage.
// -----------------------------------------------------------------------------

import { COMPUTER } from './devices.js';

export const TRIGGER = {
  COMPUTER_OFFLINE: 'computer_offline',
  COMPUTER_BACK_ONLINE: 'computer_back_online',
};

const data = (gladys, computer) => ({
  device: gladys.externalIds(COMPUTER, computer.key).device,
  device_name: computer.name,
  group: computer.groupName,
  os: computer.os ?? '',
});

/**
 * Events between two reads.
 * @param {object} gladys
 * @param {import('./meshcentral/model.js').Snapshot | null} previous
 * @param {import('./meshcentral/model.js').Snapshot} current
 * @param {Map<string, number>} wentOffline key -> time it was seen offline
 * @param {number} now
 * @param {Map<string, number>} [lastOnline] key -> last read that saw it online
 * @returns {Array<{ key: string, data: Record<string, string|number|null> }>}
 */
export function transitionEvents(
  gladys,
  previous,
  current,
  wentOffline,
  now,
  lastOnline = new Map(),
) {
  if (!previous) {
    return [];
  }
  const events = [];
  const before = new Map(previous.computers.map((computer) => [computer.key, computer]));
  for (const computer of current.computers) {
    const old = before.get(computer.key);
    if (!old) continue;
    if (old.online && !computer.online) {
      events.push({ key: TRIGGER.COMPUTER_OFFLINE, data: data(gladys, computer) });
    } else if (!old.online && computer.online) {
      // MeshCentral's date of the disconnection, unless older than a read that
      // saw it online (a server crash records none); else when this container saw it go.
      const seen = lastOnline.get(computer.key);
      const since =
        old.lastChange != null && (seen === undefined || old.lastChange >= seen)
          ? old.lastChange
          : wentOffline.get(computer.key);
      events.push({
        key: TRIGGER.COMPUTER_BACK_ONLINE,
        data: {
          ...data(gladys, computer),
          offline_minutes: since === undefined ? null : Math.round((now - since) / 60000),
        },
      });
    }
  }
  return events;
}
