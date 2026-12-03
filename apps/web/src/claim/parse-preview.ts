import { claimCellMap, formatCents } from '@claims-app/schema'
import { readWorkbookCells, type CellValue } from '@claims-app/generator'
import { unzipSync } from 'fflate'

export type PreviewHeader = {
  name: string
  position: string
  project: string
  date: string
  reference: string
  lineManager: string
}

export type PreviewItemRow = {
  ref: string
  date: string
  description: string
  cost: string
  vat: string
  total: string
}

export type PreviewTotals = {
  cost: string
  vat: string
  total: string
}

export type WorkbookPreview = {
  name: string
  header: PreviewHeader
  items: PreviewItemRow[]
  totals: PreviewTotals
}

export type ExportPreview = {
  workbooks: WorkbookPreview[]
}

const ZIP_TYPES = ['application/zip', 'application/x-zip-compressed']

export async function parseExportPreview(
  bytes: Uint8Array,
  fileName: string,
  contentType: string,
): Promise<ExportPreview> {
  const isZip =
    ZIP_TYPES.some((type) => contentType.includes(type)) || fileName.toLowerCase().endsWith('.zip')

  if (isZip) {
    const entries = unzipSync(bytes)
    const workbooks: WorkbookPreview[] = []
    for (const name of Object.keys(entries).sort()) {
      if (!name.toLowerCase().endsWith('.xlsx')) {
        continue
      }
      const entry = entries[name]
      if (entry === undefined) {
        continue
      }
      workbooks.push(await parseWorkbook(entry, name))
    }
    if (workbooks.length === 0) {
      throw new Error('Zip contained no workbooks')
    }
    return { workbooks }
  }

  return { workbooks: [await parseWorkbook(bytes, fileName)] }
}

async function parseWorkbook(xlsx: Uint8Array, name: string): Promise<WorkbookPreview> {
  const itemRefs = itemCellRefs()
  const totalRefs = ['D30', 'E30', 'F30'] as const
  const headerRefs = [
    claimCellMap.name,
    claimCellMap.position,
    claimCellMap.project,
    claimCellMap.date,
    claimCellMap.reference,
    claimCellMap.lineManager,
  ]
  const cells = await readWorkbookCells(xlsx, [...headerRefs, ...itemRefs, ...totalRefs])

  const items: PreviewItemRow[] = []
  const columns = claimCellMap.items.columns
  for (let row = claimCellMap.items.startRow; row <= claimCellMap.items.endRow; row += 1) {
    const description = displayCell(cells[`${columns.description}${String(row)}`])
    const date = displayDateCell(cells[`${columns.date}${String(row)}`])
    const cost = displayMoneyCell(cells[`${columns.cost}${String(row)}`])
    const vat = displayMoneyCell(cells[`${columns.vat}${String(row)}`])
    const total = displayMoneyCell(cells[`${columns.total}${String(row)}`])
    const ref = displayCell(cells[`${columns.ref}${String(row)}`])
    if (description === '' && date === '' && cost === '' && vat === '' && total === '' && ref === '') {
      continue
    }
    items.push({ ref, date, description, cost, vat, total })
  }

  return {
    name,
    header: {
      name: displayCell(cells[claimCellMap.name]),
      position: displayCell(cells[claimCellMap.position]),
      project: displayCell(cells[claimCellMap.project]),
      date: displayDateCell(cells[claimCellMap.date]),
      reference: displayCell(cells[claimCellMap.reference]),
      lineManager: displayCell(cells[claimCellMap.lineManager]),
    },
    items,
    totals: {
      cost: displayMoneyCell(cells.D30),
      vat: displayMoneyCell(cells.E30),
      total: displayMoneyCell(cells.F30),
    },
  }
}

function itemCellRefs(): string[] {
  const refs: string[] = []
  const columns = claimCellMap.items.columns
  for (let row = claimCellMap.items.startRow; row <= claimCellMap.items.endRow; row += 1) {
    const n = String(row)
    refs.push(
      `${columns.ref}${n}`,
      `${columns.date}${n}`,
      `${columns.description}${n}`,
      `${columns.cost}${n}`,
      `${columns.vat}${n}`,
      `${columns.total}${n}`,
    )
  }
  return refs
}

function displayCell(value: CellValue | undefined): string {
  if (value === null || value === undefined) {
    return ''
  }
  return String(value)
}

function displayMoneyCell(value: CellValue | undefined): string {
  if (value === null || value === undefined) {
    return ''
  }
  if (typeof value === 'number') {
    return formatCents(Math.round(value * 100))
  }
  return String(value)
}

function displayDateCell(value: CellValue | undefined): string {
  if (value === null || value === undefined) {
    return ''
  }
  if (typeof value === 'number') {
    return excelSerialToIso(value)
  }
  return String(value)
}

/** Excel serial date → YYYY-MM-DD for display of a cell value from the file. */
function excelSerialToIso(serial: number): string {
  const utc = Date.UTC(1899, 11, 30) + Math.round(serial) * 86_400_000
  const date = new Date(utc)
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${String(year)}-${month}-${day}`
}
