import { describe, expect, it } from 'vitest'
import { keyFromLabel, optionsProblem, parseOptions } from './lead-field-rules'

describe('keyFromLabel', () => {
  it.each([
    ['Deal size', 'dealSize'],
    ['Número de mesas', 'numeroDeMesas'],
    // What comes before the first letter goes, and nothing after it does.
    ['2024 Budget', 'budget'],
    ['Q4 revenue (USD)', 'q4RevenueUsd'],
    ['日本', ''],
  ])('turns %s into "%s"', (label, key) => {
    expect(keyFromLabel(label)).toBe(key)
  })
})

describe('options', () => {
  it('are one per line, trimmed', () => {
    expect(parseOptions(' Gold \n\r\nSilver')).toEqual(['Gold', 'Silver'])
  })

  it.each([
    [[], 'Add at least one option.'],
    [['A', 'B', 'A'], '"A" is listed more than once.'],
    [['A', 'a'], null],
  ])('%j: %s', (options, problem) => {
    expect(optionsProblem(options)).toBe(problem)
  })
})
