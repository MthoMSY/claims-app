import {
  chunkItems,
  fillWorkbook,
  ITEMS_PER_SHEET,
  packageBaseName,
  type ClaimPackageInput,
} from '@claims-app/generator'
import { zipSync } from 'fflate'
import type { Context } from 'hono'
import { validateOptionalAttachments } from './attachments.ts'
import { parseClaimJson } from './claim-parse.ts'
import { loadTemplateBytes } from './template.ts'

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

export async function handleExport(c: Context): Promise<Response> {
  const form = await c.req.formData()
  const claim = parseClaimJson(form.get('claim'))
  await validateOptionalAttachments(form)

  const input = claim as ClaimPackageInput
  const template = loadTemplateBytes()
  const chunks = chunkItems(input.items, ITEMS_PER_SHEET)
  const base = packageBaseName(input.name, input.date)

  const workbooks: { name: string; bytes: Uint8Array }[] = []
  for (const [index, chunk] of chunks.entries()) {
    const bytes = await fillWorkbook(template, input, chunk)
    const name =
      chunks.length === 1 ? `${base}.xlsx` : `${base}_${String(index + 1)}.xlsx`
    workbooks.push({ name, bytes })
  }

  if (workbooks.length === 1) {
    const workbook = workbooks[0]!
    return new Response(Buffer.from(workbook.bytes), {
      status: 200,
      headers: {
        'content-type': XLSX_TYPE,
        'content-disposition': `attachment; filename="${workbook.name}"`,
      },
    })
  }

  const zipEntries: Record<string, Uint8Array> = {}
  for (const workbook of workbooks) {
    zipEntries[workbook.name] = workbook.bytes
  }
  const zipBytes = zipSync(zipEntries, { level: 6 })
  return new Response(Buffer.from(zipBytes), {
    status: 200,
    headers: {
      'content-type': 'application/zip',
      'content-disposition': `attachment; filename="${base}_workbooks.zip"`,
    },
  })
}
