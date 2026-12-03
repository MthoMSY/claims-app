import { claimCellMap, type ClaimCategory } from '@claims-app/schema'
import { centsToNumber, toExcelSerial } from './excel-date.ts'
import type { ClaimPackageInput, ClaimPackageItem } from './types.ts'
import { type CellValue, readWorkbookCells } from './xlsx-read.ts'

/**
 * Expected filled cell values for a claim header and one workbook's item chunk.
 */
export function expectedCellsForChunk(
  claim: ClaimPackageInput,
  items: readonly ClaimPackageItem[],
): Record<string, CellValue> {
  const expected: Record<string, CellValue> = {
    [claimCellMap.name]: claim.name === '' ? null : claim.name,
    [claimCellMap.position]: claim.position === '' ? null : claim.position,
    [claimCellMap.project]: claim.project === '' ? null : claim.project,
    [claimCellMap.date]: toExcelSerial(claim.date),
    [claimCellMap.reference]: claim.reference === '' ? null : claim.reference,
    [claimCellMap.lineManager]: claim.lineManager === '' ? null : claim.lineManager,
  }

  const columns = claimCellMap.items.columns
  const startRow = claimCellMap.items.startRow

  items.forEach((item, offset) => {
    const row = startRow + offset
    expected[`${columns.ref}${String(row)}`] = item.ref === '' ? null : item.ref
    expected[`${columns.date}${String(row)}`] = toExcelSerial(item.date)
    expected[`${columns.description}${String(row)}`] = item.description
    expected[`${columns.cost}${String(row)}`] = centsToNumber(item.costCents)
    expected[`${columns.vat}${String(row)}`] = centsToNumber(item.vatCents)
    expected[`${columns.total}${String(row)}`] = centsToNumber(item.totalCents)

    for (const category of Object.keys(columns.categories) as ClaimCategory[]) {
      const col = columns.categories[category]
      const amount =
        item.category?.name === category ? centsToNumber(item.category.amountCents) : undefined
      expected[`${col}${String(row)}`] = amount === undefined ? null : amount
    }

    expected[`${columns.chargeable}${String(row)}`] =
      item.chargeable === '' ? null : item.chargeable
    expected[`${columns.project}${String(row)}`] = item.project === '' ? null : item.project
    expected[`${columns.costingMonth}${String(row)}`] =
      item.costingMonth === '' ? null : item.costingMonth
    expected[`${columns.comments}${String(row)}`] =
      item.comments === '' ? null : item.comments
  })

  return expected
}

export async function verifyWorkbookAgainstChunk(
  xlsx: Uint8Array,
  claim: ClaimPackageInput,
  items: readonly ClaimPackageItem[],
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const expected = expectedCellsForChunk(claim, items)
  const refs = Object.keys(expected)
  let actual: Record<string, CellValue>
  try {
    actual = await readWorkbookCells(xlsx, refs)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to read workbook'
    return { ok: false, reason: message }
  }

  for (const ref of refs) {
    if (!cellValuesEqual(actual[ref], expected[ref])) {
      return {
        ok: false,
        reason: `Workbook cell ${ref} does not match the claim snapshot`,
      }
    }
  }
  return { ok: true }
}

function cellValuesEqual(actual: CellValue | undefined, expected: CellValue): boolean {
  if (actual === expected) {
    return true
  }
  if (typeof actual === 'number' && typeof expected === 'number') {
    return Math.abs(actual - expected) < 1e-9
  }
  return false
}
