import { ConflictException, NotFoundException } from '@nestjs/common';
import { mock, mockDeep, mockReset } from 'jest-mock-extended';

import type { PrismaService } from '../../core/database/prisma.service';
import { BlogWebhook } from '../blog/webhooks/blog-webhook.service';
import { TestimonialsService } from './testimonials.service';

const updatedAt = new Date('2026-12-01T08:00:00.000Z');
const publishedAt = new Date('2026-12-02T08:00:00.000Z');

function stored(overrides: Record<string, unknown> = {}) {
  return {
    id: 'testimonial-1',
    organizationId: 'organization-a',
    organization: { slug: 'acme' },
    quote: 'Every corner has a reason to be there.',
    name: 'Samantha Hayes',
    affiliation: 'Resident',
    sourceUrl: null,
    status: 'draft',
    publishedAt: null,
    position: 0,
    createdAt: updatedAt,
    updatedAt,
    ...overrides,
  };
}

const live = (overrides: Record<string, unknown> = {}) =>
  stored({ status: 'published', publishedAt, ...overrides });
const archived = () => stored({ status: 'archived' });

const WORDS = {
  quote: 'Every corner has a reason to be there.',
  name: 'Samantha Hayes',
  affiliation: 'Resident',
  sourceUrl: null,
};

