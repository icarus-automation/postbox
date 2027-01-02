import type { Collection, EntryStatus, FieldDefinition } from '@prisma/client';

import type { SizedMedia } from '../../blog/media/media.service';
import type { FieldValue } from '../../fields/types/fields.types';

export type CollectionField = Pick<
  FieldDefinition,
  | 'id'
  | 'key'
  | 'label'
  | 'type'
  | 'options'
  | 'isRequired'
  | 'isUnique'
  | 'position'
>;

/** A collection as the app reads it, with its fields in order. */
export type OrganizationCollection = Pick<
  Collection,
  'id' | 'key' | 'name' | 'order'
> & {
  fields: CollectionField[];
  // Archived ones included.
  entryCount: number;
};

export type PublicEntryImage = Pick<
  SizedMedia,
  'url' | 'alt' | 'width' | 'height'
>;

/** An entry as a website reads it. Every field has a key, with null where it is empty. */
export type PublicEntry = {
  id: string;
  publishedAt: string;
  updatedAt: string;
  values: Record<string, FieldValue | PublicEntryImage | null>;
};

/** An entry as the webhook carries it. Off the site, it has no publishedAt. */
export type WebhookEntry = Omit<PublicEntry, 'publishedAt'> & {
  publishedAt: string | null;
};

/** An entry as the app reads it. An image comes whole, so the form can show it. */
export type EntryJson = {
  id: string;
  status: EntryStatus;
  publishedAt: string | null;
  updatedAt: string;
  values: Record<string, FieldValue | SizedMedia | null>;
};

export type EntryWebhookEvent = {
  type: 'entry.published' | 'entry.updated' | 'entry.unpublished';
  organizationSlug: string;
  collection: Pick<Collection, 'key' | 'name'>;
  entry: WebhookEntry;
};
