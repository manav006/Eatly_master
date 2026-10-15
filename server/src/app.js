import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { env } from './config/env.js';
import { API_PREFIX } from './config/constants.js';
import healthRoutes from './modules/health/health.routes.js';
import { notFound, errorHandler } from './middleware/error.js';

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) => {
  res.json({
    success: true,
    data: { name: 'Eatly API', docs: `${API_PREFIX}/health` },
    error: null,
    meta: null,
  });
});

app.use(`${API_PREFIX}/health`, healthRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
