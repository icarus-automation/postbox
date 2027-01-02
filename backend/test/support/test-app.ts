import { INestApplication, VersioningType } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import type { App } from 'supertest/types';

import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/core/database/prisma.service';
import { auth } from '../../src/modules/auth/auth';
import { OBJECT_STORAGE } from '../../src/modules/blog/media/object-storage';
import { publicApiCors } from '../../src/modules/blog/public/public-api-cors';
import { createTestDatabase } from './test-database';

const HOOK = { webhookUrl: 'https://hooks.example/cms', webhookSecret: 'sekret' };

export type SentWebhook = { type: string } & Record<string, unknown>;

export type TestApp = {
  db: PrismaClient;
  http: () => ReturnType<typeof request>;
  readPublic: (path: string, orgSlug?: string) => request.Test;
  signInAs: (role: string, organizationId?: string) => void;
  signOut: () => void;
  sent: () => Promise<SentWebhook[]>;
  reset: () => Promise<void>;
  close: () => Promise<void>;
};

// The whole app on a real database. What is stood in for is what lies outside it: who
// is signed in, the file storage, and the site that receives webhooks. Nothing counts
// toward the rate limit, because one file sends more than a person does in a minute.
export async function startTestApp(): Promise<TestApp> {
  const { client: db, drop } = await createTestDatabase();
  const site = jest.fn<Promise<Response>, Parameters<typeof fetch>>();

  const moduleFixture = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(db)
    .overrideProvider(OBJECT_STORAGE)
    .useValue({
      presignPut: () =>
        Promise.resolve({ uploadUrl: 'https://storage.example/put', headers: {} }),
      head: () => Promise.resolve({ contentType: 'image/png', byteSize: 1200 }),
      publicUrl: (key: string) => `https://media.example/${key}`,
    })
    .overrideProvider(ThrottlerStorage)
    .useValue({
      increment: () =>
        Promise.resolve({
          totalHits: 0,
          timeToExpire: 0,
          isBlocked: false,
          timeToBlockExpire: 0,
        }),
    })
    .compile();

  const app: INestApplication<App> = moduleFixture.createNestApplication({
    bodyParser: false,
  });
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.use(publicApiCors);
  await app.init();

  const http = () => request(app.getHttpServer());

  // The session guard asks Better Auth itself who is calling, and in what role.
  function signInAs(role: string, organizationId = 'organization-acme'): void {
    jest.spyOn(auth.api, 'getSession').mockResolvedValue({
      user: { id: 'user-a' },
      session: { id: 'session-a', activeOrganizationId: organizationId },
    } as never);
    jest.spyOn(auth.api, 'getActiveMemberRole').mockResolvedValue({ role } as never);
  }

  return {
    db,
    http,
    signInAs,
    signOut: () => {
      jest.spyOn(auth.api, 'getSession').mockResolvedValue(null);
    },
    readPublic: (path, orgSlug = 'acme') =>
      http()
        .get(`/api/v1/public/${orgSlug}/${path}`)
        .set('x-integration-key', `pbi_${orgSlug}`),
    // Webhooks go out after the response. Gives what was sent since the last call.
    sent: async () => {
      await new Promise((resolve) => setTimeout(resolve, 60));
      const bodies = site.mock.calls.map(
        ([, init]) => JSON.parse(init?.body as string) as SentWebhook,
      );
      site.mockClear();
      return bodies;
    },
    // Two organizations with nothing in them, and an owner of the first signed in.
    reset: async () => {
      await db.organization.deleteMany();
      for (const slug of ['acme', 'other']) {
        await db.organization.create({
          data: {
            id: `organization-${slug}`,
            name: slug,
            slug,
            createdAt: new Date(),
            integrationKey: { create: { key: `pbi_${slug}` } },
            blogAccess: { create: HOOK },
          },
        });
      }
      site.mockReset();
      site.mockImplementation(() => Promise.resolve(new Response(null, { status: 200 })));
      jest.spyOn(globalThis, 'fetch').mockImplementation(site);
      signInAs('owner');
    },
    close: async () => {
      await app.close();
      await drop();
    },
  };
}
