import { Pool } from 'pg';
import { env } from './env';

const cleanConnectionString = env.databaseUrl.replace(
  /([?&])sslmode=[^&]+(&|$)/i,
  (_match, prefix, suffix) => (prefix === '?' && suffix ? '?' : suffix ? '&' : '')
);

export const pool = new Pool({
  connectionString: cleanConnectionString,
  ssl:
    env.dbSsl || env.nodeEnv === 'production'
      ? { rejectUnauthorized: false }
      : undefined,
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err);
});

export async function testDbConnection(): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch (err) {
    console.error('Database connection check failed:', err);
    return false;
  }
}
