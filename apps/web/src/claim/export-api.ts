import type { ClaimPackagePayload } from '@claims-app/schema'

export type ExportSuccess = {
  ok: true
  bytes: Uint8Array
  fileName: string
  contentType: string
}

export type ExportFailure = {
  ok: false
  message: string
}

export type ExportResult = ExportSuccess | ExportFailure

const DEFAULT_XLSX_NAME = 'Expense_Claim.xlsx'
const DEFAULT_ZIP_NAME = 'Expense_Claim_workbooks.zip'

export async function exportClaimWorkbook(
  claim: ClaimPackagePayload,
  fetchImpl: typeof fetch = fetch,
): Promise<ExportResult> {
  const form = new FormData()
  form.set('claim', JSON.stringify(claim))

  let response: Response
  try {
    response = await fetchImpl('/export', { method: 'POST', body: form })
  } catch {
    return { ok: false, message: 'Export failed. Check that the API is running.' }
  }

  if (!response.ok) {
    let message = 'Export failed.'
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
  const contentType = response.headers.get('content-type') ?? 'application/octet-stream'
  const fileName = fileNameFromDisposition(response.headers.get('content-disposition'))
    ?? (contentType.includes('zip') ? DEFAULT_ZIP_NAME : DEFAULT_XLSX_NAME)

  return { ok: true, bytes, fileName, contentType }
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
