import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

import { env } from '../../src/core/config/env.config';

export type TestDatabase = { client: PrismaClient; drop: () => Promise<void> };

const connect = (url: string) =>
  new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

// A database of its own on the server DATABASE_URL names, built from the committed
// migrations the way a deployment builds one. The database in the URL is never touched.
export async function createTestDatabase(): Promise<TestDatabase> {
  const name = `postbox_e2e_${randomBytes(6).toString('hex')}`;
  const url = new URL(env.DATABASE_URL);
  url.pathname = `/${name}`;

  const root = join(__dirname, '..', '..');
  execFileSync(
    process.execPath,
    [join(root, 'node_modules/prisma/build/index.js'), 'migrate', 'deploy'],
    { cwd: root, env: { ...process.env, DATABASE_URL: url.href }, stdio: 'pipe' },
  );

  const client = connect(url.href);
  await client.$connect();
  return {
    client,
    drop: async () => {
      await client.$disconnect();
      const server = connect(env.DATABASE_URL);
      await server.$executeRawUnsafe(`DROP DATABASE "${name}" WITH (FORCE)`);
      await server.$disconnect();
    },
  };
}
