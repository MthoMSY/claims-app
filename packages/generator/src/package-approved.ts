import { zipSync } from 'fflate'
import { chunkItems, ITEMS_PER_SHEET } from './fill-workbook.ts'
import { attachmentZipName, packageBaseName } from './names.ts'
import type { ClaimFileBytes, ClaimPackageInput } from './types.ts'
import { verifyWorkbookAgainstChunk } from './verify-workbook.ts'

/**
 * Zip approved workbook bytes with attachments. Does not fill the template again.
 * Verifies each workbook against the matching item chunk before packaging.
 */
export async function packageApprovedClaim(
  claim: ClaimPackageInput,
  workbooks: readonly Uint8Array[],
  files: ClaimFileBytes,
): Promise<Uint8Array> {
  if (claim.items.length === 0) {
    throw new Error('Claim must include at least one item')
  }

  const chunks = chunkItems(claim.items, ITEMS_PER_SHEET)
  if (workbooks.length !== chunks.length) {
    throw new Error(
      `Expected ${String(chunks.length)} workbook(s), received ${String(workbooks.length)}`,
    )
  }

  for (const [index, chunk] of chunks.entries()) {
    const result = await verifyWorkbookAgainstChunk(workbooks[index]!, claim, chunk)
    if (!result.ok) {
      throw new Error(result.reason)
    }
  }

  const base = packageBaseName(claim.name, claim.date)
  const zipEntries: Record<string, Uint8Array> = {}
  const usedNames = new Set<string>()

  for (const [chunkIndex, workbook] of workbooks.entries()) {
    const workbookName =
      workbooks.length === 1 ? `${base}.xlsx` : `${base}_${String(chunkIndex + 1)}.xlsx`
    zipEntries[workbookName] = workbook
  }

  claim.items.forEach((item, index) => {
    const bytes = files.get(item.fileId)
    if (bytes === undefined) {
      throw new Error(`Missing file bytes for ${item.fileId}`)
    }
    const name = attachmentZipName({
      index: index + 1,
      date: item.date,
      description: item.description,
      originalName: item.attachmentName,
      used: usedNames,
    })
    if (name.includes('..') || name.includes('/') || name.includes('\\')) {
      throw new Error(`Refusing unsafe attachment path: ${name}`)
    }
    zipEntries[`attachments/${name}`] = bytes
  })

  return zipSync(zipEntries, { level: 6 })
}
