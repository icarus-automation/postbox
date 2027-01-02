import { createHmac } from 'node:crypto';

import { INestApplication, VersioningType } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Testimonial } from '@prisma/client';
import { AuthService } from '@thallesp/nestjs-better-auth';
import request from 'supertest';
import { App } from 'supertest/types';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/core/database/prisma.service';
import { auth } from '../src/modules/auth/auth';
import { publicApiCors } from '../src/modules/blog/public/public-api-cors';

const INTEGRATION_KEY = 'pbi_e2e-key';
const HOOK = { url: 'https://hooks.example/cms', secret: 'sekret' };
const WORDS = { quote: 'It feels like a home that was thought through.', name: 'Samantha Hayes' };

type Where = {
  id?: string;
  organizationId?: string;
  status?: string | { not: string };
  OR?: Record<string, { contains: string }>[];
};

// Prisma leaves out a column whose value is undefined.
const written = (data: Partial<Testimonial>): Partial<Testimonial> =>
  Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined));

// The testimonials table, held in memory, so a test can follow one through its states.
class TestimonialTable {
  rows: Testimonial[] = [];
  private clock = Date.parse('2026-12-01T08:00:00.000Z');

  private tick(): Date {
    this.clock += 60_000;
    return new Date(this.clock);
  }

  private matching(where: Where): Testimonial[] {
    return this.rows.filter(
      (row) =>
        (where.id === undefined || row.id === where.id) &&
        (where.organizationId === undefined || row.organizationId === where.organizationId) &&
        (where.status === undefined ||
          (typeof where.status === 'string'
            ? row.status === where.status
            : row.status !== where.status.not)) &&
        (where.OR === undefined ||
          where.OR.some((part) =>
            Object.entries(part).some(([field, { contains }]) =>
              String(row[field as keyof Testimonial])
                .toLowerCase()
                .includes(contains.toLowerCase()),
            ),
          )),
    );
  }

  private withOrganization = (row: Testimonial) => ({ ...row, organization: { slug: 'acme' } });

  create = ({ data }: { data: Partial<Testimonial> }) => {
    const now = this.tick();
    const row = {
      id: `testimonial-${this.rows.length + 1}`,
      affiliation: null,
      sourceUrl: null,
      createdAt: now,
      updatedAt: now,
      ...written(data),
    } as Testimonial;
    this.rows.push(row);
    return Promise.resolve(this.withOrganization(row));
  };

  update = ({ where, data }: { where: Where; data: Partial<Testimonial> }) => {
    const [row] = this.matching(where);
    const next = { ...row, ...written(data), updatedAt: this.tick() };
    this.rows = this.rows.map((other) => (other.id === next.id ? next : other));
    return Promise.resolve(this.withOrganization(next));
  };

  delete = ({ where }: { where: Where }) => {
    const gone = this.matching(where);
    this.rows = this.rows.filter((row) => !gone.includes(row));
    return Promise.resolve(gone[0]);
  };

  findFirst = ({ where }: { where: Where }) => {
    const [row] = this.matching(where);
    return Promise.resolve(row ? this.withOrganization(row) : null);
  };

  count = ({ where }: { where: Where }) => Promise.resolve(this.matching(where).length);

  aggregate = () =>
    Promise.resolve({ _max: { position: this.rows.at(-1)?.position ?? null } });

  findMany = ({
    where,
    orderBy,
    skip,
    take,
  }: {
    where: Where;
    orderBy: Record<string, 'asc' | 'desc'>[];
    skip: number;
    take: number;
  }) => {
    const [field, direction] = Object.entries(orderBy[0] ?? {})[0] ?? ['id', 'asc'];
    const at = (row: Testimonial) => Number(row[field as keyof Testimonial]);
    const sorted = this.matching(where).sort((a, b) =>
      direction === 'desc' ? at(b) - at(a) : at(a) - at(b),
    );
    return Promise.resolve(sorted.slice(skip, skip + take));
  };
}

