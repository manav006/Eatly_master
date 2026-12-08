import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import mongoSanitize from 'express-mongo-sanitize';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { API_PREFIX } from './config/constants.js';
import { swaggerDocument } from './config/swagger.js';
import { requestId } from './middleware/requestId.js';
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
import restaurantOrderRoutes from './modules/orders/restaurant.routes.js';
import devOrderRoutes from './modules/orders/dev.routes.js';
import riderRoutes from './modules/delivery/rider.routes.js';
import reviewRoutes from './modules/reviews/routes.js';
import reviewPortalRoutes from './modules/reviews/portal.routes.js';
import notificationRoutes from './modules/notifications/routes.js';
import favoriteRoutes from './modules/favorites/routes.js';
import invoiceRoutes from './modules/orders/invoice.routes.js';
import geocodeRoutes from './modules/geocoding/routes.js';
import publicConfigRoutes from './modules/config/routes.js';
import { notFound, errorHandler } from './middleware/error.js';

const app = express();

// Behind Render/Railway/Nginx the client IP is in X-Forwarded-For. Only trust
// one proxy hop in production so rate limits key on the real visitor.
if (env.trustProxy) app.set('trust proxy', env.trustProxy);
app.disable('x-powered-by');

app.use(requestId);
app.use(express.json({ limit: '200kb' }));
app.use(express.urlencoded({ extended: true, limit: '200kb' }));
app.use(mongoSanitize());

// Swagger UI is mounted before helmet: its inline assets would be blocked by the default CSP.
// In production it is off unless ENABLE_API_DOCS=true.
if (env.apiDocsEnabled) {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
  app.get('/api-docs.json', (req, res) => res.json(swaggerDocument));
}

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
app.use(`${API_PREFIX}/config`, publicConfigRoutes);
app.use(`${API_PREFIX}/auth`, authRoutes);
app.use(`${API_PREFIX}/users`, userRoutes);
app.use(`${API_PREFIX}/uploads`, uploadRoutes);
// Mount the orders router first: the restaurant portal router below applies a
// restaurant_owner check to everything under /restaurant-portal.
app.use(`${API_PREFIX}/restaurant-portal/orders`, restaurantOrderRoutes);
app.use(`${API_PREFIX}/restaurant-portal/reviews`, reviewPortalRoutes);
app.use(`${API_PREFIX}/restaurant-portal`, restaurantPortalRoutes);
app.use(`${API_PREFIX}/dev/orders`, devOrderRoutes);
app.use(`${API_PREFIX}/admin`, adminRoutes);
app.use(`${API_PREFIX}/cart`, cartRoutes);
app.use(`${API_PREFIX}/coupons`, couponRoutes);
app.use(`${API_PREFIX}/orders`, invoiceRoutes);
// Reviews own POST /orders/:orderId/review, so mount them before the orders router.
app.use(API_PREFIX, reviewRoutes);
app.use(`${API_PREFIX}/orders`, orderRoutes);
app.use(`${API_PREFIX}/rider`, riderRoutes);
app.use(`${API_PREFIX}/notifications`, notificationRoutes);
app.use(`${API_PREFIX}/favorites`, favoriteRoutes);
app.use(`${API_PREFIX}/geocode`, geocodeRoutes);
app.use(API_PREFIX, discoveryRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
