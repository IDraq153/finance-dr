import { describe, expect, it } from 'vitest'
import { formatSoles, parseAmount } from './money'

describe('parseAmount', () => {
  it('acepta enteros, punto y coma decimal', () => {
    expect(parseAmount('12')).toBe(1200)
    expect(parseAmount('12.5')).toBe(1250)
    expect(parseAmount('12,50')).toBe(1250)
    expect(parseAmount('.90')).toBe(90)
    expect(parseAmount('S/ 7.10')).toBe(710)
  })
  it('entiende la coma de miles', () => {
    expect(parseAmount('1,250')).toBe(125000)
    expect(parseAmount('1,250.90')).toBe(125090)
  })
  it('rechaza vacío, cero, negativos y texto', () => {
    for (const bad of ['', '0', '-3', 'abc', '1.234', '1..2', '99999999']) {
      expect(parseAmount(bad)).toBeNull()
    }
  })
  it('formatea en soles', () => {
    expect(formatSoles(125090)).toBe('S/ 1,250.90')
  })
})
