// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), keyed by the manifest `key`.
//
// Fields arrive resolved; the returned object holds the declared outputs. A
// throw fails THIS action only (the scene continues).
// -----------------------------------------------------------------------------

import { COVER_STATE, KINDS, coverCommand, lightCommand } from './devices.js';

const COVER_ACTIONS = { open: COVER_STATE.OPEN, close: COVER_STATE.CLOSE, stop: COVER_STATE.STOP };

export const SCENE_ACTIONS = {
  async refresh_devices(hub) {
    const devices = await hub.refresh();
    return { devices, connected: hub.connected === true };
  },

  async set_light(hub, { fields }) {
    const snapshot = hub.snapshotOf(fields.device);
    if (!snapshot || (snapshot.kind !== KINDS.LIGHT && snapshot.kind !== KINDS.DIMMER)) {
      return { done: false };
    }
    await hub.execute(lightCommand(snapshot, fields.state === 'on'));
    return { done: true };
  },

  async move_cover(hub, { fields }) {
    const snapshot = hub.snapshotOf(fields.device);
    const value = COVER_ACTIONS[fields.movement];
    if (!snapshot || snapshot.kind !== KINDS.COVER || value === undefined) {
      return { done: false };
    }
    await hub.execute(coverCommand(snapshot, value));
    return { done: true };
  },
};
