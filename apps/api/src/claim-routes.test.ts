import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  fillWorkbook,
  packageBaseName,
  readWorkbookCells,
  type ClaimPackageInput,
} from '@claims-app/generator'
import { unzipSync } from 'fflate'
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { app } from './app.ts'
import { loadTemplateBytes } from './template.ts'
import { MAX_CLAIM_ATTACHMENT_BYTES, MAX_FILE_BYTES } from './limits.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const mtho01Dir = join(root, 'fixtures/mtho_01')

type FixtureInput = ClaimPackageInput & { files: Record<string, string> }

function loadMtho01(): {
  claim: ClaimPackageInput
  files: Map<string, Uint8Array>
  expectedZip: { workbook: string; attachments: string[] }
  expectedHeader: Record<string, string | number | null>
} {
  const input = JSON.parse(readFileSync(join(mtho01Dir, 'input.json'), 'utf8')) as FixtureInput
  const expected = JSON.parse(readFileSync(join(mtho01Dir, 'expected.json'), 'utf8')) as {
    header: Record<string, string | number | null>
    zip: { workbook: string; attachments: string[] }
  }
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
  return { claim, files, expectedZip: expected.zip, expectedHeader: expected.header }
}

function pdfStub(size: number): Uint8Array {
  const bytes = new Uint8Array(size)
  const header = new TextEncoder().encode('%PDF-1.4\n')
  bytes.set(header, 0)
  return bytes
}

describe('POST /export', () => {
  it('export returns xlsx for a valid claim', async () => {
    const { claim, expectedHeader } = loadMtho01()
    const form = new FormData()
    form.set('claim', JSON.stringify(claim))

    const response = await app.request('/export', { method: 'POST', body: form })
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )

    const bytes = new Uint8Array(await response.arrayBuffer())
    const cells = await readWorkbookCells(bytes, Object.keys(expectedHeader))
    for (const [ref, value] of Object.entries(expectedHeader)) {
      expect(cells[ref]).toEqual(value)
    }

    const base = packageBaseName(claim.name, claim.date)
    expect(response.headers.get('content-disposition')).toContain(`${base}.xlsx`)
  })

  it('export rejects a total that is not cost plus VAT', async () => {
    const { claim } = loadMtho01()
    const bad = {
      ...claim,
      items: claim.items.map((item) => ({
        ...item,
        totalCents: item.costCents + item.vatCents + 1,
      })),
    }
    const form = new FormData()
    form.set('claim', JSON.stringify(bad))

    const response = await app.request('/export', { method: 'POST', body: form })
    expect(response.status).toBe(400)
    const body = (await response.json()) as { error: string }
    expect(body.error).toMatch(/Total must equal cost plus VAT/)
  })

  it('export returns a zip of workbooks when items exceed one sheet', async () => {
    const { claim, files } = loadMtho01()
    const items = Array.from({ length: 20 }, (_, index) => ({
      ...claim.items[0]!,
      id: `item-${String(index + 1)}`,
      description: `Item ${String(index + 1)}`,
      fileId: 'receipt',
    }))
    const form = new FormData()
    form.set('claim', JSON.stringify({ ...claim, items }))
    form.set(
      'receipt',
      new File([Buffer.from(files.get('receipt')!)], '01_receipt.pdf', { type: 'application/pdf' }),
    )

    const response = await app.request('/export', { method: 'POST', body: form })
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('application/zip')
    const entries = unzipSync(new Uint8Array(await response.arrayBuffer()))
    const names = Object.keys(entries).filter((name) => name.endsWith('.xlsx')).sort()
    expect(names).toEqual([
      'Expense_Claim_Mtho_2026-11_1.xlsx',
      'Expense_Claim_Mtho_2026-11_2.xlsx',
    ])
  })

  it('export rejects an optional attachment that fails magic bytes', async () => {
    const { claim } = loadMtho01()
    const form = new FormData()
    form.set('claim', JSON.stringify(claim))
    form.set(
      'receipt',
      new File([Buffer.from(new TextEncoder().encode('nope'))], '01_receipt.pdf', {
        type: 'application/pdf',
      }),
    )
    const response = await app.request('/export', { method: 'POST', body: form })
    expect(response.status).toBe(400)
    const body = (await response.json()) as { error: string }
    expect(body.error).toMatch(/magic-byte/)
  })
})

