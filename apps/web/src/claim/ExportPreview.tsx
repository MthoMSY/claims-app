import type { ExportPreview as PreviewModel, WorkbookPreview } from './parse-preview.ts'

type ExportPreviewProps = {
  preview: PreviewModel
  fileName: string
  bytes: Uint8Array
  contentType: string
}

export function ExportPreview({ preview, fileName, bytes, contentType }: ExportPreviewProps) {
  function download() {
    const blob = new Blob([Uint8Array.from(bytes)], { type: contentType })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section aria-labelledby="export-preview-heading" className="mt-10 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="export-preview-heading" className="m-0 text-2xl font-medium text-heading">
          Export preview
        </h2>
        <button
          type="button"
          className="inline-flex h-10 items-center justify-center rounded-[2px] border border-heading bg-page px-4 text-base font-normal text-heading hover:bg-white"
          onClick={download}
        >
          Download {fileName}
        </button>
      </div>
      <p className="m-0 max-w-xl text-sm text-body">
        This grid shows cells from the exported file. It is not a second calculation.
      </p>
      <div className="flex flex-col gap-10">
        {preview.workbooks.map((workbook) => (
          <WorkbookSection key={workbook.name} workbook={workbook} showTitle={preview.workbooks.length > 1} />
        ))}
      </div>
    </section>
  )
}

function WorkbookSection({
  workbook,
  showTitle,
}: {
  workbook: WorkbookPreview
  showTitle: boolean
}) {
  return (
    <div className="flex flex-col gap-4 overflow-x-auto">
      {showTitle ? (
        <h3 className="m-0 text-lg font-medium text-heading">{workbook.name}</h3>
      ) : null}
      <dl className="m-0 grid max-w-xl grid-cols-[8rem_1fr] gap-x-4 gap-y-1 text-sm">
        <HeaderRow label="Name" value={workbook.header.name} />
        <HeaderRow label="Position" value={workbook.header.position} />
        <HeaderRow label="Project" value={workbook.header.project} />
        <HeaderRow label="Date" value={workbook.header.date} />
        <HeaderRow label="Reference" value={workbook.header.reference} />
        <HeaderRow label="Line manager" value={workbook.header.lineManager} />
      </dl>
      <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
        <caption className="sr-only">Item rows from {workbook.name}</caption>
        <thead>
          <tr className="border-b border-heading/30 text-heading">
            <th scope="col" className="px-2 py-2 font-medium">
              Ref
            </th>
            <th scope="col" className="px-2 py-2 font-medium">
              Date
            </th>
            <th scope="col" className="px-2 py-2 font-medium">
              Description
            </th>
            <th scope="col" className="px-2 py-2 font-medium">
              Cost
            </th>
            <th scope="col" className="px-2 py-2 font-medium">
              VAT
            </th>
            <th scope="col" className="px-2 py-2 font-medium">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {workbook.items.map((item, index) => (
            <tr key={`${item.description}-${String(index)}`} className="border-b border-heading/15">
              <td className="px-2 py-2">{item.ref}</td>
              <td className="px-2 py-2">{item.date}</td>
              <td className="px-2 py-2">{item.description}</td>
              <td className="px-2 py-2">{item.cost}</td>
              <td className="px-2 py-2">{item.vat}</td>
              <td className="px-2 py-2">{item.total}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="text-heading">
            <th scope="row" colSpan={3} className="px-2 py-2 text-right font-medium">
              Totals
            </th>
            <td className="px-2 py-2 font-medium">{workbook.totals.cost}</td>
            <td className="px-2 py-2 font-medium">{workbook.totals.vat}</td>
            <td className="px-2 py-2 font-medium">{workbook.totals.total}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

function HeaderRow({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="m-0 font-medium text-heading">{label}</dt>
      <dd className="m-0">{value === '' ? '—' : value}</dd>
    </>
  )
}
