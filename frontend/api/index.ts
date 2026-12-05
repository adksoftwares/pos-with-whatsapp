import express from 'express';
import cors from 'cors';
import { prisma } from './_server/prisma';
import { errorHandler } from './_server/http';
import authRoutes from './_server/routes/auth';
import { categoriesRouter, productsRouter } from './_server/routes/catalog';
import ordersRoutes from './_server/routes/orders';
import {
  customersRouter,
  suppliersRouter,
  purchasesRouter,
  expensesRouter,
  shiftsRouter,
  returnsRouter,
  inventoryRouter,
  whatsappRouter,
} from './_server/routes/operations';
import {
  dashboardRouter,
  reportsRouter,
  settingsRouter,
  printersRouter,
  subscriptionRouter,
} from './_server/routes/analytics';

const app = express();
app.disable('etag');

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

const v1 = express.Router();

v1.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'ok', database: 'connected', timestamp: new Date().toISOString() });
  } catch (err: any) {
    res.status(500).json({ status: 'error', database: 'disconnected', message: err?.message });
  }
});

v1.use('/auth', authRoutes);
v1.use('/categories', categoriesRouter);
v1.use('/products', productsRouter);
v1.use('/orders', ordersRoutes);
v1.use('/customers', customersRouter);
v1.use('/suppliers', suppliersRouter);
v1.use('/purchases', purchasesRouter);
v1.use('/expenses', expensesRouter);
v1.use('/shifts', shiftsRouter);
v1.use('/returns', returnsRouter);
v1.use('/inventory', inventoryRouter);
v1.use('/whatsapp', whatsappRouter);
v1.use('/dashboard', dashboardRouter);
v1.use('/reports', reportsRouter);
v1.use('/settings', settingsRouter);
v1.use('/printers', printersRouter);
v1.use('/subscription', subscriptionRouter);

app.use('/api/v1', v1);
app.use('/api', v1);

app.use((req, res) => {
  res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: `Route ${req.originalUrl} not found` } });
});

app.use(errorHandler);

export default app;
