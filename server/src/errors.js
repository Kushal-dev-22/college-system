export function describeServerError(error) {
  switch (error?.code) {
    case 'ECONNREFUSED':
    case 'ECONNRESET':
    case 'ETIMEDOUT':
    case 'ENOTFOUND':
      return {
        status: 503,
        message: 'Cannot connect to MySQL. Check that it is running and verify DB_HOST and DB_PORT in server/.env.'
      };
    case 'ER_ACCESS_DENIED_ERROR':
      return {
        status: 503,
        message: 'MySQL rejected the configured app account. Check DB_USER, DB_PASSWORD, and its database grants in server/.env.'
      };
    case 'ER_BAD_DB_ERROR':
      return {
        status: 503,
        message: 'The configured MySQL database does not exist. Create it, then run npm run db:migrate.'
      };
    case 'ER_NO_SUCH_TABLE':
      return {
        status: 503,
        message: 'College database tables are missing. Run npm run db:migrate.'
      };
    case 'PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED':
      return {
        status: 503,
        message: 'MySQL requested RSA key retrieval for authentication. For a loopback-only local database, set DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true in server/.env; for remote databases, use TLS or a trusted server public key instead.'
      };
    default:
      return { status: 500, message: 'The server could not complete the request.' };
  }
}
