import { type SentWebhook, startTestApp, type TestApp } from './support/test-app';

type Json = Record<string, unknown>;
type Entry = { id: string; status: string; publishedAt: string | null } & Json;
type PublicEntry = { id: string; updatedAt: string; values: Json };

const COLLECTIONS = '/api/v1/collections';
const FIELDS = {
  name: { key: 'name', label: 'Name', type: 'text', isRequired: true },
  email: { key: 'email', label: 'Email', type: 'email', isUnique: true },
  photo: { key: 'photo', label: 'Photo', type: 'image' },
  lead: { key: 'isLead', label: 'Team lead', type: 'boolean' },
};

jest.setTimeout(120_000);

describe('Collections (e2e)', () => {
  let site: TestApp;

  beforeAll(async () => {
    site = await startTestApp();
  });
  beforeEach(() => site.reset());
  afterEach(() => jest.restoreAllMocks());
  afterAll(() => site?.close());

  async function makeCollection(body: Json = {}): Promise<string> {
    const response = await site
      .http()
      .post(COLLECTIONS)
      .send({ name: 'Team', key: 'team', order: 'newest', ...body })
      .expect(201);
    return (response.body as { id: string }).id;
  }

  async function addField(collection: string, body: Json): Promise<string> {
    const response = await site
      .http()
      .post(`${COLLECTIONS}/${collection}/fields`)
      .send(body)
      .expect(201);
    return (response.body as { id: string }).id;
  }

  // A team with a name, a unique email, a photo and a yes/no field.
  async function makeTeam(order: 'newest' | 'manual' = 'newest') {
    const id = await makeCollection({ order });
    const fields = {
      name: await addField(id, FIELDS.name),
      email: await addField(id, FIELDS.email),
      photo: await addField(id, FIELDS.photo),
      lead: await addField(id, FIELDS.lead),
    };
    return { id, fields };
  }

  type Collection = { key: string; order: string; fields: { id: string; key: string }[] };
  async function collections(): Promise<Collection[]> {
    const response = await site.http().get(COLLECTIONS).expect(200);
    return response.body as Collection[];
  }

  const entriesOf = (collection: string, rest = '') =>
    `${COLLECTIONS}/${collection}/entries${rest && `/${rest}`}`;

  const postEntry = (collection: string, values: Json, isPublished?: boolean) =>
    site.http().post(entriesOf(collection)).send({ values, isPublished });

  async function addEntry(
    collection: string,
    values: Json,
    isPublished = false,
  ): Promise<string> {
    const response = await postEntry(collection, values, isPublished).expect(201);
    // Two entries published in the same millisecond would have no newest one.
    await new Promise((resolve) => setTimeout(resolve, 3));
    return (response.body as Entry).id;
  }

  const patchEntry = (collection: string, id: string, body: Json) =>
    site.http().patch(entriesOf(collection, id)).send(body);

  const reorder = (collection: string, ids: string[]) =>
    site.http().put(entriesOf(collection, 'order')).send({ ids });

  async function listed(collection: string, query = ''): Promise<string[]> {
    const response = await site.http().get(`${entriesOf(collection)}${query}`).expect(200);
    return (response.body as { data: Entry[] }).data.map(({ id }) => id);
  }

  async function onSite(key = 'team'): Promise<PublicEntry[]> {
    const response = await site.readPublic(`collections/${key}`).expect(200);
    return (response.body as { data: PublicEntry[] }).data;
  }
  const idsOnSite = async () => (await onSite()).map(({ id }) => id);

  const typesSent = async () => (await site.sent()).map(({ type }) => type);

  async function uploadImage(body: Json = {}, as = 'organization-acme'): Promise<string> {
    const response = await site
      .http()
      .post('/api/v1/media/confirm')
      .send({
        storageKey: `orgs/${as}/media/${Math.random()}`,
        alt: 'Ana at her desk',
        ...body,
      })
      .expect(201);
    return (response.body as { id: string }).id;
  }

  const messageOf = (response: { body: unknown }) =>
    JSON.stringify((response.body as Json).message);

  describe('collections', () => {
    it('makes, lists, renames and deletes one', async () => {
      expect(await collections()).toEqual([]);

      const made = await site
        .http()
        .post(COLLECTIONS)
        .send({ name: ' Team ', key: 'our-team', order: 'manual' })
        .expect(201);
      const { id } = made.body as { id: string };
      expect(made.body).toEqual({
        id,
        key: 'our-team',
        name: 'Team',
        order: 'manual',
        fields: [],
        entryCount: 0,
      });

      const renamed = await site
        .http()
        .patch(`${COLLECTIONS}/${id}`)
        .send({ name: 'People' })
        .expect(200);
      expect(renamed.body).toMatchObject({ id, name: 'People', key: 'our-team' });

      await site.http().delete(`${COLLECTIONS}/${id}`).expect(204);
      expect(await collections()).toEqual([]);
    });

    it('keeps the key and the order it was made with', async () => {
      const id = await makeCollection();
      for (const change of [{ key: 'people' }, { order: 'manual' }]) {
        await site
          .http()
          .patch(`${COLLECTIONS}/${id}`)
          .send({ name: 'Team', ...change })
          .expect(400);
      }
      expect(await collections()).toMatchObject([{ key: 'team', order: 'newest' }]);
    });

    it.each(['Team', 'our team', 'team_a', '-team', 'team/a', '', 'a'.repeat(41)])(
      'refuses "%s" as a key',
      async (key) => {
        await site
          .http()
          .post(COLLECTIONS)
          .send({ name: 'Team', key, order: 'newest' })
          .expect(400);
      },
    );

    it('refuses a blank name and an order it does not know', async () => {
      const post = (body: Json) =>
        site.http().post(COLLECTIONS).send({ name: 'Team', key: 'team', order: 'newest', ...body });
      await post({ name: '  ' }).expect(400);
      await post({ order: 'oldest' }).expect(400);
      await post({ order: undefined }).expect(400);
    });

    it('refuses a key the organization already uses, and lets another one use it', async () => {
      await makeCollection();
      await site
        .http()
        .post(COLLECTIONS)
        .send({ name: 'Other', key: 'team', order: 'newest' })
        .expect(409);
      site.signInAs('owner', 'organization-other');
      await makeCollection();
    });

    it('deletes an empty one only, and counts archived entries', async () => {
      const { id } = await makeTeam();
      const entry = await addEntry(id, { name: 'Ana' });
      await site.http().post(entriesOf(id, `${entry}/archive`)).expect(201);

      const refused = await site.http().delete(`${COLLECTIONS}/${id}`).expect(409);
      expect(messageOf(refused)).toContain('still has entries');

      await site.http().delete(entriesOf(id, entry)).expect(204);
      await site.http().delete(`${COLLECTIONS}/${id}`).expect(204);
      expect(await site.db.fieldDefinition.count({ where: { collectionId: id } })).toBe(0);
    });

    it('goes with its organization, entries and all', async () => {
      const { id } = await makeTeam();
      await addEntry(id, { name: 'Ana' });
      await site.db.organization.delete({ where: { id: 'organization-acme' } });
      expect(await site.db.collection.count()).toBe(0);
      expect(await site.db.collectionEntryValue.count()).toBe(0);
    });
  });

  describe('fields', () => {
    it('makes, edits, reorders and deletes them', async () => {
      const { id, fields } = await makeTeam();
      const edited = await site
        .http()
        .patch(`${COLLECTIONS}/${id}/fields/${fields.photo}`)
        .send({ label: 'Portrait' })
        .expect(200);
      expect(edited.body).toEqual({
        id: fields.photo,
        key: 'photo',
        label: 'Portrait',
        type: 'image',
        options: [],
        isRequired: false,
        isUnique: false,
        position: 2,
      });

      await site
        .http()
        .put(`${COLLECTIONS}/${id}/fields/order`)
        .send({ ids: [fields.lead, fields.name, fields.email, fields.photo] })
        .expect(204);
      await site.http().delete(`${COLLECTIONS}/${id}/fields/${fields.email}`).expect(204);

      expect(await collections()).toMatchObject([
        { fields: [{ key: 'isLead' }, { key: 'name' }, { key: 'photo' }] },
      ]);
    });

    it('keeps the type and the key a field was made with', async () => {
      const { id, fields } = await makeTeam();
      for (const change of [{ type: 'long_text' }, { key: 'fullName' }]) {
        await site
          .http()
          .patch(`${COLLECTIONS}/${id}/fields/${fields.name}`)
          .send(change)
          .expect(400);
      }
    });

    it('refuses a taken key, a bad key, an unknown type and stray options', async () => {
      const { id } = await makeTeam();
      const post = (body: Json) =>
        site
          .http()
          .post(`${COLLECTIONS}/${id}/fields`)
          .send({ key: 'bio', label: 'Bio', type: 'text', ...body });
      await post({ key: 'name' }).expect(409);
      await post({ key: 'Bio' }).expect(400);
      await post({ type: 'datetime' }).expect(400);
      await post({ type: 'rich_text' }).expect(400);
      await post({ options: ['a'] }).expect(400);
      await post({ type: 'select' }).expect(400);
      await post({ type: 'select', options: ['a', 'b'] }).expect(201);
    });

    it('lets two collections and the leads use the same field key', async () => {
      await makeTeam();
      const other = await makeCollection({ key: 'partners' });
      await addField(other, FIELDS.email);
      await site
        .http()
        .post('/api/v1/leads/fields')
        .send({ key: 'email', label: 'Email', type: 'email' })
        .expect(201);
      const leads = await site.http().get('/api/v1/leads/fields').expect(200);
      expect(leads.body).toMatchObject([{ key: 'email', type: 'email' }]);
    });

    it('refuses a new required field once there are entries', async () => {
      const id = await makeCollection();
      await addField(id, FIELDS.name);
      const entry = await addEntry(id, { name: 'Ana' });
      await site.http().post(entriesOf(id, `${entry}/archive`)).expect(201);

      const refused = await site
        .http()
        .post(`${COLLECTIONS}/${id}/fields`)
        .send({ key: 'role', label: 'Role', type: 'text', isRequired: true })
        .expect(409);
      expect(messageOf(refused)).toContain('already has entries');

      // The way the message gives: optional first, then required once it is filled in.
      const role = await addField(id, { key: 'role', label: 'Role', type: 'text' });
      const makeRequired = () =>
        site.http().patch(`${COLLECTIONS}/${id}/fields/${role}`).send({ isRequired: true });
      const early = await makeRequired().expect(409);
      expect(messageOf(early)).toContain('1 entry has no value for Role');
      await patchEntry(id, entry, { values: { role: 'Engineer' } }).expect(200);
      await makeRequired().expect(200);
    });

    it('takes the values of a deleted field off every entry, and tells the site', async () => {
      const { id, fields } = await makeTeam();
      const ana = await addEntry(id, { name: 'Ana', email: 'ana@acme.com' }, true);
      await addEntry(id, { name: 'Ben' }, true);
      await addEntry(id, { name: 'Cy', email: 'cy@acme.com' });
      await site.sent();
      const [, before] = await onSite();

      await site.http().delete(`${COLLECTIONS}/${id}/fields/${fields.email}`).expect(204);

      expect(await site.db.collectionEntryValue.count({ where: { fieldId: fields.email } })).toBe(0);
      const sent = await site.sent();
      expect(sent).toMatchObject([{ type: 'entry.updated', entry: { id: ana } }]);
      const [, after] = await onSite();
      expect(after?.id).toBe(ana);
      expect(after?.values).toEqual({ name: 'Ana', photo: null, isLead: null });
      expect(after?.updatedAt).not.toBe(before?.updatedAt);
      expect((sent[0]?.entry as PublicEntry).values).toEqual(after?.values);
    });
  });

  describe('values', () => {
    it('takes one of every type and gives it back', async () => {
      const id = await makeCollection();
      const values: Json = {};
      for (const [type, value] of [
        ['text', 'Ana Cruz'],
        ['long_text', 'Two\nlines.'],
        ['number', 4.5],
        ['select', 'Design'],
        ['url', 'https://acme.com/ana'],
        ['email', 'Ana@Acme.com'],
        ['boolean', false],
        ['date', '2026-02-28'],
      ] as const) {
        const key = type.replace('_', '');
        await addField(id, {
          key,
          label: type,
          type,
          ...(type === 'select' && { options: ['Design', 'Sales'] }),
        });
        values[key] = value;
      }
      const response = await postEntry(id, values).expect(201);
      expect((response.body as Entry).values).toEqual(values);
    });

    it.each([
      ['email', 'not-an-address'],
      ['email', ''],
      ['email', 7],
      ['isLead', 'true'],
      ['isLead', 1],
      ['photo', 'media-nobody-uploaded'],
      ['photo', { url: 'https://acme.com/a.png' }],
      ['name', ''],
      ['nickname', 'An'],
    ])('refuses %s as %j', async (key, value) => {
      const { id } = await makeTeam();
      const refused = await postEntry(id, { name: 'Ana', [key]: value }).expect(400);
      expect(messageOf(refused)).toContain(`values.${key}`);
      expect(await site.db.collectionEntry.count()).toBe(0);
    });

    it('refuses an image of another organization', async () => {
      const { id } = await makeTeam();
      site.signInAs('owner', 'organization-other');
      const photo = await uploadImage({}, 'organization-other');
      site.signInAs('owner');
      const refused = await postEntry(id, { name: 'Ana', photo }).expect(400);
      expect(messageOf(refused)).toContain('values.photo');
    });

    it('needs every required field, and never lets one be cleared', async () => {
      const { id } = await makeTeam();
      for (const values of [{}, { name: null }, { email: 'ana@acme.com' }]) {
        const refused = await postEntry(id, values).expect(400);
        expect(messageOf(refused)).toContain('values.name is required');
      }
      const entry = await addEntry(id, { name: 'Ana' });
      await patchEntry(id, entry, { values: { name: null } }).expect(400);
      await patchEntry(id, entry, { values: { email: 'ana@acme.com' } }).expect(200);
      const cleared = await patchEntry(id, entry, { values: { email: null } }).expect(200);
      expect((cleared.body as Entry).values).toMatchObject({ name: 'Ana', email: null });
    });
  });

  describe('a unique field', () => {
    it('refuses a value another entry has, in any case for email', async () => {
      const { id } = await makeTeam();
      const ana = await addEntry(id, { name: 'Ana', email: 'ana@acme.com' });
      const ben = await addEntry(id, { name: 'Ben', email: 'ben@acme.com' });

      const refused = await postEntry(id, { name: 'Ana 2', email: 'ANA@Acme.com' }).expect(409);
      expect(messageOf(refused)).toContain('values.email is already used by another entry');
      await patchEntry(id, ben, { values: { email: 'Ana@acme.com' } }).expect(409);
      // Its own value is not someone else's.
      await patchEntry(id, ana, { values: { email: 'ANA@acme.com' } }).expect(200);
      // Any number of entries can leave it empty.
      await postEntry(id, { name: 'Cy' }).expect(201);
      await postEntry(id, { name: 'Di' }).expect(201);
    });

    it('counts archived entries, and frees the value when one is deleted', async () => {
      const { id } = await makeTeam();
      const ana = await addEntry(id, { name: 'Ana', email: 'ana@acme.com' });
      await site.http().post(entriesOf(id, `${ana}/archive`)).expect(201);
      await postEntry(id, { name: 'New Ana', email: 'ana@acme.com' }).expect(409);
      await site.http().delete(entriesOf(id, ana)).expect(204);
      await postEntry(id, { name: 'New Ana', email: 'ana@acme.com' }).expect(201);
    });

    it('compares text in its own case, and only inside its collection', async () => {
      const sku = { key: 'sku', label: 'SKU', type: 'text', isUnique: true };
      const first = await makeCollection();
      const second = await makeCollection({ key: 'more' });
      await addField(first, sku);
      await addField(second, sku);
      await addEntry(first, { sku: 'A1' });
      await postEntry(first, { sku: 'A1' }).expect(409);
      await postEntry(first, { sku: 'a1' }).expect(201);
      await postEntry(second, { sku: 'A1' }).expect(201);
    });

    it('lets one through when two arrive at once', async () => {
      const { id } = await makeTeam();
      const answers = await Promise.all(
        ['Ana', 'Ben', 'Cy'].map((name) => postEntry(id, { name, email: 'same@acme.com' })),
      );
      expect(answers.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
    });

    it('can be turned on only while nothing is shared, and turned off again', async () => {
      const { id, fields } = await makeTeam();
      const setUnique = (isUnique: boolean) =>
        site.http().patch(`${COLLECTIONS}/${id}/fields/${fields.email}`).send({ isUnique });

      await setUnique(false).expect(200);
      await addEntry(id, { name: 'Ana', email: 'ana@acme.com' });
      const copy = await addEntry(id, { name: 'Ana 2', email: 'ANA@acme.com' });
      const refused = await setUnique(true).expect(409);
      expect(messageOf(refused)).toContain('share the same Email');

      await patchEntry(id, copy, { values: { email: 'ana2@acme.com' } }).expect(200);
      await setUnique(true).expect(200);
      await postEntry(id, { name: 'Ana 3', email: 'Ana2@acme.com' }).expect(409);
    });
  });

  describe('entry states', () => {
    it('follows one through every state, on the site and in the webhook', async () => {
      const { id } = await makeTeam();
      const photo = await uploadImage({ width: 640, height: 480 });
      const values = { name: 'Ana', email: 'ana@acme.com', photo, isLead: true };
      const entry = await addEntry(id, values);
      const move = (name: string) => site.http().post(entriesOf(id, `${entry}/${name}`));
      expect(await onSite()).toEqual([]);
      expect(await site.sent()).toEqual([]);

      const published = await move('publish').expect(201);
      expect(published.body).toMatchObject({
        status: 'published',
        publishedAt: expect.any(String) as unknown,
      });
      const [live] = await onSite();
      const inPublicShape = {
        id: entry,
        publishedAt: (published.body as Entry).publishedAt,
        updatedAt: (published.body as Entry).updatedAt,
        values: {
          name: 'Ana',
          email: 'ana@acme.com',
          photo: {
            url: expect.stringContaining('https://media.example/orgs/') as unknown,
            alt: 'Ana at her desk',
            width: 640,
            height: 480,
          },
          isLead: true,
        },
      };
      expect(live).toEqual(inPublicShape);
      expect(await site.sent()).toEqual([
        {
          type: 'entry.published',
          organizationSlug: 'acme',
          collection: { key: 'team', name: 'Team' },
          entry: inPublicShape,
        },
      ]);

      await patchEntry(id, entry, { values: { name: 'Ana Cruz' } }).expect(200);
      expect(await onSite()).toMatchObject([{ values: { name: 'Ana Cruz' } }]);
      expect(await site.sent()).toMatchObject([
        { type: 'entry.updated', entry: { id: entry, values: { name: 'Ana Cruz' } } },
      ]);

      await move('unpublish').expect(201);
      expect(await onSite()).toEqual([]);
      expect(await site.sent()).toMatchObject([
        { type: 'entry.unpublished', entry: { id: entry, publishedAt: null } },
      ]);

      // Edited as a draft, then published with the edit that follows.
      await patchEntry(id, entry, { values: { name: 'Ana' } }).expect(200);
      expect(await site.sent()).toEqual([]);
      await patchEntry(id, entry, { values: { isLead: false }, isPublished: true }).expect(200);
      expect(await site.sent()).toMatchObject([
        { type: 'entry.published', entry: { values: { name: 'Ana', isLead: false } } },
      ]);

      await move('archive').expect(201);
      expect(await onSite()).toEqual([]);
      expect(await listed(id)).toEqual([]);
      expect(await listed(id, '?status=archived')).toEqual([entry]);
      expect(await typesSent()).toEqual(['entry.unpublished']);

      await patchEntry(id, entry, { values: { name: 'Ana C.' } }).expect(200);
      const refused = await move('publish').expect(409);
      expect(messageOf(refused)).toContain('Restore it before you publish it');

      const restored = await move('restore').expect(201);
      expect(restored.body).toMatchObject({ status: 'draft', publishedAt: null });
      expect(await listed(id)).toEqual([entry]);
      expect(await site.sent()).toEqual([]);

      await move('publish').expect(201);
      await site.sent();
      await site.http().delete(entriesOf(id, entry)).expect(204);
      expect(await onSite()).toEqual([]);
      expect(await site.sent()).toMatchObject([
        {
          type: 'entry.unpublished',
          collection: { key: 'team', name: 'Team' },
          entry: { id: entry, publishedAt: null, values: { name: 'Ana C.' } },
        },
      ]);
      await site.http().delete(entriesOf(id, entry)).expect(404);
    });

    it('publishes on create when asked to', async () => {
      const { id } = await makeTeam();
      const entry = await addEntry(id, { name: 'Ana' }, true);
      expect(await idsOnSite()).toEqual([entry]);
      expect(await typesSent()).toEqual(['entry.published']);
    });

    it('writes nothing and tells no site when nothing changes', async () => {
      const { id } = await makeTeam();
      const entry = await addEntry(id, { name: 'Ana', isLead: false }, true);
      await site.sent();
      const [before] = await onSite();

      await site.http().post(entriesOf(id, `${entry}/publish`)).expect(201);
      await site.http().post(entriesOf(id, `${entry}/restore`)).expect(201);
      await patchEntry(id, entry, {
        values: { name: 'Ana', isLead: false, email: null },
        isPublished: true,
      }).expect(200);

      expect(await site.sent()).toEqual([]);
      expect(await onSite()).toEqual([before]);
    });

    it('deletes a draft without telling the site', async () => {
      const { id } = await makeTeam();
      const entry = await addEntry(id, { name: 'Ana' });
      await site.http().delete(entriesOf(id, entry)).expect(204);
      expect(await site.sent()).toEqual([]);
    });
  });

  describe('order', () => {
    it('puts the newest published first', async () => {
      const { id } = await makeTeam('newest');
      const ana = await addEntry(id, { name: 'Ana' });
      const ben = await addEntry(id, { name: 'Ben' }, true);
      // Written first and published last, so it leads.
      await site.http().post(entriesOf(id, `${ana}/publish`)).expect(201);
      expect(await idsOnSite()).toEqual([ana, ben]);
      const draft = await addEntry(id, { name: 'Draft' });
      expect(await listed(id)).toEqual([draft, ana, ben]);

      const refused = await reorder(id, [ben, ana]).expect(409);
      expect(messageOf(refused)).toContain('newest entries first');
    });

    it('keeps the order it is dragged into, with new entries last', async () => {
      const { id } = await makeTeam('manual');
      const ana = await addEntry(id, { name: 'Ana' }, true);
      const ben = await addEntry(id, { name: 'Ben' }, true);
      const cy = await addEntry(id, { name: 'Cy' }, true);
      expect(await idsOnSite()).toEqual([ana, ben, cy]);
      await site.sent();

      await reorder(id, [cy, ana, ben]).expect(204);
      expect(await listed(id)).toEqual([cy, ana, ben]);
      const live = await onSite();
      expect(live.map((entry) => entry.id)).toEqual([cy, ana, ben]);
      // One was dragged, so the site hears about one.
      expect(await site.sent()).toMatchObject([
        { type: 'entry.updated', collection: { key: 'team' }, entry: { id: cy } },
      ]);

      const di = await addEntry(id, { name: 'Di' }, true);
      expect(await idsOnSite()).toEqual([cy, ana, ben, di]);
    });

    it('reorders what a filtered list shows, and leaves the rest in place', async () => {
      const { id } = await makeTeam('manual');
      const ana = await addEntry(id, { name: 'Ana' }, true);
      const draft = await addEntry(id, { name: 'Draft' });
      const ben = await addEntry(id, { name: 'Ben' }, true);
      await site.sent();

      await reorder(id, [ben, ana]).expect(204);
      expect(await listed(id)).toEqual([ben, draft, ana]);
      expect(await typesSent()).toEqual(['entry.updated']);

      // The site does not show the draft, so nothing moved there.
      await reorder(id, [draft, ben, ana]).expect(204);
      expect(await idsOnSite()).toEqual([ben, ana]);
      expect(await site.sent()).toEqual([]);
    });

    it('refuses an entry that is not there, and the same one twice', async () => {
      const { id } = await makeTeam('manual');
      const ana = await addEntry(id, { name: 'Ana' });
      const ben = await addEntry(id, { name: 'Ben' });
      await reorder(id, [ben, 'gone', ana]).expect(409);
      await reorder(id, [ben, ben]).expect(400);
      await reorder(id, []).expect(400);
      expect(await listed(id)).toEqual([ana, ben]);
    });
  });

  describe('the list', () => {
    it('filters by state and searches the first text field', async () => {
      const { id, fields } = await makeTeam('manual');
      const nickname = await addField(id, { key: 'nickname', label: 'Nickname', type: 'text' });
      const ana = await addEntry(id, { name: 'Ana 100%', nickname: 'Ben' });
      const ben = await addEntry(id, { name: 'Ben "B" Cruz' }, true);

      expect(await listed(id)).toEqual([ana, ben]);
      expect(await listed(id, '?status=draft')).toEqual([ana]);
      expect(await listed(id, '?status=published')).toEqual([ben]);
      expect(await listed(id, '?search=BEN')).toEqual([ben]);
      expect(await listed(id, `?search=${encodeURIComponent('"b"')}`)).toEqual([ben]);
      expect(await listed(id, `?search=${encodeURIComponent('100%')}`)).toEqual([ana]);
      expect(await listed(id, '?search=zed')).toEqual([]);
      expect(await listed(id, '?limit=1&page=2')).toEqual([ben]);
      await site.http().get(`${entriesOf(id)}?status=live`).expect(400);
      // A list to drag into order has to fit on one page.
      expect(await listed(id, '?limit=500')).toEqual([ana, ben]);
      await site.http().get(`${entriesOf(id)}?limit=501`).expect(400);

      // The title follows the order of the fields.
      await site
        .http()
        .put(`${COLLECTIONS}/${id}/fields/order`)
        .send({ ids: [nickname, fields.name, fields.email, fields.photo, fields.lead] })
        .expect(204);
      expect(await listed(id, '?search=ben')).toEqual([ana]);
    });
  });

  describe('the public route', () => {
    it('gives published entries only, a page at a time, with null for an empty field', async () => {
      const { id } = await makeTeam('manual');
      await addEntry(id, { name: 'Draft' });
      const ana = await addEntry(id, { name: 'Ana' }, true);
      const ben = await addEntry(id, { name: 'Ben', isLead: false }, true);
      const gone = await addEntry(id, { name: 'Gone' }, true);
      await site.http().post(entriesOf(id, `${gone}/archive`)).expect(201);

      const page = await site.readPublic('collections/team?limit=1&page=2').expect(200);
      expect(page.body).toEqual({
        data: [
          {
            id: ben,
            publishedAt: expect.any(String) as unknown,
            updatedAt: expect.any(String) as unknown,
            values: { name: 'Ben', email: null, photo: null, isLead: false },
          },
        ],
        meta: { total: 2, page: 2, limit: 1, lastPage: 2 },
      });
      expect(await idsOnSite()).toEqual([ana, ben]);
      await site.readPublic('collections/team?limit=51').expect(400);
      await site.readPublic('collections/team?status=draft').expect(400);
    });

    it('gives an image no size when the upload did not say', async () => {
      const { id } = await makeTeam();
      await addEntry(id, { name: 'Ana', photo: await uploadImage() }, true);
      expect(await onSite()).toMatchObject([
        { values: { photo: { alt: 'Ana at her desk', width: null, height: null } } },
      ]);
    });

    it('sends the CORS and cache headers the public posts send', async () => {
      await makeCollection();
      await site
        .readPublic('collections/team')
        .expect(200)
        .expect('Access-Control-Allow-Origin', '*')
        .expect('Cache-Control', 'public, max-age=60')
        .expect('Cross-Origin-Resource-Policy', 'cross-origin');
      await site
        .http()
        .options('/api/v1/public/acme/collections/team')
        .expect(204)
        .expect('Access-Control-Allow-Headers', 'x-integration-key, Content-Type');
    });

    it('answers 404 for a key it does not know, another organization’s included', async () => {
      await makeCollection();
      await site
        .readPublic('collections/nope')
        .expect(404)
        .expect('Cache-Control', 'no-store');
      await site.readPublic('collections/team', 'other').expect(404);
    });

    it('takes the integration key of that organization and nothing else', async () => {
      await makeCollection();
      const path = '/api/v1/public/acme/collections/team';
      await site.http().get(path).expect(401);
      await site.http().get(path).set('x-integration-key', 'pbi_other').expect(401);
      await site.http().get(path).set('x-api-key', 'cms_valid').expect(401);
    });
  });

  describe('who may', () => {
    // Each call on its own things, so one never undoes what the next one needs.
    async function everyCall() {
      const { id, fields } = await makeTeam('manual');
      const empty = await makeCollection({ key: 'empty' });
      const entry = await addEntry(id, { name: 'Ana' });
      const collection = `${COLLECTIONS}/${id}`;
      const at = (rest: string) => entriesOf(id, rest);
      return {
        read: [() => site.http().get(COLLECTIONS)],
        define: [
          () => site.http().post(COLLECTIONS).send({ name: 'New', key: 'new', order: 'newest' }),
          () => site.http().patch(collection).send({ name: 'People' }),
          () => site.http().post(`${collection}/fields`).send({ key: 'bio', label: 'Bio', type: 'text' }),
          () => site.http().put(`${collection}/fields/order`).send({ ids: [fields.name] }),
          () => site.http().patch(`${collection}/fields/${fields.name}`).send({ label: 'Who' }),
          () => site.http().delete(`${collection}/fields/${fields.lead}`),
          () => site.http().delete(`${COLLECTIONS}/${empty}`),
        ],
        fill: [
          () => site.http().get(entriesOf(id)),
          () => postEntry(id, { name: 'Ben' }),
          () => reorder(id, [entry]),
          () => patchEntry(id, entry, { values: { name: 'Ana C.' } }),
          () => site.http().post(at(`${entry}/publish`)),
          () => site.http().post(at(`${entry}/unpublish`)),
          () => site.http().post(at(`${entry}/archive`)),
          () => site.http().post(at(`${entry}/restore`)),
          () => site.http().delete(at(entry)),
        ],
      };
    }

    it.each(['owner', 'admin'])('lets an %s do all of it', async (role) => {
      const { read, define, fill } = await everyCall();
      site.signInAs(role);
      for (const call of [...read, ...fill, ...define]) {
        expect((await call()).status).toBeLessThan(300);
      }
    });

    it('lets a member manage entries, and refuses them the collections and fields', async () => {
      const { read, define, fill } = await everyCall();
      site.signInAs('member');
      for (const call of define) await call().expect(403);
      for (const call of [...read, ...fill]) {
        expect((await call()).status).toBeLessThan(300);
      }
    });

    it('refuses a caller with no session, whatever key it sends', async () => {
      const { read, define, fill } = await everyCall();
      site.signOut();
      for (const call of [...read, ...define, ...fill]) {
        await call().expect(401);
        await call().set('x-api-key', 'cms_valid').expect(401);
        await call().set('x-integration-key', 'pbi_acme').expect(401);
      }
    });

    it('hides the collections of another organization', async () => {
      const { define, fill } = await everyCall();
      site.signInAs('owner', 'organization-other');
      expect(await collections()).toEqual([]);
      // The first one makes a collection of their own.
      for (const call of [...define.slice(1), ...fill]) await call().expect(404);
    });

    it('finds no entry or field through another collection', async () => {
      const { id, fields } = await makeTeam('manual');
      const other = await makeCollection({ key: 'other' });
      const entry = await addEntry(id, { name: 'Ana' });
      await patchEntry(other, entry, { isPublished: true }).expect(404);
      await site.http().delete(entriesOf(other, entry)).expect(404);
      await site.http().delete(`${COLLECTIONS}/${other}/fields/${fields.name}`).expect(404);
    });
  });

  it('sends nothing to a site with no webhook', async () => {
    await site.db.blogAccess.delete({ where: { organizationId: 'organization-acme' } });
    const { id } = await makeTeam();
    await addEntry(id, { name: 'Ana' }, true);
    const sent: SentWebhook[] = await site.sent();
    expect(sent).toEqual([]);
  });
});
