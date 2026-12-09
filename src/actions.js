// -----------------------------------------------------------------------------
// Manifest actions: the buttons of the Configuration screen. The resolved message
// is shown under the button (multi-language object, English mandatory).
// -----------------------------------------------------------------------------

import { isConfigured } from './config.js';

const LANGUAGES = ['en', 'fr', 'de', 'es'];

// Build the same message in every language from a template per language.
const localize = (build) => Object.fromEntries(LANGUAGES.map((lang) => [lang, build(lang)]));

const LABELS = {
  incomplete: {
    en: 'Fill in and save the host, site, user and password first.',
    fr: "Renseignez et enregistrez d'abord l'adresse, le site, l'utilisateur et le mot de passe.",
    de: 'Tragen Sie zuerst Adresse, Standort, Benutzer und Passwort ein und speichern Sie.',
    es: 'Rellene y guarde primero la dirección, el sitio, el usuario y la contraseña.',
  },
  noHost: {
    en: 'Fill in and save the address of the box first.',
    fr: "Renseignez et enregistrez d'abord l'adresse de la box.",
    de: 'Tragen Sie zuerst die Adresse der Box ein und speichern Sie.',
    es: 'Rellene y guarde primero la dirección de la caja.',
  },
  connected: {
    en: (version, count) =>
      `Connected${version ? ` (box ${version})` : ''}: ${count} devices found.`,
    fr: (version, count) =>
      `Connecté${version ? ` (box ${version})` : ''} : ${count} appareils trouvés.`,
    de: (version, count) =>
      `Verbunden${version ? ` (Box ${version})` : ''}: ${count} Geräte gefunden.`,
    es: (version, count) =>
      `Conectado${version ? ` (caja ${version})` : ''}: ${count} dispositivos encontrados.`,
  },
  failed: {
    en: (reason) => `Connection failed: ${reason}`,
    fr: (reason) => `Échec de la connexion : ${reason}`,
    de: (reason) => `Verbindung fehlgeschlagen: ${reason}`,
    es: (reason) => `Error de conexión: ${reason}`,
  },
  accounts: {
    en: 'Sites and users',
    fr: 'Sites et utilisateurs',
    de: 'Standorte und Benutzer',
    es: 'Sitios y usuarios',
  },
  none: {
    en: 'The box returned no site.',
    fr: "La box n'a renvoyé aucun site.",
    de: 'Die Box hat keinen Standort geliefert.',
    es: 'La caja no devolvió ningún sitio.',
  },
};

/**
 * Handlers keyed by manifest action key. `hub` is the Hub of the integration.
 */
export const ACTIONS = {
  // Open a session and read the devices, to validate the configuration.
  async test_connection(hub) {
    if (!isConfigured(hub.config)) {
      return LABELS.incomplete;
    }
    try {
      const client = hub.createClient(hub.config);
      await client.login();
      const version = await client.getVersion().catch(() => '');
      const count = (await hub.fetchSnapshots()).length;
      return localize((lang) => LABELS.connected[lang](version, count));
    } catch (err) {
      return localize((lang) => LABELS.failed[lang](err.message));
    }
  },

  // The site and user keys are not shown anywhere in the box screens: list them.
  async list_accounts(hub) {
    if (!hub.config?.host) {
      return LABELS.noHost;
    }
    try {
      const client = hub.createClient(hub.config);
      const sites = await client.listSites();
      if (sites.length === 0) {
        return LABELS.none;
      }
      const lines = [];
      for (const site of sites) {
        const users = await client.listUsers(site.key);
        lines.push(
          `${site.label || site.key}: ${site.key} — ${users.map((u) => `${u.nickname}: ${u.key}`).join(', ')}`,
        );
      }
      return localize((lang) => `${LABELS.accounts[lang]} — ${lines.join(' | ')}`);
    } catch (err) {
      return localize((lang) => LABELS.failed[lang](err.message));
    }
  },
};
