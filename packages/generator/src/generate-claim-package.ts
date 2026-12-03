import { zipSync } from 'fflate'
import { chunkItems, fillWorkbook, ITEMS_PER_SHEET } from './fill-workbook.ts'
import { attachmentZipName, packageBaseName } from './names.ts'
import type { ClaimFileBytes, ClaimPackageInput } from './types.ts'

export { ITEMS_PER_SHEET }

/**
 * Pure claim package builder: template bytes + claim + file bytes -> zip bytes.
 * No filesystem I/O.
 */
export async function generateClaimPackage(
  template: Uint8Array,
  claim: ClaimPackageInput,
  files: ClaimFileBytes,
): Promise<Uint8Array> {
  if (claim.items.length === 0) {
    throw new Error('Claim must include at least one item')
  }

  const base = packageBaseName(claim.name, claim.date)
  const chunks = chunkItems(claim.items, ITEMS_PER_SHEET)
  const zipEntries: Record<string, Uint8Array> = {}
  const usedNames = new Set<string>()

  for (const [chunkIndex, chunk] of chunks.entries()) {
    const workbook = await fillWorkbook(template, claim, chunk)
    const workbookName =
      chunks.length === 1 ? `${base}.xlsx` : `${base}_${String(chunkIndex + 1)}.xlsx`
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
