import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { testDbConnection } from './config/db';
import hisRoutes from './routes/his.routes';
import patientsRoutes from './routes/patients.routes';
import appointmentsRoutes from './routes/appointments.routes';
import dashboardRoutes from './routes/dashboard.routes';
import medicinesRoutes from './routes/medicines.routes';

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.frontendOrigin,
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));

// Health check for AWS load balancers / Docker / Nginx
app.get('/health', async (_req: Request, res: Response) => {
  const dbOk = await testDbConnection();
  res.status(dbOk ? 200 : 503).json({
    status: dbOk ? 'ok' : 'degraded',
    service: 'backend',
    database: dbOk ? 'connected' : 'disconnected',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/status', (_req: Request, res: Response) => {
  res.json({
    message: 'E-Ubat Backend API is running',
    hermesConfigured: Boolean(env.hermesUrl),
    cognitoConfigured: Boolean(env.cognitoUserPoolId && env.cognitoClientId),
    s3Configured: Boolean(env.s3BucketName),
  });
});

// Mount API routes
app.use('/api/his', hisRoutes);
app.use('/api/patients', patientsRoutes);
app.use('/api/appointments', appointmentsRoutes);
app.use('/api', dashboardRoutes);
app.use('/api/medicines', medicinesRoutes);

app.listen(env.port, () => {
  console.log(`Backend server listening on port ${env.port} (${env.nodeEnv})`);
});