describe('Testimonials (e2e)', () => {
  const table = new TestimonialTable();
  const verifyApiKey = jest.fn();
  const blogAccessFindUnique = jest.fn();
  const site = jest.fn<Promise<Response>, Parameters<typeof fetch>>();

  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({
        testimonial: table,
        // Newest first. testimonial-order.e2e-spec.ts has the order set by hand.
        organization: {
          findUniqueOrThrow: () => Promise.resolve({ testimonialOrder: 'newest' }),
        },
        blogAccess: { findUnique: blogAccessFindUnique },
        integrationKey: {
          findFirst: ({ where }: { where: { key: string; organization?: { slug: string } } }) =>
            Promise.resolve(
              where.key === INTEGRATION_KEY && where.organization?.slug === 'acme'
                ? { organizationId: 'organization-a' }
                : null,
            ),
        },
      })
      .overrideProvider(AuthService)
      .useValue({ api: { verifyApiKey } })
      .compile();

    app = moduleFixture.createNestApplication({ bodyParser: false });
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.use(publicApiCors);
    await app.init();
  });

  // The session guard asks Better Auth itself who is calling, and in what role.
  function signInAs(role: string, organizationId = 'organization-a'): void {
    jest.spyOn(auth.api, 'getSession').mockResolvedValue({
      user: { id: 'user-a' },
      session: { id: 'session-a', activeOrganizationId: organizationId },
    } as never);
    jest.spyOn(auth.api, 'getActiveMemberRole').mockResolvedValue({ role } as never);
  }

  beforeEach(() => {
    table.rows = [];
    verifyApiKey.mockReset();
    verifyApiKey.mockResolvedValue({
      valid: true,
      error: null,
      key: { id: 'key-a', referenceId: 'organization-a' },
    });
    blogAccessFindUnique.mockReset();
    blogAccessFindUnique.mockResolvedValue({ webhookUrl: HOOK.url, webhookSecret: HOOK.secret });
    site.mockReset();
    site.mockImplementation(() => Promise.resolve(new Response(null, { status: 200 })));
    jest.spyOn(globalThis, 'fetch').mockImplementation(site);
    signInAs('owner');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const at = (id: string, move = '') => `/api/v1/testimonials/${id}${move && `/${move}`}`;

  async function create(body: Record<string, unknown> = {}): Promise<string> {
    const response = await http()
      .post('/api/v1/testimonials')
      .send({ ...WORDS, ...body })
      .expect(201);
    return (response.body as { id: string }).id;
  }

  const readPublic = (query = '') =>
    http()
      .get(`/api/v1/public/acme/testimonials${query}`)
      .set('x-integration-key', INTEGRATION_KEY);

  async function onSite(): Promise<string[]> {
    const response = await readPublic().expect(200);
    return (response.body as { data: { id: string }[] }).data.map(({ id }) => id);
  }

  async function listed(query = ''): Promise<string[]> {
    const response = await http().get(`/api/v1/testimonials${query}`).expect(200);
    return (response.body as { data: { id: string }[] }).data.map(({ id }) => id);
  }

  // The webhook goes out after the response. Reads what was sent since the last call.
  async function sent(): Promise<Record<string, unknown>[]> {
    await new Promise((resolve) => setTimeout(resolve, 20));
    const bodies = site.mock.calls.map(
      ([, init]) => JSON.parse(init?.body as string) as Record<string, unknown>,
    );
    site.mockClear();
    return bodies;
  }

  it('follows one from a draft through every state, on the site and in the webhook', async () => {
    const id = await create({ affiliation: 'One-bedroom resident' });
    expect(await onSite()).toEqual([]);
    expect(await sent()).toEqual([]);

    await http().post(at(id, 'publish')).expect(201);
    expect(await onSite()).toEqual([id]);
    expect(await sent()).toEqual([
      {
        type: 'testimonial.published',
        organizationSlug: 'acme',
        testimonial: {
          id,
          status: 'published',
          ...WORDS,
          affiliation: 'One-bedroom resident',
          sourceUrl: null,
          publishedAt: expect.any(String) as unknown,
        },
      },
    ]);

    await http()
      .put(at(id))
      .send({ ...WORDS, quote: 'New words.', sourceUrl: 'https://trustpilot.com/reviews/1' })
      .expect(200);
    const changed = await readPublic().expect(200);
    expect(changed.body).toMatchObject({
      data: [{ id, quote: 'New words.', sourceUrl: 'https://trustpilot.com/reviews/1' }],
    });
    expect(await sent()).toMatchObject([
      { type: 'testimonial.updated', testimonial: { id, quote: 'New words.' } },
    ]);

    await http().post(at(id, 'unpublish')).expect(201);
    expect(await onSite()).toEqual([]);
    expect(await sent()).toMatchObject([
      { type: 'testimonial.unpublished', testimonial: { id, status: 'draft', publishedAt: null } },
    ]);

    await http().put(at(id)).send({ ...WORDS, isPublished: true }).expect(200);
    expect(await onSite()).toEqual([id]);
    expect(await sent()).toMatchObject([{ type: 'testimonial.published' }]);

    await http().post(at(id, 'archive')).expect(201);
    expect(await onSite()).toEqual([]);
    expect(await listed()).toEqual([]);
    expect(await listed('?status=archived')).toEqual([id]);
    expect(await sent()).toMatchObject([
      { type: 'testimonial.unpublished', testimonial: { status: 'archived', publishedAt: null } },
    ]);

    await http().post(at(id, 'publish')).expect(409);
    const restored = await http().post(at(id, 'restore')).expect(201);
    expect(restored.body).toMatchObject({ status: 'draft', publishedAt: null });
    expect(await listed()).toEqual([id]);
    expect(await onSite()).toEqual([]);
    expect(await sent()).toEqual([]);

    await http().post(at(id, 'publish')).expect(201);
    await sent();
    const deleted = await http().delete(at(id)).expect(204);
    expect(deleted.text).toBe('');
    expect(await onSite()).toEqual([]);
    expect(await sent()).toMatchObject([
      { type: 'testimonial.unpublished', testimonial: { id, status: 'draft', publishedAt: null } },
    ]);
    await http().delete(at(id)).expect(404);
  });

  it('signs the webhook the way a post is signed', async () => {
    await create({ isPublished: true });
    await new Promise((resolve) => setTimeout(resolve, 20));

    const [url, init] = site.mock.calls[0] ?? [];
    const signature = createHmac('sha256', HOOK.secret).update(init?.body as string).digest('hex');
    expect(url).toBe(HOOK.url);
    expect(init?.headers).toMatchObject({ 'X-Blog-Signature': `sha256=${signature}` });
  });

  it('calls no webhook when the organization has none', async () => {
    blogAccessFindUnique.mockResolvedValue(null);
    await create({ isPublished: true });
    expect(await sent()).toEqual([]);
  });

  describe('the public route', () => {
    it('gives published ones only, newest published first, a page at a time', async () => {
      const first = await create();
      const second = await create({ name: 'Second', isPublished: true });
      await create({ name: 'Draft' });
      await new Promise((resolve) => setTimeout(resolve, 5));
      // Written first and published last, so it leads.
      await http().post(at(first, 'publish')).expect(201);

      expect(await onSite()).toEqual([first, second]);

      const secondPage = await readPublic('?limit=1&page=2').expect(200);
      expect(secondPage.body).toEqual({
        data: [
          {
            id: second,
            quote: WORDS.quote,
            name: 'Second',
            affiliation: null,
            sourceUrl: null,
            publishedAt: expect.any(String) as unknown,
          },
        ],
        meta: { total: 2, page: 2, limit: 1, lastPage: 2 },
      });
      await readPublic('?limit=51').expect(400);
      await readPublic('?status=draft').expect(400);
    });

    it('sends the CORS and cache headers the public posts send', async () => {
      await readPublic()
        .expect(200)
        .expect('Access-Control-Allow-Origin', '*')
        .expect('Cache-Control', 'public, max-age=60')
        .expect('Cross-Origin-Resource-Policy', 'cross-origin');
      await http()
        .options('/api/v1/public/acme/testimonials')
        .expect(204)
        .expect('Access-Control-Allow-Headers', 'x-integration-key, Content-Type');
    });

    it('takes the integration key of that organization and nothing else', async () => {
      const path = '/api/v1/public/acme/testimonials';
      await http().get(path).expect(401);
      await http().get(path).set('x-integration-key', 'pbi_other').expect(401);
      await http().get(path).set('x-api-key', 'cms_valid').expect(401);
      await http()
        .get('/api/v1/public/other/testimonials')
        .set('x-integration-key', INTEGRATION_KEY)
        .expect(401);
    });
  });

  describe('the list', () => {
    it('filters by state and searches quotes and names', async () => {
      const draft = await create({ quote: 'The light is lovely.', name: 'Ana Cruz' });
      const live = await create({ quote: 'Quiet at night.', name: 'Luz Light', isPublished: true });

      expect(await listed()).toEqual([live, draft]);
      expect(await listed('?status=draft')).toEqual([draft]);
      expect(await listed('?status=published')).toEqual([live]);
      expect(await listed('?search=LIGHT')).toEqual([live, draft]);
      expect(await listed('?search=ana')).toEqual([draft]);
      await http().get('/api/v1/testimonials?status=live').expect(400);
    });
  });

  describe('who may', () => {
    const everyRoute = (id: string) => [
      () => http().get('/api/v1/testimonials'),
      () => http().post('/api/v1/testimonials').send(WORDS),
      () => http().put(at(id)).send(WORDS),
      () => http().post(at(id, 'publish')),
      () => http().post(at(id, 'unpublish')),
      () => http().post(at(id, 'archive')),
      () => http().post(at(id, 'restore')),
      () => http().delete(at(id)),
    ];

    it.each(['owner', 'admin', 'member'])('lets an %s do all of it', async (role) => {
      const id = await create();
      signInAs(role);
      for (const call of everyRoute(id)) {
        expect((await call()).status).toBeLessThan(300);
      }
    });

    it('refuses a role that cannot publish posts', async () => {
      const id = await create();
      signInAs('viewer');
      for (const call of everyRoute(id)) await call().expect(403);
      expect(table.rows).toHaveLength(1);
    });

    it('refuses a caller with no session, whatever key it sends', async () => {
      const id = await create();
      jest.spyOn(auth.api, 'getSession').mockResolvedValue(null);
      for (const call of everyRoute(id)) {
        await call().expect(401);
        await call().set('x-api-key', 'cms_valid').expect(401);
        await call().set('x-integration-key', INTEGRATION_KEY).expect(401);
      }
      expect(table.rows).toMatchObject([{ id, status: 'draft' }]);
    });

    it('hides the testimonials of another organization', async () => {
      const id = await create();
      signInAs('owner', 'organization-b');
      expect(await listed()).toEqual([]);
      await http().put(at(id)).send(WORDS).expect(404);
      await http().post(at(id, 'publish')).expect(404);
      await http().delete(at(id)).expect(404);
      expect(table.rows).toMatchObject([{ id, status: 'draft' }]);
    });
  });

  it('refuses a body it cannot show on a site', async () => {
    const post = (body: Record<string, unknown>) =>
      http()
        .post('/api/v1/testimonials')
        .send({ ...WORDS, ...body })
        .expect(400);

    await post({ quote: ' ' });
    await post({ quote: 'x'.repeat(501) });
    await post({ name: '' });
    await post({ sourceUrl: 'javascript:alert(1)' });
    await post({ rating: 5 });
    expect(table.rows).toEqual([]);
  });
});
