import { execSync } from 'node:child_process';
import mariadb from 'mariadb';

/** Creates a throwaway test database on the LOCAL disposable MySQL and applies migrations to it. */
export default async function setup() {
  const conn = await mariadb.createConnection({ host: 'localhost', user: 'root', password: 'root' });
  await conn.query('DROP DATABASE IF EXISTS brickstore_test');
  await conn.query('CREATE DATABASE brickstore_test CHARACTER SET utf8mb4');
  await conn.end();
  execSync('npx prisma migrate deploy', { stdio: 'pipe', env: { ...process.env, DATABASE_URL: 'mysql://root:root@localhost:3306/brickstore_test' } });
}