describe('POST /package', () => {
  it('package returns a zip whose attachment hashes match the upload', async () => {
    const { claim, files, expectedZip } = loadMtho01()
    const workbook = await fillWorkbook(loadTemplateBytes(), claim, claim.items)

    const form = new FormData()
    form.set('claim', JSON.stringify(claim))
    form.set(
      'workbook',
      new File([Buffer.from(workbook)], expectedZip.workbook, {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
    )
    const receipt = files.get('receipt')!
    form.set('receipt', new File([Buffer.from(receipt)], '01_receipt.pdf', { type: 'application/pdf' }))

    const response = await app.request('/package', { method: 'POST', body: form })
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('application/zip')

    const zipBytes = new Uint8Array(await response.arrayBuffer())
    const entries = unzipSync(zipBytes)
    expect(Object.keys(entries).sort()).toEqual(
      [expectedZip.workbook, ...expectedZip.attachments].sort(),
    )
    const attachmentPath = expectedZip.attachments[0]!
    expect(sha256(entries[attachmentPath]!)).toBe(sha256(receipt))
  })

  it('package rejects a workbook that does not match the snapshot', async () => {
    const { claim, files, expectedZip } = loadMtho01()
    const workbook = await fillWorkbook(loadTemplateBytes(), claim, claim.items)
    const altered = await alterHeaderName(workbook, 'NotMtho')

    const form = new FormData()
    form.set('claim', JSON.stringify(claim))
    form.set(
      'workbook',
      new File([Buffer.from(altered)], expectedZip.workbook, {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
    )
    form.set(
      'receipt',
      new File([Buffer.from(files.get('receipt')!)], '01_receipt.pdf', { type: 'application/pdf' }),
    )

    const response = await app.request('/package', { method: 'POST', body: form })
    expect(response.status).toBe(400)
    const body = (await response.json()) as { error: string }
    expect(body.error).toMatch(/does not match the claim snapshot/)
  })

  it('rejects an attachment that fails magic-byte checks', async () => {
    const { claim, expectedZip } = loadMtho01()
    const workbook = await fillWorkbook(loadTemplateBytes(), claim, claim.items)
    const form = new FormData()
    form.set('claim', JSON.stringify(claim))
    form.set(
      'workbook',
      new File([Buffer.from(workbook)], expectedZip.workbook, {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
    )
    form.set(
      'receipt',
      new File([Buffer.from(new TextEncoder().encode('not-a-pdf'))], '01_receipt.pdf', {
        type: 'application/pdf',
      }),
    )

    const response = await app.request('/package', { method: 'POST', body: form })
    expect(response.status).toBe(400)
    const body = (await response.json()) as { error: string }
    expect(body.error).toMatch(/magic-byte/)
  })

  it('rejects a file over 10 MiB', async () => {
    const { claim, expectedZip } = loadMtho01()
    const workbook = await fillWorkbook(loadTemplateBytes(), claim, claim.items)
    const oversized = pdfStub(MAX_FILE_BYTES + 1)

    const form = new FormData()
    form.set('claim', JSON.stringify(claim))
    form.set(
      'workbook',
      new File([Buffer.from(workbook)], expectedZip.workbook, {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
    )
    form.set(
      'receipt',
      new File([Buffer.from(oversized)], '01_receipt.pdf', { type: 'application/pdf' }),
    )

    const response = await app.request('/package', { method: 'POST', body: form })
    expect(response.status).toBe(400)
    const body = (await response.json()) as { error: string }
    expect(body.error).toMatch(/10 MiB/)
  })

  it('packages numbered workbooks and rejects a missing attachment', async () => {
    const { claim, files, expectedZip } = loadMtho01()
    const workbook = await fillWorkbook(loadTemplateBytes(), claim, claim.items)

    const missing = new FormData()
    missing.set('claim', JSON.stringify(claim))
    missing.set(
      'workbook',
      new File([Buffer.from(workbook)], expectedZip.workbook, {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
    )
    const missingResponse = await app.request('/package', { method: 'POST', body: missing })
    expect(missingResponse.status).toBe(400)
    await expect(missingResponse.json()).resolves.toMatchObject({
      error: expect.stringMatching(/Missing attachment/),
    })

    const form = new FormData()
    form.set('claim', JSON.stringify(claim))
    form.set(
      'workbook_1',
      new File([Buffer.from(workbook)], expectedZip.workbook, {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
    )
    form.set(
      'receipt',
      new File([Buffer.from(files.get('receipt')!)], '01_receipt.pdf', { type: 'application/pdf' }),
    )
    const response = await app.request('/package', { method: 'POST', body: form })
    expect(response.status).toBe(200)
  })

  it('rejects package without a workbook', async () => {
    const { claim, files } = loadMtho01()
    const form = new FormData()
    form.set('claim', JSON.stringify(claim))
    form.set(
      'receipt',
      new File([Buffer.from(files.get('receipt')!)], '01_receipt.pdf', { type: 'application/pdf' }),
    )
    const response = await app.request('/package', { method: 'POST', body: form })
    expect(response.status).toBe(400)
    const body = (await response.json()) as { error: string }
    expect(body.error).toMatch(/workbook file is required/)
  })

  it('rejects a claim whose attachments exceed 25 MiB', async () => {
    const { claim, expectedZip } = loadMtho01()
    const multi = {
      ...claim,
      items: [
        { ...claim.items[0]!, id: 'item-1', fileId: 'a', attachmentName: 'a.pdf' },
        {
          ...claim.items[0]!,
          id: 'item-2',
          fileId: 'b',
          attachmentName: 'b.pdf',
          description: 'second',
        },
        {
          ...claim.items[0]!,
          id: 'item-3',
          fileId: 'c',
          attachmentName: 'c.pdf',
          description: 'third',
        },
      ],
    }
    const workbook = await fillWorkbook(loadTemplateBytes(), multi, multi.items)
    // Three files under 10 MiB each, over 25 MiB together.
    const part = Math.floor(MAX_CLAIM_ATTACHMENT_BYTES / 3) + 1
    expect(part).toBeLessThanOrEqual(MAX_FILE_BYTES)

    const form = new FormData()
    form.set('claim', JSON.stringify(multi))
    form.set(
      'workbook',
      new File([Buffer.from(workbook)], expectedZip.workbook, {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
    )
    form.set('a', new File([Buffer.from(pdfStub(part))], 'a.pdf', { type: 'application/pdf' }))
    form.set('b', new File([Buffer.from(pdfStub(part))], 'b.pdf', { type: 'application/pdf' }))
    form.set('c', new File([Buffer.from(pdfStub(part))], 'c.pdf', { type: 'application/pdf' }))

    const response = await app.request('/package', { method: 'POST', body: form })
    expect(response.status).toBe(400)
    const body = (await response.json()) as { error: string }
    expect(body.error).toMatch(/25 MiB/)
  })
})

async function alterHeaderName(xlsx: Uint8Array, nextName: string): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(xlsx)
  const stringsPath = 'xl/sharedStrings.xml'
  const xml = await zip.file(stringsPath)!.async('string')
  const updated = xml.replace('>Mtho</t>', `>${nextName}</t>`)
  expect(updated).not.toBe(xml)
  zip.file(stringsPath, updated)
  return zip.generateAsync({ type: 'uint8array' })
}

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex')
}
