import { ConflictException } from '@nestjs/common';

import { movedIds, placeInOrder } from './manual-order';

const letters = (text: string) => text.split('');

describe('placeInOrder', () => {
  it.each([
    ['the whole list', 'abcd', 'dabc', 'dabc'],
    // b and d trade places, and a and c never appeared in the list that was dragged.
    ['part of a list', 'abcd', 'db', 'adcb'],
    ['nothing new', 'abcd', 'abcd', 'abcd'],
  ])('orders %s', (_, current, ids, expected) => {
    expect(placeInOrder(letters(current), letters(ids))).toEqual(letters(expected));
  });

  it('refuses a row that is not in the list any more', () => {
    expect(() => placeInOrder(letters('abc'), letters('cax'))).toThrow(ConflictException);
  });
});

describe('movedIds', () => {
  it.each([
    ['abcd', 'abcd', ''],
    ['abcd', 'dabc', 'd'],
    ['abcd', 'bcda', 'a'],
    ['abcde', 'adbce', 'd'],
    ['abcd', 'badc', 'ac'],
    ['', '', ''],
  ])('from %s to %s moved "%s"', (before, after, moved) => {
    expect(movedIds(letters(before), letters(after)).sort()).toEqual(letters(moved));
  });
});
