import { useState } from 'react'
import type { ClaimHeader } from '@claims-app/schema'
import { Button } from '@/components/ui/button.tsx'
import type { ClaimListItem } from './ClaimItems.tsx'
import { exportClaimWorkbook } from './export-api.ts'
import { claimCanExport, toClaimPackagePayload } from './export-payload.ts'
import { ExportPreview } from './ExportPreview.tsx'
import { parseExportPreview, type ExportPreview as PreviewModel } from './parse-preview.ts'

export type StoredExport = {
  bytes: Uint8Array
  fileName: string
  contentType: string
  preview: PreviewModel
}

type ExportExcelProps = {
  header: ClaimHeader
  items: ClaimListItem[]
  stored: StoredExport | null
  onExported: (value: StoredExport) => void
  onExportFailed: () => void
}

export function ExportExcel({
  header,
  items,
  stored,
  onExported,
  onExportFailed,
}: ExportExcelProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const enabled = claimCanExport(header, items) && !busy

  async function onExport() {
    if (!claimCanExport(header, items)) {
      return
    }

    setBusy(true)
    setError(null)
    const result = await exportClaimWorkbook(toClaimPackagePayload(header, items))
    if (!result.ok) {
      setBusy(false)
      setError(result.message)
      onExportFailed()
      return
    }

    try {
      const preview = await parseExportPreview(result.bytes, result.fileName, result.contentType)
      onExported({
        bytes: result.bytes,
        fileName: result.fileName,
        contentType: result.contentType,
        preview,
      })
      setError(null)
    } catch {
      setError('Export succeeded but the preview could not be read.')
      onExportFailed()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-10 flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" disabled={!enabled} onClick={() => void onExport()}>
          {busy ? 'Exporting…' : 'Export Excel'}
        </Button>
      </div>
      {error !== null ? (
        <p role="alert" className="m-0 text-sm font-normal text-[#B42318]">
          {error}
        </p>
      ) : null}
      {stored !== null ? (
        <ExportPreview
          preview={stored.preview}
          fileName={stored.fileName}
          bytes={stored.bytes}
          contentType={stored.contentType}
        />
      ) : null}
    </div>
  )
}