describe('TestimonialsService', () => {
  const prisma = mockDeep<PrismaService>();
  const webhooks = mock<BlogWebhook>();
  const service = new TestimonialsService(prisma, webhooks);
  const { create, update, findFirst, findMany, count, aggregate } = prisma.testimonial;

  const listedBy = (testimonialOrder: 'newest' | 'manual') =>
    prisma.organization.findUniqueOrThrow.mockResolvedValue({ testimonialOrder } as never);

  beforeEach(() => {
    mockReset(prisma);
    mockReset(webhooks);
    listedBy('newest');
    aggregate.mockResolvedValue({ _max: { position: 6 } } as never);
    create.mockImplementation(((args: { data: Record<string, unknown> }) =>
      Promise.resolve(stored(args.data))) as never);
  });

  // The database hands back the row with the written columns on top. Prisma leaves a
  // column alone when its value is undefined.
  function holds(row: Record<string, unknown>) {
    findFirst.mockResolvedValue(row as never);
    update.mockImplementation(((args: { data: Record<string, unknown> }) => {
      const written = Object.entries(args.data).filter(([, value]) => value !== undefined);
      return Promise.resolve({ ...row, ...Object.fromEntries(written) });
    }) as never);
  }

  const sent = () => webhooks.emit.mock.calls.map(([organizationId, event]) => [
    organizationId,
    event.type,
  ]);

  describe('creating', () => {
    it('starts as a draft and tells no site', async () => {
      const testimonial = await service.createTestimonial('organization-a', WORDS);

      expect(testimonial).toEqual({
        id: 'testimonial-1',
        status: 'draft',
        ...WORDS,
        publishedAt: null,
        updatedAt: updatedAt.toISOString(),
      });
      expect(create.mock.calls[0]?.[0].data).toEqual({
        organizationId: 'organization-a',
        ...WORDS,
        status: 'draft',
        publishedAt: null,
        position: 7,
      });
      expect(webhooks.emit).not.toHaveBeenCalled();
    });

    it('goes live at once when it is published on create', async () => {
      const testimonial = await service.createTestimonial('organization-a', {
        ...WORDS,
        isPublished: true,
      });

      expect(testimonial.status).toBe('published');
      expect(create.mock.calls[0]?.[0].data).toMatchObject({
        status: 'published',
        publishedAt: expect.any(Date) as unknown,
      });
      expect(create.mock.calls[0]?.[0].data).not.toHaveProperty('isPublished');
      expect(webhooks.emit).toHaveBeenCalledWith('organization-a', {
        type: 'testimonial.published',
        organizationSlug: 'acme',
        testimonial: {
          id: 'testimonial-1',
          status: 'published',
          ...WORDS,
          publishedAt: testimonial.publishedAt,
        },
      });
    });
  });

  describe('editing', () => {
    it.each([
      ['a draft', stored()],
      ['an archived one', archived()],
    ])('saves %s where it is and tells no site', async (_, row) => {
      holds(row);

      const testimonial = await service.saveTestimonial('organization-a', 'testimonial-1', {
        ...WORDS,
        quote: 'New words.',
      });

      expect(testimonial).toMatchObject({ quote: 'New words.', status: row.status });
      expect(update.mock.calls[0]?.[0].data).not.toHaveProperty('status');
      expect(webhooks.emit).not.toHaveBeenCalled();
    });

    it.each([
      ['quote', 'New words.'],
      ['name', 'Sam Hayes'],
      ['affiliation', null],
      ['sourceUrl', 'https://www.trustpilot.com/reviews/1'],
    ])('tells the site when the %s of a live one changes', async (field, value) => {
      holds(live());

      const testimonial = await service.saveTestimonial('organization-a', 'testimonial-1', {
        ...WORDS,
        [field]: value,
      });

      expect(testimonial).toMatchObject({
        [field]: value,
        status: 'published',
        publishedAt: publishedAt.toISOString(),
      });
      expect(sent()).toEqual([['organization-a', 'testimonial.updated']]);
    });

    it('stays quiet when a live one is saved with the same words', async () => {
      holds(live());

      await service.saveTestimonial('organization-a', 'testimonial-1', {
        ...WORDS,
        isPublished: true,
      });

      expect(update.mock.calls[0]?.[0].data).not.toHaveProperty('publishedAt');
      expect(webhooks.emit).not.toHaveBeenCalled();
    });

    it('publishes and unpublishes with the edit, as one event', async () => {
      holds(stored());
      await service.saveTestimonial('organization-a', 'testimonial-1', {
        ...WORDS,
        quote: 'New words.',
        isPublished: true,
      });
      expect(update).toHaveBeenCalledTimes(1);
      expect(webhooks.emit.mock.calls[0]?.[1]).toMatchObject({
        type: 'testimonial.published',
        testimonial: { quote: 'New words.', status: 'published' },
      });

      webhooks.emit.mockClear();
      holds(live());
      await service.saveTestimonial('organization-a', 'testimonial-1', {
        ...WORDS,
        quote: 'New words.',
        isPublished: false,
      });
      expect(webhooks.emit).toHaveBeenCalledTimes(1);
      expect(webhooks.emit.mock.calls[0]?.[1]).toMatchObject({
        type: 'testimonial.unpublished',
        testimonial: { status: 'draft', publishedAt: null },
      });
    });

    it('never publishes out of the archive, and leaves it there when told not to', async () => {
      holds(archived());

      await expect(
        service.saveTestimonial('organization-a', 'testimonial-1', {
          ...WORDS,
          isPublished: true,
        }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(update).not.toHaveBeenCalled();

      await expect(
        service.saveTestimonial('organization-a', 'testimonial-1', {
          ...WORDS,
          isPublished: false,
        }),
      ).resolves.toMatchObject({ status: 'archived' });
    });
  });

  describe('moving between states', () => {
    it('publishes a draft and tells the site', async () => {
      holds(stored());

      const testimonial = await service.publishTestimonial('organization-a', 'testimonial-1');

      expect(testimonial).toMatchObject({
        status: 'published',
        publishedAt: expect.any(String) as unknown,
      });
      expect(sent()).toEqual([['organization-a', 'testimonial.published']]);
    });

    it.each([
      ['unpublishing', 'unpublishTestimonial', 'draft'],
      ['archiving', 'archiveTestimonial', 'archived'],
    ] as const)('takes a live one off the site by %s', async (_, move, status) => {
      holds(live());

      const testimonial = await service[move]('organization-a', 'testimonial-1');

      expect(testimonial).toMatchObject({ status, publishedAt: null });
      expect(webhooks.emit).toHaveBeenCalledTimes(1);
      expect(webhooks.emit).toHaveBeenCalledWith('organization-a', {
        type: 'testimonial.unpublished',
        organizationSlug: 'acme',
        testimonial: { id: 'testimonial-1', status, ...WORDS, publishedAt: null },
      });
    });

    it('archives a draft and restores it as a draft, and tells no site', async () => {
      holds(stored());
      await expect(
        service.archiveTestimonial('organization-a', 'testimonial-1'),
      ).resolves.toMatchObject({ status: 'archived' });

      holds(archived());
      await expect(
        service.restoreTestimonial('organization-a', 'testimonial-1'),
      ).resolves.toMatchObject({ status: 'draft', publishedAt: null });
      expect(webhooks.emit).not.toHaveBeenCalled();
    });

    it.each([
      ['publishTestimonial', live()],
      ['unpublishTestimonial', stored()],
      ['unpublishTestimonial', archived()],
      ['archiveTestimonial', archived()],
      ['restoreTestimonial', stored()],
      ['restoreTestimonial', live()],
    ] as const)('%s changes nothing when there is nothing to move', async (move, row) => {
      holds(row);

      await expect(service[move]('organization-a', 'testimonial-1')).resolves.toMatchObject({
        status: row.status,
      });
      expect(update).not.toHaveBeenCalled();
      expect(webhooks.emit).not.toHaveBeenCalled();
    });

    it('refuses to publish an archived one', async () => {
      holds(archived());

      await expect(
        service.publishTestimonial('organization-a', 'testimonial-1'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(update).not.toHaveBeenCalled();
    });
  });

  describe('deleting', () => {
    const remove = prisma.testimonial.delete;

    it('deletes a draft and tells no site', async () => {
      holds(stored());

      await service.deleteTestimonial('organization-a', 'testimonial-1');

      expect(remove).toHaveBeenCalledWith({ where: { id: 'testimonial-1' } });
      expect(webhooks.emit).not.toHaveBeenCalled();
    });

    it('tells the site about a live one exactly as an unpublish does', async () => {
      holds(live());
      await service.unpublishTestimonial('organization-a', 'testimonial-1');
      const unpublished = webhooks.emit.mock.calls[0];
      webhooks.emit.mockClear();

      await service.deleteTestimonial('organization-a', 'testimonial-1');

      expect(webhooks.emit.mock.calls).toEqual([unpublished]);
    });

    it('tells no site when the delete itself fails', async () => {
      holds(live());
      remove.mockRejectedValue(new Error('down'));

      await expect(
        service.deleteTestimonial('organization-a', 'testimonial-1'),
      ).rejects.toThrow('down');
      expect(webhooks.emit).not.toHaveBeenCalled();
    });
  });

  it('finds nothing outside the organization, whatever is asked of it', async () => {
    findFirst.mockResolvedValue(null);
    const id = 'testimonial-1';

    for (const attempt of [
      service.saveTestimonial('organization-b', id, WORDS),
      service.publishTestimonial('organization-b', id),
      service.unpublishTestimonial('organization-b', id),
      service.archiveTestimonial('organization-b', id),
      service.restoreTestimonial('organization-b', id),
      service.deleteTestimonial('organization-b', id),
    ]) {
      await expect(attempt).rejects.toBeInstanceOf(NotFoundException);
    }
    for (const [args] of findFirst.mock.calls) {
      expect(args).toMatchObject({ where: { id, organizationId: 'organization-b' } });
    }
    expect(update).not.toHaveBeenCalled();
    expect(prisma.testimonial.delete).not.toHaveBeenCalled();
  });

  describe('lists', () => {
    it('leaves the archive out of the main list', async () => {
      count.mockResolvedValue(21);
      findMany.mockResolvedValue([stored()] as never);

      const page = await service.getAllTestimonials('organization-a', { page: 2, limit: 20 });

      const where = { organizationId: 'organization-a', status: { not: 'archived' } };
      expect(count).toHaveBeenCalledWith({ where });
      expect(findMany).toHaveBeenCalledWith({
        where,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip: 20,
        take: 20,
      });
      expect(page.meta).toEqual({ total: 21, page: 2, limit: 20, lastPage: 2 });
    });

    it('searches quotes and names in one state', async () => {
      count.mockResolvedValue(0);
      findMany.mockResolvedValue([]);

      await service.getAllTestimonials('organization-a', {
        page: 1,
        limit: 20,
        status: 'archived',
        search: 'hayes',
      });

      const contains = { contains: 'hayes', mode: 'insensitive' };
      expect(count).toHaveBeenCalledWith({
        where: {
          organizationId: 'organization-a',
          status: 'archived',
          OR: [{ quote: contains }, { name: contains }],
        },
      });
    });

    it('gives a website the published ones only, newest first, without the app fields', async () => {
      count.mockResolvedValue(1);
      findMany.mockResolvedValue([live()] as never);

      const page = await service.getPublishedTestimonials('organization-a', {
        page: 1,
        limit: 10,
      });

      expect(findMany).toHaveBeenCalledWith({
        where: { organizationId: 'organization-a', status: 'published' },
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        skip: 0,
        take: 10,
      });
      expect(page.data).toEqual([
        { id: 'testimonial-1', ...WORDS, publishedAt: publishedAt.toISOString() },
      ]);
    });

    it('follows the order set by hand in both lists, once that is on', async () => {
      listedBy('manual');
      count.mockResolvedValue(0);
      findMany.mockResolvedValue([]);

      await service.getAllTestimonials('organization-a', { page: 1, limit: 10 });
      await service.getPublishedTestimonials('organization-a', { page: 1, limit: 10 });

      expect(findMany).toHaveBeenCalledTimes(2);
      for (const [args] of findMany.mock.calls) {
        expect(args).toMatchObject({ orderBy: [{ position: 'asc' }, { id: 'asc' }] });
      }
    });
  });
});
