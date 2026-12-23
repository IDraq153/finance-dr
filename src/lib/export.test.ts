import { describe, expect, it } from 'vitest'
import readXlsxFile from 'read-excel-file/node'
import writeXlsxFile from 'write-excel-file/node'
import { buildSheets } from './export'

describe('exportar a Excel', () => {
  it('genera Resumen y una hoja por mes con los totales', async () => {
    const e = (id: string, date: string, cents: number) => ({ id, date, cents, categoryId: 'gym', categoryName: 'Gym', note: '=x', createdAt: 1, synced: false })
    const sheets = buildSheets([e('b', '2027-02-01', 250), e('a', '2027-01-31', 1000)])
    const buffer = await writeXlsxFile(sheets as any).toBuffer()
    const read = (await readXlsxFile(buffer)) as unknown as { sheet: string; data: any[][] }[]
    expect(read.map((s) => s.sheet)).toEqual(['Resumen', 'Enero 2027', 'Febrero 2027'])
    const row = (i: number, first: string) => read[i].data.find((r) => r[0] === first)!
    expect(row(0, 'Total')[1]).toBe(12.5)
    expect(read[1].data[3][0].toISOString().slice(0, 10)).toBe('2027-01-31')
    expect(read[1].data[3][3]).toBe('=x')
    expect(row(1, 'Gym').slice(1, 4)).toEqual([10, 1, 1])
  })
})
