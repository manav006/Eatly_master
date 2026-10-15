import { databaseState } from '../../config/db.js';

export function getHealth(req, res) {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      service: 'eatly-api',
      version: 'v1',
      database: databaseState(),
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
    error: null,
    meta: null,
  });
}
