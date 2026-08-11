export type AppEnvironment = {
  NODE_ENV: string;
  PORT: number;
  DATABASE_URL: string;
  AUTH_PROVIDER: 'placeholder';
  IDEMPOTENCY_TTL_HOURS: number;
  PLATFORM_ADMIN_KEY: string;
  APP_TIMEZONE: string;
  CUSTOMER_FILE_STORAGE_PATH: string;
};

function stringValue(value: unknown, fallback: string, name: string): string {
  if (value === undefined) return fallback;
  if (typeof value !== 'string') throw new Error(`${name} must be a string`);
  return value;
}

export function validateEnvironment(
  values: Record<string, unknown>,
): AppEnvironment {
  const port = Number(values.PORT ?? 3000);
  const ttlHours = Number(values.IDEMPOTENCY_TTL_HOURS ?? 24);
  const databaseUrl = stringValue(values.DATABASE_URL, '', 'DATABASE_URL');
  const authProvider = stringValue(
    values.AUTH_PROVIDER,
    'placeholder',
    'AUTH_PROVIDER',
  );
  const nodeEnv = stringValue(values.NODE_ENV, 'development', 'NODE_ENV');
  const platformAdminKey = stringValue(
    values.PLATFORM_ADMIN_KEY,
    nodeEnv === 'production' ? '' : 'medivisitco-local-admin-2026',
    'PLATFORM_ADMIN_KEY',
  );
  const appTimezone = stringValue(
    values.APP_TIMEZONE,
    'Europe/Istanbul',
    'APP_TIMEZONE',
  );
  const customerFileStoragePath = stringValue(
    values.CUSTOMER_FILE_STORAGE_PATH,
    './uploads',
    'CUSTOMER_FILE_STORAGE_PATH',
  );

  if (!databaseUrl.startsWith('postgresql://')) {
    throw new Error('DATABASE_URL must be a PostgreSQL connection URL');
  }
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error('PORT must be a valid TCP port');
  }
  if (!Number.isFinite(ttlHours) || ttlHours <= 0) {
    throw new Error('IDEMPOTENCY_TTL_HOURS must be greater than zero');
  }
  if (authProvider !== 'placeholder') {
    throw new Error(`Unsupported AUTH_PROVIDER: ${authProvider}`);
  }
  if (platformAdminKey.length < 24) {
    throw new Error('PLATFORM_ADMIN_KEY must contain at least 24 characters');
  }
  try {
    new Intl.DateTimeFormat('en', { timeZone: appTimezone }).format();
  } catch {
    throw new Error('APP_TIMEZONE must be a valid IANA timezone');
  }

  return {
    NODE_ENV: nodeEnv,
    PORT: port,
    DATABASE_URL: databaseUrl,
    AUTH_PROVIDER: authProvider,
    IDEMPOTENCY_TTL_HOURS: ttlHours,
    PLATFORM_ADMIN_KEY: platformAdminKey,
    APP_TIMEZONE: appTimezone,
    CUSTOMER_FILE_STORAGE_PATH: customerFileStoragePath,
  };
}
