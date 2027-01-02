import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

// How many rows one request can put in order, and how many a list read for it gives.
export const MANUAL_ORDER_MAX = 500;

// Puts `ids` in the order given, into the places they take up in `current`. The rest
// stay where they are, so a list that shows only some of the rows can be reordered too.
export function placeInOrder(
  current: readonly string[],
  ids: readonly string[],
): string[] {
  const known = new Set(current);
  if (ids.some((id) => !known.has(id))) {
    throw new ConflictException(
      'The list changed since it was loaded. Load it again, then reorder it.',
    );
  }
  const moving = new Set(ids);
  const next = ids[Symbol.iterator]();
  return current.map((id) =>
    moving.has(id) ? (next.next().value as string) : id,
  );
}

// The fewest rows that had to move to get from one order to the other, so one drag
// counts as one. They are the ones outside the longest run that kept its order.
export function movedIds(
  before: readonly string[],
  after: readonly string[],
): string[] {
  const placeBefore = new Map(before.map((id, place) => [id, place]));
  const places = after.map((id) => placeBefore.get(id) ?? -1);
  // For each row, the longest run that ends at it, and the row before it in that run.
  const lengths: number[] = [];
  const previous: number[] = [];
  let end = -1;

  places.forEach((place, index) => {
    lengths[index] = 1;
    previous[index] = -1;
    for (let other = 0; other < index; other += 1) {
      if (places[other] < place && lengths[other] >= lengths[index]) {
        lengths[index] = lengths[other] + 1;
        previous[index] = other;
      }
    }
    if (end === -1 || lengths[index] > lengths[end]) end = index;
  });

  const kept = new Set<string>();
  for (let index = end; index !== -1; index = previous[index]) {
    kept.add(after[index]);
  }
  return after.filter((id) => !kept.has(id));
}

type OrderedTable = 'testimonials' | 'collection_entries' | 'field_definitions';

// Numbers the rows from 0 in this order, in one statement. It leaves updated_at
// alone, because what the rows say has not changed.
export async function savePositions(
  db: Prisma.TransactionClient,
  table: OrderedTable,
  ids: readonly string[],
): Promise<void> {
  await db.$executeRaw`
    UPDATE ${Prisma.raw(`"${table}"`)} AS item
    SET "position" = place."number" - 1
    FROM unnest(${[...ids]}::text[]) WITH ORDINALITY AS place("id", "number")
    WHERE item."id" = place."id"
  `;
}
