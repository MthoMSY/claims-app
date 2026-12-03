import { createHash } from 'node:crypto'
import { claimCellMap } from '@claims-app/schema'
import { unzipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { itemFromTemplate, loadMtho01, loadTemplateBytes } from './fixture.ts'
import { generateClaimPackage, ITEMS_PER_SHEET } from './generate-claim-package.ts'
import { attachmentZipName } from './names.ts'
import { readCellFormula, readWorkbookCells, workbookPartNames } from './xlsx-read.ts'

describe('generateClaimPackage', () => {
  it('fixtures/mtho_01 input produces the expected header and row 11 cells', async () => {
    const { claim, files, expected } = loadMtho01()
    const zipBytes = await generateClaimPackage(loadTemplateBytes(), claim, files)
    const entries = unzipSync(zipBytes)
    const workbook = entries[expected.zip.workbook]
    expect(workbook).toBeDefined()

    const cells = await readWorkbookCells(workbook!, [
      ...Object.keys(expected.header),
      ...Object.keys(expected.row11),
    ])

    for (const [ref, value] of Object.entries(expected.header)) {
      expect(cells[ref]).toEqual(value)
    }
    for (const [ref, value] of Object.entries(expected.row11)) {
      expect(cells[ref]).toEqual(value)
    }
  })

  it('row 9 and row 30 formulas are unchanged', async () => {
    const { claim, files, expected } = loadMtho01()
    const template = loadTemplateBytes()
    const beforeRow9 = await readWorkbookCells(template, Object.keys(expected.row9))
    const beforeFormulas = await Promise.all(
      Object.keys(expected.formulas).map(async (ref) => [ref, await readCellFormula(template, ref)] as const),
    )

    const zipBytes = await generateClaimPackage(template, claim, files)
    const entries = unzipSync(zipBytes)
    const workbook = entries[expected.zip.workbook]!

    const afterRow9 = await readWorkbookCells(workbook, Object.keys(expected.row9))
    expect(afterRow9).toEqual(beforeRow9)
    expect(afterRow9).toEqual(expected.row9)

    for (const [ref, formula] of beforeFormulas) {
      expect(await readCellFormula(workbook, ref)).toBe(formula)
      expect(formula).toBe(expected.formulas[ref])
    }
  })

  it('logo drawing and media parts survive', async () => {
    const { claim, files, expected } = loadMtho01()
    const templateParts = await workbookPartNames(loadTemplateBytes())
    expect(templateParts).toEqual(expect.arrayContaining([
      'xl/drawings/drawing1.xml',
      'xl/drawings/_rels/drawing1.xml.rels',
      'xl/media/image1.png',
    ]))

    const zipBytes = await generateClaimPackage(loadTemplateBytes(), claim, files)
    const workbook = unzipSync(zipBytes)[expected.zip.workbook]!
    const outParts = await workbookPartNames(workbook)
    expect(outParts).toEqual(expect.arrayContaining([
      'xl/drawings/drawing1.xml',
      'xl/drawings/_rels/drawing1.xml.rels',
      'xl/media/image1.png',
    ]))
  })

  it('zip contains the workbook and attachments with matching SHA-256', async () => {
    const { claim, files, expected } = loadMtho01()
    const zipBytes = await generateClaimPackage(loadTemplateBytes(), claim, files)
    const entries = unzipSync(zipBytes)
    const names = Object.keys(entries).sort()

    expect(names).toEqual(
      [expected.zip.workbook, ...expected.zip.attachments].sort(),
    )

    const attachmentPath = expected.zip.attachments[0]!
    const original = files.get('receipt')!
    expect(sha256(entries[attachmentPath]!)).toBe(sha256(original))
  })

  it('rejects or sanitises unsafe attachment names', () => {
    const used = new Set<string>()
    expect(() =>
      attachmentZipName({
        index: 1,
        date: '2026-11-08',
        description: 'safe',
        originalName: '../secret.pdf',
        used,
      }),
    ).toThrow(/Unsafe attachment name/)

    expect(() =>
      attachmentZipName({
        index: 1,
        date: '2026-11-08',
        description: 'safe',
        originalName: 'folder/receipt.pdf',
        used,
      }),
    ).toThrow(/Unsafe attachment name/)

    const safe = attachmentZipName({
      index: 1,
      date: '2026-11-08',
      description: 'Taxi / ride.. home',
      originalName: 'Taxi Ride.PDF',
      used,
    })
    expect(safe).toBe('01_2026-11-08_taxi-ride-home.pdf')
    expect(safe.includes('..')).toBe(false)
    expect(safe.includes('/')).toBe(false)
  })

  it('splits 20 items into two workbooks', async () => {
    const { claim, files } = loadMtho01()
    expect(ITEMS_PER_SHEET).toBe(19)

    const one = await generateClaimPackage(loadTemplateBytes(), claim, files)
    expect(Object.keys(unzipSync(one)).filter((name) => name.endsWith('.xlsx'))).toEqual([
      'Expense_Claim_Mtho_2026-11.xlsx',
    ])

    const nineteen = Array.from({ length: 19 }, (_, i) =>
      itemFromTemplate(i + 1, {
        description: `Bulk item ${String(i + 1)}`,
        fileId: 'receipt',
        attachmentName: '01_receipt.pdf',
      }),
    )
    const nineteenZip = await generateClaimPackage(
      loadTemplateBytes(),
      { ...claim, items: nineteen },
      files,
    )
    expect(Object.keys(unzipSync(nineteenZip)).filter((name) => name.endsWith('.xlsx'))).toEqual([
      'Expense_Claim_Mtho_2026-11.xlsx',
    ])

    const items = Array.from({ length: 20 }, (_, i) =>
      itemFromTemplate(i + 1, {
        description: `Bulk item ${String(i + 1)}`,
        fileId: 'receipt',
        attachmentName: '01_receipt.pdf',
      }),
    )
    const zipBytes = await generateClaimPackage(
      loadTemplateBytes(),
      { ...claim, items },
      files,
    )
    const entries = unzipSync(zipBytes)
    const workbooks = Object.keys(entries).filter((name) => name.endsWith('.xlsx')).sort()
    expect(workbooks).toEqual([
      'Expense_Claim_Mtho_2026-11_1.xlsx',
      'Expense_Claim_Mtho_2026-11_2.xlsx',
    ])

    const first = await readWorkbookCells(entries[workbooks[0]!]!, ['C11', 'C29', 'C30'])
    expect(first.C11).toBe('Bulk item 1')
    expect(first.C29).toBe('Bulk item 19')

    const second = await readWorkbookCells(entries[workbooks[1]!]!, ['C11', 'C12'])
    expect(second.C11).toBe('Bulk item 20')
    expect(second.C12).toBeNull()

    const attachments = Object.keys(entries).filter((name) => name.startsWith('attachments/'))
    expect(attachments).toHaveLength(20)
  })

  it('template labels match the cell map', async () => {
    const { expected } = loadMtho01()
    const labels = await readWorkbookCells(loadTemplateBytes(), Object.keys(expected.templateLabels))

    expect(labels.A3).toBe('Name:')
    expect(claimCellMap.name).toBe('B3')
    expect(claimCellMap.position).toBe('B4')
    expect(claimCellMap.project).toBe('B5')
    expect(claimCellMap.date).toBe('B6')
    expect(claimCellMap.reference).toBe('B7')
    expect(claimCellMap.lineManager).toBe('C32')
    expect(claimCellMap.items.startRow).toBe(11)
    expect(claimCellMap.items.endRow).toBe(29)
    expect(claimCellMap.items.columns.ref).toBe('A')
    expect(claimCellMap.items.columns.comments).toBe('R')

    for (const [ref, text] of Object.entries(expected.templateLabels)) {
      expect(labels[ref]).toBe(text)
    }
  })
})

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex')
}
