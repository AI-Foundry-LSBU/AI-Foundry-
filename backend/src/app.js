import express from 'express';
import { errorHandler } from './middleware/errorHandler.js';
import { configureSessions, requireCsrf } from './auth/sessions.js';
import { authRoutes } from './auth/routes.js';
import { opportunityRoutes } from './opportunities/routes.js';
import { projectRoutes } from './projects/routes.js';
import { benefitRoutes } from './benefits/routes.js';
import { notificationRoutes } from './notifications/routes.js';
import { solutionRoutes } from './solutions/routes.js';
import { catalogueRoutes } from './solutions/catalogueRoutes.js';

export function createApp(pool, options = {}) {
  const app = express();
  app.disable('x-powered-by');
  // Render terminates HTTPS. Trust that proxy so the secure session cookie is set.
  app.set('trust proxy', 1);

  const sessions = configureSessions(pool, options);
  app.locals.sessionStore = sessions.store;
  // No session or database lock. A ping can reach the process as soon as it is listening.
  app.get('/api/v1/health', (_req, res) => {
    pool.query('SELECT 1').catch((error) => {
      console.error('Health database check failed:', error.code ?? error.message);
    });
    res.json({ ok: true });
  });
  app.use('/api/v1', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  }, sessions.middleware, authRoutes(pool, sessions, options), sessions.requireUser, requireCsrf,
  opportunityRoutes(pool, options), projectRoutes(pool), benefitRoutes(pool, options), notificationRoutes(pool), catalogueRoutes(pool), solutionRoutes(pool, options));

  app.use((req, res) => {
    res.status(404).json({ code: 'NOT_FOUND', message: 'Route not found.' });
  });
  app.use(errorHandler);

  return app;
}
