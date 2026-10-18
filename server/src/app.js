import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import mongoSanitize from 'express-mongo-sanitize';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { API_PREFIX } from './config/constants.js';
import { swaggerDocument } from './config/swagger.js';
import healthRoutes from './modules/health/health.routes.js';
import authRoutes from './modules/auth/routes.js';
import userRoutes from './modules/users/routes.js';
import uploadRoutes from './modules/uploads/routes.js';
import restaurantPortalRoutes from './modules/restaurants/routes.js';
import discoveryRoutes from './modules/restaurants/discovery.routes.js';
import adminRoutes from './modules/admin/routes.js';
import cartRoutes from './modules/cart/routes.js';
import couponRoutes from './modules/coupons/routes.js';
import orderRoutes from './modules/orders/routes.js';
import paymentRoutes from './modules/payments/routes.js';
import { notFound, errorHandler } from './middleware/error.js';

const app = express();

app.use(
  express.json({
    limit: '1mb',
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true }));
app.use(mongoSanitize());

// Swagger UI is mounted before helmet: its inline assets would be blocked by the default CSP.
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
app.get('/api-docs.json', (req, res) => res.json(swaggerDocument));

app.use(helmet());
app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  })
);

app.get('/', (req, res) => {
  res.json({
    success: true,
    data: { name: 'Eatly API', health: `${API_PREFIX}/health`, docs: '/api-docs' },
    error: null,
    meta: null,
  });
});

app.use(`${API_PREFIX}/health`, healthRoutes);
app.use(`${API_PREFIX}/auth`, authRoutes);
app.use(`${API_PREFIX}/users`, userRoutes);
app.use(`${API_PREFIX}/uploads`, uploadRoutes);
app.use(`${API_PREFIX}/restaurant-portal`, restaurantPortalRoutes);
app.use(`${API_PREFIX}/admin`, adminRoutes);
app.use(`${API_PREFIX}/cart`, cartRoutes);
app.use(`${API_PREFIX}/coupons`, couponRoutes);
app.use(`${API_PREFIX}/orders`, orderRoutes);
app.use(`${API_PREFIX}/payments`, paymentRoutes);
app.use(API_PREFIX, discoveryRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
