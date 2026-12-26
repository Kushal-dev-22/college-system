import { isIP } from 'node:net';

function isLoopbackHost(host) {
  const normalized = host.toLowerCase().replace(/^\[|\]$/g, '');
  if (normalized === 'localhost' || normalized === '::1') return true;
  if (isIP(normalized) === 4) return normalized.split('.')[0] === '127';
  return false;
}

export function getMysqlConfig(env = process.env) {
  const required = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
  const missing = required.filter((key) => !env[key]);
  if (missing.length) throw new Error(`Missing database settings: ${missing.join(', ')}`);

  const retrievalSetting = (env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL || 'false').trim().toLowerCase();
  if (retrievalSetting !== 'true' && retrievalSetting !== 'false') {
    throw new Error('DB_ALLOW_PUBLIC_KEY_RETRIEVAL must be either true or false.');
  }

  const allowPublicKeyRetrieval = retrievalSetting === 'true';
  if (allowPublicKeyRetrieval && !isLoopbackHost(env.DB_HOST)) {
    throw new Error('DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true is allowed only when DB_HOST is localhost or a loopback IP.');
  }

  return {
    host: env.DB_HOST,
    port: Number(env.DB_PORT || 3306),
    database: env.DB_NAME,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    allowPublicKeyRetrieval
  };
}
