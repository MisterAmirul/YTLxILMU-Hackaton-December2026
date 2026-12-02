import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL || '',
  dbSsl:
    process.env.DB_SSL === 'true' ||
    (process.env.DATABASE_URL || '').includes('rds.amazonaws.com') ||
    (process.env.DATABASE_URL || '').includes('sslmode=require'),
  awsRegion: process.env.AWS_REGION || 'ap-southeast-5',
  s3BucketName: process.env.S3_BUCKET_NAME || '',
  cognitoUserPoolId: process.env.COGNITO_USER_POOL_ID || '',
  cognitoClientId: process.env.COGNITO_CLIENT_ID || '',
  hisWebhookApiKey: process.env.HIS_WEBHOOK_API_KEY || '',
  telegramBotUsername: process.env.TELEGRAM_BOT_USERNAME || '',
  hermesUrl: process.env.HERMES_URL || 'http://hermes:8000',
};
