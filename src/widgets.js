// -----------------------------------------------------------------------------
// Dashboard widget (manifest `widgets`): the state of the box at a glance, and a
// shortcut to re-read it. The content is declarative: the core renders it.
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';

export const GATEWAY_STATUS_WIDGET = 'gateway_status';
const ACTION_REFRESH = 'refresh';

const text = (en, fr, de, es) => ({ en, fr, de, es });

function connectionStatus(hub) {
  if (!hub.configured) {
    return {
      value: text('Not configured', 'Non configurée', 'Nicht konfiguriert', 'Sin configurar'),
      color: WIDGET_COLORS.WARNING,
    };
  }
  if (hub.connected === true) {
    return {
      value: text('Connected', 'Connectée', 'Verbunden', 'Conectada'),
      color: WIDGET_COLORS.SUCCESS,
    };
  }
  if (hub.connected === false) {
    return {
      value: text('Unreachable', 'Injoignable', 'Nicht erreichbar', 'Inaccesible'),
      color: WIDGET_COLORS.DANGER,
    };
  }
  return {
    value: text('Connecting…', 'Connexion…', 'Verbindung…', 'Conectando…'),
    color: WIDGET_COLORS.NEUTRAL,
  };
}

export const WIDGETS = {
  [GATEWAY_STATUS_WIDGET]: {
    async get(hub) {
      const counts = hub.counts();
      return {
        // The rows follow the refresh of the box: index.js nudges the widget
        // after each one, the TTL is a safety net.
        ttl_seconds: 120,
        components: [
          {
            type: 'status',
            items: [
              {
                label: text('Lifedomus box', 'Box Lifedomus', 'Lifedomus-Box', 'Caja Lifedomus'),
                icon: 'wifi',
                ...connectionStatus(hub),
              },
              {
                label: text('Lights', 'Lumières', 'Lichter', 'Luces'),
                icon: 'lightbulb',
                value: String(counts.light),
                color: WIDGET_COLORS.NEUTRAL,
              },
              {
                label: text('Shutters', 'Volets', 'Rollläden', 'Persianas'),
                icon: 'blinds',
                value: String(counts.cover),
                color: WIDGET_COLORS.NEUTRAL,
              },
              {
                label: text(
                  'Sensors and detectors',
                  'Capteurs et détecteurs',
                  'Sensoren und Melder',
                  'Sensores y detectores',
                ),
                icon: 'activity',
                value: String(counts.sensor + counts.detector),
                color: WIDGET_COLORS.NEUTRAL,
              },
            ],
          },
          {
            type: 'button',
            label: text(
              'Refresh now',
              'Rafraîchir maintenant',
              'Jetzt aktualisieren',
              'Actualizar ahora',
            ),
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTION_REFRESH, params: {} },
          },
        ],
      };
    },

    async action(hub, { actionKey }) {
      if (actionKey !== ACTION_REFRESH) {
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      const devices = await hub.refresh();
      return hub.connected
        ? text(
            `${devices} devices read.`,
            `${devices} appareils lus.`,
            `${devices} Geräte gelesen.`,
            `${devices} dispositivos leídos.`,
          )
        : text(
            'The box does not answer.',
            'La box ne répond pas.',
            'Die Box antwortet nicht.',
            'La caja no responde.',
          );
    },
  },
};

/** Ask the core to re-pull the widgets now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
