import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { ClaimFileBytes, ClaimPackageInput, ClaimPackageItem } from './types.ts'

const here = dirname(fileURLToPath(import.meta.url))
export const repoRoot = join(here, '../../..')
export const templatePath = join(repoRoot, 'templates/Expense_Claim_Template.xlsx')
export const mtho01Dir = join(repoRoot, 'fixtures/mtho_01')

type FixtureFile = {
  name: string
  position: string
  project: string
  date: string
  reference: string
  lineManager: string
  items: ClaimPackageItem[]
  files: Record<string, string>
}

export type Mtho01Expected = {
  header: Record<string, string | number | null>
  row11: Record<string, string | number | null>
  row9: Record<string, number>
  formulas: Record<string, string>
  zip: { workbook: string; attachments: string[] }
  templateLabels: Record<string, string>
}

export function loadTemplateBytes(): Uint8Array {
  return new Uint8Array(readFileSync(templatePath))
}

export function loadMtho01(): {
  claim: ClaimPackageInput
  files: ClaimFileBytes
  expected: Mtho01Expected
} {
  const input = JSON.parse(readFileSync(join(mtho01Dir, 'input.json'), 'utf8')) as FixtureFile
  const expected = JSON.parse(
    readFileSync(join(mtho01Dir, 'expected.json'), 'utf8'),
  ) as Mtho01Expected

  const files = new Map<string, Uint8Array>()
  for (const [fileId, fileName] of Object.entries(input.files)) {
    files.set(fileId, new Uint8Array(readFileSync(join(mtho01Dir, fileName))))
  }

  const claim: ClaimPackageInput = {
    name: input.name,
    position: input.position,
    project: input.project,
    date: input.date,
    reference: input.reference,
    lineManager: input.lineManager,
    items: input.items,
  }

  return { claim, files, expected }
}

export function itemFromTemplate(
  index: number,
  overrides: Partial<ClaimPackageItem> = {},
): ClaimPackageItem {
  return {
    id: `item-${String(index)}`,
    date: '2026-11-08',
    description: `Item ${String(index)}`,
    costCents: 100,
    vatCents: 0,
    totalCents: 100,
    fileId: 'receipt',
    attachmentName: '01_receipt.pdf',
    ref: '',
    chargeable: '',
    project: '',
    costingMonth: '',
    comments: '',
    ...overrides,
  }
}
