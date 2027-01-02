import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { CreateTestimonialDTO } from './create-testimonial.dto';

const WORDS = { quote: 'It feels like home.', name: 'Samantha Hayes' };

function read(body: Record<string, unknown>) {
  const dto = plainToInstance(CreateTestimonialDTO, { ...WORDS, ...body });
  return { dto, refused: validateSync(dto).map((error) => error.property) };
}

describe('CreateTestimonialDTO', () => {
  it('takes a quote and a name alone', () => {
    expect(read({}).refused).toEqual([]);
  });

  it('trims the words, and reads a blank optional field as none', () => {
    const { dto, refused } = read({
      quote: '  First line.\nSecond line.  ',
      name: ' Sam ',
      affiliation: '  ',
      sourceUrl: '',
    });

    expect(refused).toEqual([]);
    expect(dto).toMatchObject({
      quote: 'First line.\nSecond line.',
      name: 'Sam',
      affiliation: null,
      sourceUrl: null,
    });
  });

  it.each([
    ['quote', 500],
    ['name', 120],
    ['affiliation', 120],
  ])('takes a %s of up to %i characters', (field, max) => {
    expect(read({ [field]: 'x'.repeat(max) }).refused).toEqual([]);
    expect(read({ [field]: 'x'.repeat(max + 1) }).refused).toEqual([field]);
  });

  it.each([
    ['quote', '   '],
    ['quote', undefined],
    ['name', ''],
    ['name', 7],
    ['affiliation', 7],
    ['isPublished', 'yes'],
    ['isPublished', null],
  ])('refuses %s as %p', (field, value) => {
    expect(read({ [field]: value }).refused).toEqual([field]);
  });

  it.each(['https://www.trustpilot.com/reviews/1?ref=a#b', 'http://example.com'])(
    'takes %s as a source',
    (sourceUrl) => {
      expect(read({ sourceUrl }).refused).toEqual([]);
    },
  );

  // Sites put it in an href.
  it.each(['javascript:alert(1)', 'data:text/html,hi', 'trustpilot.com', '//x.com', 'ftp://x.com'])(
    'refuses %s as a source',
    (sourceUrl) => {
      expect(read({ sourceUrl }).refused).toEqual(['sourceUrl']);
    },
  );
});
