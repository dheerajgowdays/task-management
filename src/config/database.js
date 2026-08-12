const { Pool } = require('pg');

// pg reads PGHOST / PGPORT / PGUSER / PGPASSWORD / PGDATABASE from
// process.env automatically, so no explicit config object is required
// as long as those variables are set (see .env.example).
const pool = new Pool();

pool.on('error', (err) => {
  // Catches errors on idle clients so a bad connection doesn't crash the process.
  console.error('Unexpected error on idle PostgreSQL client', err);
});

module.exports = pool;
