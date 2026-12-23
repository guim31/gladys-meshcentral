// -----------------------------------------------------------------------------
// The "computers" dashboard widget: computers online and offline, user
// sessions open, and the list of the computers that are offline.
//
// Built from the latest read of MeshCentral, never from a request of its own:
// opening a dashboard costs MeshCentral nothing. Pre-localized from the
// `language` of the request (the core caches per language). The computer
// names are the ones given in Gladys when the device was added (CLAUDE.md,
// IRVE 1.0.1). Budget of the core: 8 components, 2 texts at most.
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { WIDGET_TEXT, pick } from './i18n.js';

export const WIDGET = { COMPUTERS: 'computers' };

const MAX_STATUS_ROWS = 10;

const tile = (label, value, icon) => ({ type: 'value', label, value, icon });

/**
 * @param {object} options
 * @param {import('./meshcentral/model.js').Snapshot | null} options.snapshot
 * @param {string} options.language
 * @param {boolean} options.configured
 * @param {object | null} [options.error] the reason of the last failed read (multi-language)
 * @param {(key: string) => string | null} [options.nameOf] name given in Gladys, by computer key
 * @param {{ show_offline_list?: boolean, show_sessions?: boolean }} [options.settings]
 */
export function buildComputersContent({
  snapshot,
  language,
  configured,
  error = null,
  nameOf = () => null,
  settings = {},
}) {
  const t = (key) => pick(WIDGET_TEXT[key], language);
  if (!configured) {
    return { ttl_seconds: 60, components: [{ type: 'text', text: t('notConfigured') }] };
  }
  if (error) {
    return { ttl_seconds: 30, components: [{ type: 'text', text: error[language] ?? error.en }] };
  }
  if (!snapshot) {
    return {
      ttl_seconds: 30,
      components: [{ type: 'text', variant: 'caption', text: t('waiting') }],
    };
  }
  if (snapshot.computers.length === 0) {
    return { ttl_seconds: 60, components: [{ type: 'text', text: t('noDevice') }] };
  }

  const down = snapshot.computers.filter((computer) => !computer.online);
  const components = [
    tile(t('online'), snapshot.computers.length - down.length, 'monitor'),
    tile(t('offline'), down.length, 'power'),
  ];
  if (settings.show_sessions !== false) {
    const sessions = snapshot.computers.filter((c) => c.online && c.users.length > 0).length;
    components.push(tile(t('sessions'), sessions, 'user'));
  }
  if (settings.show_offline_list !== false) {
    const items = down.slice(0, MAX_STATUS_ROWS).map((computer) => ({
      label: (nameOf(computer.key) ?? computer.name).slice(0, 40),
      value: computer.groupName.slice(0, 40),
      color: WIDGET_COLORS.DANGER,
      icon: 'power',
    }));
    if (items.length === 0) {
      items.push({
        label: t('allOnline'),
        value: `${snapshot.computers.length}/${snapshot.computers.length}`,
        color: WIDGET_COLORS.SUCCESS,
        icon: 'check-circle',
      });
    }
    components.push({ type: 'status', items });
  }
  return { ttl_seconds: 60, components };
}
