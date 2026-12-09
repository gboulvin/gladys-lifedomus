// -----------------------------------------------------------------------------
// The Lifedomus box as seen by the integration: one client, the last snapshot of
// every device, and the refresh that keeps Gladys up to date.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { LifedomusClient } from './client.js';
import { isConfigured } from './config.js';
import {
  CATEGORIES,
  KINDS,
  buildDevice,
  buildStates,
  externalKind,
  isSupported,
  parseDevice,
  readValues,
} from './devices.js';

const logger = createLogger({ name: 'hub' });

// Scene trigger keys, as declared in the manifest `scene_triggers` field.
export const TRIGGER_DETECTOR = 'detector_triggered';
export const TRIGGER_CONNECTION = 'connection_changed';
export const SCENE_TRIGGER_KEYS = [TRIGGER_DETECTOR, TRIGGER_CONNECTION];

const HEARTBEAT_MS = 30 * 60 * 1000;

export class Hub {
  /**
   * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
   * @param {{ createClient?: (config: object) => LifedomusClient }} [options]
   */
  constructor(gladys, options = {}) {
    this.gladys = gladys;
    this.createClient = options.createClient ?? ((config) => new LifedomusClient(config));
    this.config = null;
    this.client = null;
    /** external_id of the device -> last snapshot. */
    this.snapshots = new Map();
    /** null until the first answer, then true/false. */
    this.connected = null;
    this.version = '';
    this.lastRefresh = null;
    this.lastError = '';
  }

  configure(config) {
    this.config = config;
    this.client = isConfigured(config) ? this.createClient(config) : null;
    this.snapshots = new Map();
    this.connected = null;
    this.lastError = '';
  }

  get configured() {
    return this.client !== null;
  }

  /** Read every category of the box. Throws when the box cannot be read. */
  async fetchSnapshots() {
    if (!this.client) {
      throw new Error('The integration is not configured');
    }
    const lists = await Promise.all(
      CATEGORIES.map(async ({ clsid, kind }) => {
        const nodes = await this.client.getDevices(clsid);
        return nodes.map((node) => parseDevice(node, kind)).filter(isSupported);
      }),
    );
    return lists.flat();
  }

  /** Devices as Gladys discovers them. */
  async discover() {
    const snapshots = await this.fetchSnapshots();
    this.#remember(snapshots);
    return snapshots.map((snapshot) => buildDevice(this.gladys, snapshot));
  }

  #remember(snapshots) {
    this.snapshots = new Map(
      snapshots.map((snapshot) => [
        this.gladys.externalIds(externalKind(snapshot), snapshot.key).device,
        snapshot,
      ]),
    );
  }

  /**
   * Read the box, publish the changed states and fire the scene events.
   * Resolves the number of devices read; never rejects (the failure is kept in
   * `lastError` and fires `connection_changed`).
   */
  async refresh() {
    if (!this.client) {
      return 0;
    }
    let snapshots;
    try {
      snapshots = await this.fetchSnapshots();
      if (!this.version) {
        this.version = await this.client.getVersion().catch(() => '');
      }
    } catch (err) {
      logger.warn(`Refresh failed: ${err.message}`);
      this.lastError = err.message;
      await this.#setConnected(false);
      return 0;
    }
    const previous = this.snapshots;
    this.#remember(snapshots);
    this.lastRefresh = new Date();
    this.lastError = '';
    await this.#setConnected(true);

    const states = snapshots.flatMap((snapshot) => buildStates(this.gladys, snapshot));
    try {
      if (states.length > 0) {
        await this.gladys.publishChangedStates(states, { heartbeat: HEARTBEAT_MS });
      }
    } catch (err) {
      logger.error('Publishing the states failed', err);
    }
    for (const [externalId, snapshot] of this.snapshots) {
      await this.#fireDetector(externalId, snapshot, previous.get(externalId));
    }
    return snapshots.length;
  }

  // One event per 0 -> 1 transition, never one per poll nor on the clear.
  async #fireDetector(externalId, snapshot, before) {
    if (snapshot.kind !== KINDS.DETECTOR || !before) {
      return;
    }
    const now = readValues(snapshot).triggered === 1;
    const was = readValues(before).triggered === 1;
    if (now && !was) {
      try {
        await this.gladys.publishSceneEvent(TRIGGER_DETECTOR, {
          device: externalId,
          device_name: snapshot.label,
          room: snapshot.room,
        });
      } catch (err) {
        logger.error('Publishing the detector event failed', err);
      }
    }
  }

  async #setConnected(connected) {
    const changed = this.connected !== null && this.connected !== connected;
    this.connected = connected;
    if (changed) {
      try {
        await this.gladys.publishSceneEvent(TRIGGER_CONNECTION, {
          status: connected ? 'connected' : 'lost',
        });
      } catch (err) {
        logger.error('Publishing the connection event failed', err);
      }
    }
  }

  /** Snapshot of a device from its Gladys external id. */
  snapshotOf(externalId) {
    return this.snapshots.get(externalId);
  }

  /** Run a command built by `devices.js`, then re-read the box. */
  async execute(command) {
    if (!this.client) {
      throw new Error('The integration is not configured');
    }
    await this.client.executeAction(command);
  }

  /** Counts of the known devices, by kind. */
  counts() {
    const counts = { light: 0, cover: 0, sensor: 0, detector: 0 };
    for (const snapshot of this.snapshots.values()) {
      const kind = externalKind(snapshot);
      counts[kind] += 1;
    }
    return counts;
  }
}
