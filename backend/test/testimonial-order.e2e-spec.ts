import { startTestApp, type TestApp } from './support/test-app';

const TESTIMONIALS = '/api/v1/testimonials';

jest.setTimeout(120_000);

describe('The order of testimonials (e2e)', () => {
  let site: TestApp;

  beforeAll(async () => {
    site = await startTestApp();
  });
  beforeEach(() => site.reset());
  afterEach(() => jest.restoreAllMocks());
  afterAll(() => site?.close());

  async function create(name: string, isPublished = true): Promise<string> {
    const response = await site
      .http()
      .post(TESTIMONIALS)
      .send({ quote: 'It feels like home.', name, isPublished })
      .expect(201);
    // Two published in the same millisecond would have no newest one.
    await new Promise((resolve) => setTimeout(resolve, 3));
    return (response.body as { id: string }).id;
  }

  const setOrder = (order: string) =>
    site.http().put(`${TESTIMONIALS}/settings`).send({ order });
  const reorder = (ids: string[]) => site.http().put(`${TESTIMONIALS}/order`).send({ ids });

  const ids = (response: { body: unknown }) =>
    (response.body as { data: { id: string }[] }).data.map(({ id }) => id);
  const listed = async () => ids(await site.http().get(TESTIMONIALS).expect(200));
  const onSite = async () => ids(await site.readPublic('testimonials').expect(200));

  it('is newest first until someone changes it', async () => {
    const settings = await site.http().get(`${TESTIMONIALS}/settings`).expect(200);
    expect(settings.body).toEqual({ order: 'newest' });

    const ana = await create('Ana');
    const ben = await create('Ben');
    expect(await listed()).toEqual([ben, ana]);
    expect(await onSite()).toEqual([ben, ana]);
    await reorder([ana, ben]).expect(409);
    await setOrder('oldest').expect(400);
  });

  it('fits a whole manual list on one page, and no more than that', async () => {
    const ana = await create('Ana');
    expect(ids(await site.http().get(`${TESTIMONIALS}?limit=500`).expect(200))).toEqual([ana]);
    await site.http().get(`${TESTIMONIALS}?limit=501`).expect(400);
    await site.readPublic('testimonials?limit=51').expect(400);
  });

  it('starts manual order from what the site shows, then follows the dragging', async () => {
    const ana = await create('Ana');
    const ben = await create('Ben');
    const draft = await create('Draft', false);
    const cy = await create('Cy');
    await site.sent();

    const switched = await setOrder('manual').expect(200);
    expect(switched.body).toEqual({ order: 'manual' });
    expect(await onSite()).toEqual([cy, ben, ana]);
    expect(await listed()).toEqual([cy, ben, ana, draft]);
    expect(await site.sent()).toEqual([]);

    await reorder([ana, cy, ben, draft]).expect(204);
    expect(await onSite()).toEqual([ana, cy, ben]);
    expect(await listed()).toEqual([ana, cy, ben, draft]);
    expect(await site.sent()).toMatchObject([
      { type: 'testimonial.updated', organizationSlug: 'acme', testimonial: { id: ana } },
    ]);

    // Moving a draft changes nothing on the site, and a new one goes last.
    await reorder([draft, ana, cy, ben]).expect(204);
    expect(await site.sent()).toEqual([]);
    const di = await create('Di');
    expect(await onSite()).toEqual([ana, cy, ben, di]);
  });

  it('goes back to newest first, and tells the site what moved', async () => {
    const ana = await create('Ana');
    const ben = await create('Ben');
    const cy = await create('Cy');
    await setOrder('manual').expect(200);
    await reorder([ana, cy, ben]).expect(204);
    await site.sent();

    await setOrder('newest').expect(200);
    expect(await onSite()).toEqual([cy, ben, ana]);
    expect(await site.sent()).toMatchObject([
      { type: 'testimonial.updated', testimonial: { id: ana } },
    ]);

    // Setting what is set already changes nothing.
    await setOrder('newest').expect(200);
    expect(await site.sent()).toEqual([]);
  });

  it('is each organization’s own, for the roles that write testimonials', async () => {
    const ana = await create('Ana');
    await setOrder('manual').expect(200);

    site.signInAs('member');
    await reorder([ana]).expect(204);
    await setOrder('manual').expect(200);

    site.signInAs('owner', 'organization-other');
    const other = await site.http().get(`${TESTIMONIALS}/settings`).expect(200);
    expect(other.body).toEqual({ order: 'newest' });
    await setOrder('manual').expect(200);
    await reorder([ana]).expect(409);

    site.signInAs('viewer');
    await setOrder('newest').expect(403);
    await reorder([ana]).expect(403);
    site.signOut();
    await setOrder('newest').expect(401);
    await site
      .http()
      .put(`${TESTIMONIALS}/order`)
      .set('x-integration-key', 'pbi_acme')
      .send({ ids: [ana] })
      .expect(401);
  });
});
