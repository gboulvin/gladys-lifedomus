// -----------------------------------------------------------------------------
// Entry point of the Lifedomus integration for Gladys.
//
// Creates the SDK client and connects: the handlers, registered BEFORE
// connect(), live in src/app.js, the logic in src/ (client, devices, hub,
// scenes, widgets).
//
// The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN and
// GLADYS_INTEGRATION_SELECTOR from the environment: `new GladysIntegration()`
// is enough. Only /data is writable in the container.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { registerHandlers } from './src/app.js';

const gladys = new GladysIntegration();
registerHandlers(gladys);

// --- Startup -----------------------------------------------------------------
logger.info('Starting the Lifedomus integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
