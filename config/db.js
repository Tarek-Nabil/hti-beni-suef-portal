require('dotenv').config();

const useTrustedConnection = (process.env.DB_TRUSTED_CONNECTION || 'true').toLowerCase() === 'true';

const sql = useTrustedConnection ? require('mssql/msnodesqlv8') : require('mssql');

function buildConfig() {
  const server = process.env.DB_SERVER || 'localhost\\SQLEXPRESS';
  const database = process.env.DB_DATABASE || 'Institute_DB';

  if (useTrustedConnection) {
    const driver = process.env.DB_ODBC_DRIVER || 'ODBC Driver 18 for SQL Server';
    return {
      connectionString: `Driver={${driver}};Server=${server};Database=${database};Trusted_Connection=Yes;Encrypt=Yes;TrustServerCertificate=Yes;`,
      pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30000
      }
    };
  }

  const trustCert = (process.env.DB_TRUST_SERVER_CERT || (server.includes('.database.windows.net') ? 'false' : 'true')).toLowerCase() === 'true';

  return {
    server,
    database,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 1433,
    connectionTimeout: 30000,
    requestTimeout: 30000,
    options: {
      encrypt: true,
      trustServerCertificate: trustCert
    },
    pool: {
      max: 10,
      min: 0,
      idleTimeoutMillis: 30000
    }
  };
}

let poolPromise = null;

async function getPool() {
  if (!poolPromise) {
    const config = buildConfig();
    poolPromise = new sql.ConnectionPool(config)
      .connect()
      .then((pool) => {
        console.log(`Connected to SQL Server (${process.env.DB_DATABASE || 'Institute_DB'})`);
        return pool;
      })
      .catch((err) => {
        poolPromise = null;
        throw err;
      });
  }
  return poolPromise;
}

module.exports = {
  sql,
  getPool
};
