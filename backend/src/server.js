import { requestBenefitReview } from './benefits/review.js';
import { createApp } from './app.js';
import { createPool } from './db/pool.js';

let pool;

try {
  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer from 1 to 65535.');
  }

  pool = createPool();
  const app = createApp(pool, { reviewBenefit: requestBenefitReview });
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`AI Foundry API listening at http://127.0.0.1:${port}/api/v1`);
  });
  // Wake the database after the port is open, so a cold start is not stuck behind it.
  pool.query('SELECT 1').catch((error) => {
    console.error('Database warm-up failed:', error.code ?? error.message);
  });
  server.on('close', () => app.locals.sessionStore.close());

  server.on('error', async (error) => {
    console.error('HTTP server failed:', error.code ?? error.name);
    process.exitCode = 1;
    await pool.end();
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => server.close(() => pool.end()));
  }
} catch (error) {
  console.error('Backend startup failed:', error.code ?? error.message);
  process.exitCode = 1;
  await pool?.end();
}
