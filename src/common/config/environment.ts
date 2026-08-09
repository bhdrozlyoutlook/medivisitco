export type AppEnvironment = {
  NODE_ENV: string;
  PORT: number;
  DATABASE_URL: string;
  AUTH_PROVIDER: 'placeholder';
  IDEMPOTENCY_TTL_HOURS: number;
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

  return {
    NODE_ENV: stringValue(values.NODE_ENV, 'development', 'NODE_ENV'),
    PORT: port,
    DATABASE_URL: databaseUrl,
    AUTH_PROVIDER: authProvider,
    IDEMPOTENCY_TTL_HOURS: ttlHours,
  };
}
