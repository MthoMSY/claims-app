import {
  packageApprovedClaim,
  packageBaseName,
  type ClaimPackageInput,
} from '@claims-app/generator'
import type { Context } from 'hono'
import { readAttachmentFiles } from './attachments.ts'
import { parseClaimJson } from './claim-parse.ts'

export async function handlePackage(c: Context): Promise<Response> {
  const form = await c.req.formData()
  const claim = parseClaimJson(form.get('claim'))
  const files = await readAttachmentFiles(form, claim)

  const workbooks = await readWorkbooks(form)
  const input = claim as ClaimPackageInput
  const zipBytes = await packageApprovedClaim(input, workbooks, files)
  const base = packageBaseName(input.name, input.date)

  return new Response(Buffer.from(zipBytes), {
    status: 200,
    headers: {
      'content-type': 'application/zip',
      'content-disposition': `attachment; filename="${base}.zip"`,
    },
  })
}

async function readWorkbooks(form: FormData): Promise<Uint8Array[]> {
  const single = form.get('workbook')
  if (single instanceof File) {
    return [new Uint8Array(await single.arrayBuffer())]
  }

  const numbered: { index: number; bytes: Uint8Array }[] = []
  for (const [key, value] of form.entries()) {
    const match = /^workbook_(\d+)$/.exec(key)
    if (match === null || !(value instanceof File)) {
      continue
    }
    numbered.push({
      index: Number(match[1]),
      bytes: new Uint8Array(await value.arrayBuffer()),
    })
  }

  if (numbered.length === 0) {
    throw new Error('workbook file is required')
  }

  numbered.sort((a, b) => a.index - b.index)
  return numbered.map((entry) => entry.bytes)
}
