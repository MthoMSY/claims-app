import { unzipSync } from 'fflate'
import type { ClaimPackagePayload } from '@claims-app/schema'
import type { ClaimListItem } from './ClaimItems.tsx'

export type PackageSuccess = {
  ok: true
  bytes: Uint8Array
  fileName: string
  contentType: string
}

export type PackageFailure = {
  ok: false
  message: string
}

export type PackageResult = PackageSuccess | PackageFailure

const DEFAULT_ZIP_NAME = 'Expense_Claim.zip'
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const ZIP_TYPES = ['application/zip', 'application/x-zip-compressed']

export type LockedExport = {
  claim: ClaimPackagePayload
  bytes: Uint8Array
  fileName: string
  contentType: string
}

export async function packageApprovedClaim(
  locked: LockedExport,
  items: ClaimListItem[],
  fetchImpl: typeof fetch = fetch,
): Promise<PackageResult> {
  const form = new FormData()
  form.set('claim', JSON.stringify(locked.claim))
  appendWorkbooks(form, locked.bytes, locked.fileName, locked.contentType)

  for (const item of locked.claim.items) {
    const row = items.find((candidate) => candidate.id === item.fileId)
    if (row === undefined) {
      return { ok: false, message: `Missing attachment for ${item.fileId}` }
    }
    form.set(item.fileId, row.attachment)
  }

  let response: Response
  try {
    response = await fetchImpl('/package', { method: 'POST', body: form })
  } catch {
    return { ok: false, message: 'Generate Claim failed. Check that the API is running.' }
  }

  if (!response.ok) {
    let message = 'Generate Claim failed.'
    try {
      const body = (await response.json()) as { error?: string }
      if (typeof body.error === 'string' && body.error.trim() !== '') {
        message = body.error
      }
    } catch {
      // keep default message
    }
    return { ok: false, message }
  }

  const bytes = new Uint8Array(await response.arrayBuffer())
  const contentType = response.headers.get('content-type') ?? 'application/zip'
  const fileName =
    fileNameFromDisposition(response.headers.get('content-disposition')) ?? DEFAULT_ZIP_NAME

  return { ok: true, bytes, fileName, contentType }
}

function appendWorkbooks(
  form: FormData,
  bytes: Uint8Array,
  fileName: string,
  contentType: string,
): void {
  const isZip =
    ZIP_TYPES.some((type) => contentType.includes(type)) || fileName.toLowerCase().endsWith('.zip')

  if (!isZip) {
    form.set(
      'workbook',
      new File([Uint8Array.from(bytes)], fileName, {
        type: contentType.includes('sheet') ? contentType : XLSX_TYPE,
      }),
    )
    return
  }

  const entries = unzipSync(bytes)
  const names = Object.keys(entries)
    .filter((name) => name.toLowerCase().endsWith('.xlsx'))
    .sort()

  if (names.length === 1) {
    const name = names[0]!
    form.set(
      'workbook',
      new File([Uint8Array.from(entries[name]!)], name, { type: XLSX_TYPE }),
    )
    return
  }

  names.forEach((name, index) => {
    form.set(
      `workbook_${String(index + 1)}`,
      new File([Uint8Array.from(entries[name]!)], name, { type: XLSX_TYPE }),
    )
  })
}

function fileNameFromDisposition(header: string | null): string | null {
  if (header === null) {
    return null
  }
  const utf = /filename\*=UTF-8''([^;]+)/i.exec(header)
  if (utf?.[1] !== undefined) {
    try {
      return decodeURIComponent(utf[1])
    } catch {
      return utf[1]
    }
  }
  const plain = /filename="([^"]+)"/i.exec(header) ?? /filename=([^;]+)/i.exec(header)
  return plain?.[1]?.trim() ?? null
}

export function triggerDownload(bytes: Uint8Array, fileName: string, contentType: string): void {
  const blob = new Blob([Uint8Array.from(bytes)], { type: contentType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}
