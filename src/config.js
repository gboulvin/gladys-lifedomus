// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of the manifest (the SDK fetches it and notifies the changes).
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values of the manifest.
export const DEFAULT_CONFIG = {
  // Seconds between two reads of the box.
  poll_frequency: 60,
};

export const MIN_POLL_FREQUENCY = 30;

/**
 * Merge the user config with the defaults and force the types (a form can
 * send numbers as strings).
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const frequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    host: String(raw.host ?? '').trim(),
    site_key: String(raw.site_key ?? '').trim(),
    user_key: String(raw.user_key ?? '').trim(),
    password: String(raw.password ?? ''),
    certificate_fingerprint: String(raw.certificate_fingerprint ?? '').trim(),
    poll_frequency: Number.isFinite(frequency)
      ? Math.max(MIN_POLL_FREQUENCY, frequency)
      : DEFAULT_CONFIG.poll_frequency,
  };
}

/** Is everything needed to open a session filled in? */
export function isConfigured(config) {
  return Boolean(config.host && config.site_key && config.user_key && config.password);
}
