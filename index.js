// -----------------------------------------------------------------------------
// Entry point of the Panasonic Blu-ray integration for Gladys Assistant.
//
// Creates the SDK client, registers the handlers (src/app.js) and connects.
// The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN and
// GLADYS_INTEGRATION_SELECTOR, injected by the Gladys supervisor.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { registerHandlers } from './src/app.js';

const gladys = new GladysIntegration();
const app = registerHandlers(gladys);

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal}, shutting down`);
  app.stop();
});

logger.info('Starting the Panasonic Blu-ray integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
