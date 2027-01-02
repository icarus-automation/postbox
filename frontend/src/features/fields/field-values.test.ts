import { describe, expect, it } from 'vitest'
import { storedText, textProblem } from './field-values'
import type { Field, FieldType } from './fields'

function field(type: FieldType): Field {
  return { id: 'f', key: 'f', label: 'Work', type, options: [], isRequired: false, position: 0 }
}

describe('textProblem', () => {
  it.each(['ana@example.com', ' Ana.Cruz+team@mail.example.co '])('takes %j as an email', (text) => {
    expect(textProblem(field('email'), text, false)).toBeNull()
  })

  it.each(['ana', 'ana@', 'ana@example', 'ana cruz@example.com', '@example.com'])(
    'refuses %j as an email',
    (text) => {
      expect(textProblem(field('email'), text, false)).toMatch(/^Enter an email address/)
    },
  )

  it('asks for a required value and leaves an empty optional one alone', () => {
    expect(textProblem(field('email'), ' ', true)).toBe('Work is required.')
    expect(textProblem(field('email'), ' ', false)).toBeNull()
  })
})

describe('storedText', () => {
  it.each<[FieldType, string, unknown]>([
    ['boolean', 'true', true],
    ['boolean', 'false', false],
    ['boolean', '', null],
    ['email', ' ana@example.com ', 'ana@example.com'],
    ['number', '99.5', 99.5],
    ['text', ' as typed ', ' as typed '],
  ])('stores a %s typed as %j as %j', (type, text, stored) => {
    expect(storedText(field(type), text)).toBe(stored)
  })
})
