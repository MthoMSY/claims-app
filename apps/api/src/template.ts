import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const templatePath = join(here, '../../../templates/Expense_Claim_Template.xlsx')

export function loadTemplateBytes(): Uint8Array {
  return new Uint8Array(readFileSync(templatePath))
}
