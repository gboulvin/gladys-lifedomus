// -----------------------------------------------------------------------------
// SDK wiring of the Lifedomus integration: every handler, registered on the
// `gladys` client BEFORE connect(). index.js creates the client and connects;
// the tests register the same handlers on the SDK's fake Gladys.
// -----------------------------------------------------------------------------

import { logger } from '@gladysassistant/integration-sdk';
import { ACTIONS } from './actions.js';
import { normalizeConfig } from './config.js';
import { buildCommand, featureNameOf } from './devices.js';
import { Hub } from './hub.js';
import { SCENE_ACTIONS } from './scenes.js';
import { WIDGETS, refreshWidgets } from './widgets.js';

/** Register every handler on `gladys`; `hub` is injectable for the tests. */
export function registerHandlers(gladys, { hub = new Hub(gladys) } = {}) {
  hub.configure(normalizeConfig());

  let pollTimer = null;

  // Read the box, then nudge the dashboards: the widget shows what was read.
  async function refreshAll() {
    await hub.refresh();
    refreshWidgets(gladys);
  }

  function startPolling() {
    stopPolling();
    pollTimer = setInterval(() => {
      refreshAll().catch((err) => logger.error('Refresh failed', err));
    }, hub.config.poll_frequency * 1000);
  }

  function stopPolling() {
    clearInterval(pollTimer);
    pollTimer = null;
  }

  async function publishDevices() {
    if (!hub.configured) {
      return;
    }
    await gladys.publishDiscoveredDevices(await hub.discover());
  }

  // --- Discovery: Gladys asks for the list of devices --------------------------
  gladys.onScanRequest(async () => {
    logger.info('onScanRequest -> publishing discovered devices');
    await publishDevices();
  });

  // --- Command: the user acts on a controllable feature ------------------------
  gladys.onSetValue(async (device, feature, value) => {
    logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
    const snapshot = hub.snapshotOf(device.external_id);
    const featureName = snapshot && featureNameOf(gladys, snapshot, feature.external_id);
    const command = snapshot && featureName && buildCommand(snapshot, featureName, value);
    if (!command) {
      // Throw: the SDK sends a success:false acknowledgement to Gladys.
      throw new Error(`No command for ${feature.external_id}`);
    }
    await hub.execute(command);
    // Feedback: the box applied the command, reflect it without waiting for the poll.
    if (featureName !== 'cover-state') {
      await gladys.publishState(feature.external_id, value);
    }
  });

  // --- Manifest actions: buttons of the Configuration screen -------------------
  for (const [key, handler] of Object.entries(ACTIONS)) {
    gladys.onAction(key, () => handler(hub));
  }

  // --- Scene actions -----------------------------------------------------------
  for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
    gladys.onSceneAction(key, (fields) => handler(hub, { fields }));
  }

  // --- Dashboard widgets -------------------------------------------------------
  for (const [key, widget] of Object.entries(WIDGETS)) {
    gladys.onWidgetGet(key, () => widget.get(hub));
    gladys.onWidgetAction(key, (actionKey, params) => widget.action(hub, { actionKey, params }));
  }

  // --- Configuration updated by the user ---------------------------------------
  gladys.onConfigUpdated(async (newConfig) => {
    logger.info('onConfigUpdated -> new configuration received');
    hub.configure(normalizeConfig(newConfig));
    await initialize();
  });

  // --- Connection lifecycle ----------------------------------------------------
  async function initialize() {
    try {
      if (!hub.configured) {
        stopPolling();
        await gladys.setConnectionStatus(false, {
          en: 'Fill in the configuration of the box.',
          fr: 'Renseignez la configuration de la box.',
          de: 'Tragen Sie die Konfiguration der Box ein.',
          es: 'Rellene la configuración de la caja.',
        });
        return;
      }
      await publishDevices();
      await hub.refresh();
      startPolling();
      await gladys.setConnectionStatus(
        hub.connected === true,
        hub.connected
          ? undefined
          : {
              en: 'The box cannot be reached, check the address and the credentials.',
              fr: "La box est injoignable, vérifiez l'adresse et les identifiants.",
              de: 'Die Box ist nicht erreichbar, prüfen Sie Adresse und Zugangsdaten.',
              es: 'No se puede acceder a la caja, compruebe la dirección y las credenciales.',
            },
      );
      refreshWidgets(gladys);
    } catch (err) {
      logger.error('Initialization failed', err);
      await gladys
        .setConnectionStatus(false, {
          en: 'The box cannot be read, check the address and the credentials.',
          fr: "La box ne peut pas être lue, vérifiez l'adresse et les identifiants.",
          de: 'Die Box kann nicht gelesen werden, prüfen Sie Adresse und Zugangsdaten.',
          es: 'No se puede leer la caja, compruebe la dirección y las credenciales.',
        })
        .catch(() => {});
    }
  }

  // Nobody awaits this listener: an error escaping it would stop the container.
  // When Gladys refuses the read, the SDK still holds the configuration it read
  // just before emitting 'connected'.
  const onConnected = async () => {
    hub.configure(normalizeConfig(await gladys.getConfig().catch(() => gladys.config)));
    await initialize();
  };
  gladys.on('connected', () =>
    onConnected().catch((err) => logger.error(`Start failed: ${err.message}`)),
  );

  gladys.on('disconnected', () => stopPolling());

  // --- Graceful shutdown -------------------------------------------------------
  gladys.handleShutdown((signal) => {
    logger.info(`Received ${signal} -> graceful shutdown`);
    stopPolling();
  });

  return { hub };
}
