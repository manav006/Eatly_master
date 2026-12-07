import mongoose from 'mongoose';
import { databaseState } from '../../config/db.js';
import { APP_VERSION } from '../../config/constants.js';

export function getHealth(req, res) {
  const databaseOk = mongoose.connection.readyState === 1;
  res.status(databaseOk ? 200 : 503).json({
    success: databaseOk,
    data: {
      status: databaseOk ? 'ok' : 'degraded',
      service: 'eatly-api',
      version: APP_VERSION,
      database: databaseState(),
      databaseOk,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      requestId: req.id || null,
    },
    error: databaseOk
      ? null
      : { code: 'DATABASE_UNAVAILABLE', message: 'The database is not connected.' },
    meta: null,
  });
}
