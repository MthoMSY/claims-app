import { claimCellMap, formatCents, type ClaimCategory } from '@claims-app/schema'
import JSZip from 'jszip'
import { centsToNumber, toExcelSerial } from './excel-date.ts'
import { loadSharedStrings } from './shared-strings.ts'
import type { ClaimPackageInput, ClaimPackageItem } from './types.ts'

const ITEMS_PER_SHEET = 19

export function chunkItems<T>(items: readonly T[], size = ITEMS_PER_SHEET): T[][] {
  if (items.length === 0) {
    return [[]]
  }
  const chunks: T[][] = []
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size))
  }
  return chunks
}

export async function fillWorkbook(
  template: Uint8Array,
  claim: ClaimPackageInput,
  items: readonly ClaimPackageItem[],
): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(template)
  const sheetPath = 'xl/worksheets/sheet1.xml'
  const stringsPath = 'xl/sharedStrings.xml'
  const sheetFile = zip.file(sheetPath)
  const stringsFile = zip.file(stringsPath)
  if (sheetFile === null || stringsFile === null) {
    throw new Error('Template is missing sheet1 or sharedStrings')
  }

  let sheetXml = await sheetFile.async('string')
  const shared = loadSharedStrings(await stringsFile.async('string'))

  const setString = (ref: string, value: string) => {
    if (value === '') {
      sheetXml = clearCellValue(sheetXml, ref)
      return
    }
    const index = shared.indexOf(value)
    sheetXml = setCell(sheetXml, ref, { type: 's', value: String(index) })
  }

  const setNumber = (ref: string, value: number) => {
    sheetXml = setCell(sheetXml, ref, { type: 'n', value: formatNumber(value) })
  }

  setString(claimCellMap.name, claim.name)
  setString(claimCellMap.position, claim.position)
  setString(claimCellMap.project, claim.project)
  setNumber(claimCellMap.date, toExcelSerial(claim.date))
  setString(claimCellMap.reference, claim.reference)
  setString(claimCellMap.lineManager, claim.lineManager)

  const columns = claimCellMap.items.columns
  const startRow = claimCellMap.items.startRow

  items.forEach((item, offset) => {
    const row = startRow + offset
    setString(`${columns.ref}${String(row)}`, item.ref)
    setNumber(`${columns.date}${String(row)}`, toExcelSerial(item.date))
    setString(`${columns.description}${String(row)}`, item.description)
    setNumber(`${columns.cost}${String(row)}`, centsToNumber(item.costCents))
    setNumber(`${columns.vat}${String(row)}`, centsToNumber(item.vatCents))
    setNumber(`${columns.total}${String(row)}`, centsToNumber(item.totalCents))

    for (const category of Object.keys(columns.categories) as ClaimCategory[]) {
      const col = columns.categories[category]
      const amount =
        item.category?.name === category ? centsToNumber(item.category.amountCents) : undefined
      if (amount === undefined) {
        sheetXml = clearCellValue(sheetXml, `${col}${String(row)}`)
      } else {
        setNumber(`${col}${String(row)}`, amount)
      }
    }

    setString(`${columns.chargeable}${String(row)}`, item.chargeable)
    setString(`${columns.project}${String(row)}`, item.project)
    setString(`${columns.costingMonth}${String(row)}`, item.costingMonth)
    setString(`${columns.comments}${String(row)}`, item.comments)
  })

  // Clear unused item rows that still carry template defaults (e.g. E11=0, R11 comment).
  for (let row = startRow + items.length; row <= claimCellMap.items.endRow; row += 1) {
    for (const col of Object.values(flatItemColumns(columns))) {
      sheetXml = clearCellValue(sheetXml, `${col}${String(row)}`)
    }
  }

  zip.file(sheetPath, sheetXml)
  zip.file(stringsPath, shared.xml)

  const out = await zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
  })
  return out
}

function flatItemColumns(columns: (typeof claimCellMap)['items']['columns']): string[] {
  return [
    columns.ref,
    columns.date,
    columns.description,
    columns.cost,
    columns.vat,
    columns.total,
    ...Object.values(columns.categories),
    columns.chargeable,
    columns.project,
    columns.costingMonth,
    columns.comments,
  ]
}

function formatNumber(value: number): string {
  if (Number.isInteger(value)) {
    return String(value)
  }
  // Prefer the same two-decimal display money uses when it is exact cents.
  if (Number.isInteger(value * 100)) {
    return formatCents(Math.round(value * 100))
  }
  return String(value)
}

type CellWrite = { type: 's' | 'n'; value: string }

function setCell(sheetXml: string, ref: string, write: CellWrite): string {
  const existing = findCell(sheetXml, ref)
  if (existing === null) {
    return insertCell(sheetXml, ref, buildCellXml(ref, undefined, write))
  }

  const attrs = existing.attrs
  const styleMatch = /\bs="([^"]*)"/.exec(attrs)
  const style = styleMatch?.[1]
  const next = buildCellXml(ref, style, write)
  return sheetXml.slice(0, existing.start) + next + sheetXml.slice(existing.end)
}

function clearCellValue(sheetXml: string, ref: string): string {
  const existing = findCell(sheetXml, ref)
  if (existing === null) {
    return sheetXml
  }
  // Keep the cell and its style so formatting survives; drop value/type/formula children.
  // Never clear a totals-row formula cell (row 30) — callers must not target those.
  if (/<f[\s>]/.test(existing.xml)) {
    return sheetXml
  }
  const styleMatch = /\bs="([^"]*)"/.exec(existing.attrs)
  const style = styleMatch?.[1]
  const styleAttr = style === undefined ? '' : ` s="${style}"`
  const next = `<c r="${ref}"${styleAttr}/>`
  return sheetXml.slice(0, existing.start) + next + sheetXml.slice(existing.end)
}

function buildCellXml(ref: string, style: string | undefined, write: CellWrite): string {
  const styleAttr = style === undefined ? '' : ` s="${style}"`
  if (write.type === 's') {
    return `<c r="${ref}"${styleAttr} t="s"><v>${write.value}</v></c>`
  }
  return `<c r="${ref}"${styleAttr}><v>${write.value}</v></c>`
}

function findCell(
  sheetXml: string,
  ref: string,
): { start: number; end: number; attrs: string; xml: string } | null {
  const re = new RegExp(`<c\\b([^>]*\\br="${ref}"[^>]*)/>|<c\\b([^>]*\\br="${ref}"[^>]*)>([\\s\\S]*?)</c>`)
  const match = re.exec(sheetXml)
  if (match === null) {
    return null
  }
  return {
    start: match.index,
    end: match.index + match[0].length,
    attrs: match[1] ?? match[2] ?? '',
    xml: match[0],
  }
}

function insertCell(sheetXml: string, ref: string, cellXml: string): string {
  const rowMatch = /^([A-Z]+)(\d+)$/.exec(ref)
  if (rowMatch === null) {
    throw new Error(`Bad cell ref ${ref}`)
  }
  const row = rowMatch[2]
  const rowRe = new RegExp(`<row\\b([^>]*\\br="${row}"[^>]*)>([\\s\\S]*?)</row>`)
  const match = rowRe.exec(sheetXml)
  if (match === null) {
    throw new Error(`Template is missing row ${row} for ${ref}`)
  }
  const rowStart = match.index
  const rowAttrs = match[1]
  const rowBody = match[2]
  const rowEnd = rowStart + match[0].length
  const nextBody = insertInRowBody(rowBody, ref, cellXml)
  const nextRow = `<row${rowAttrs}>${nextBody}</row>`
  return sheetXml.slice(0, rowStart) + nextRow + sheetXml.slice(rowEnd)
}

function insertInRowBody(body: string, ref: string, cellXml: string): string {
  const cellRe = /<c\b([^>]*)\br="([A-Z]+\d+)"[^>]*\/>|<c\b([^>]*)\br="([A-Z]+\d+)"[^>]*>[\s\S]*?<\/c>/g
  let lastIndex = 0
  for (const match of body.matchAll(cellRe)) {
    const existingRef = match[2] ?? match[4]
    if (existingRef !== undefined && compareCellRef(existingRef, ref) > 0) {
      return body.slice(0, match.index) + cellXml + body.slice(match.index)
    }
    lastIndex = (match.index ?? 0) + match[0].length
  }
  return body.slice(0, lastIndex) + cellXml + body.slice(lastIndex)
}

function compareCellRef(a: string, b: string): number {
  const parse = (ref: string) => {
    const m = /^([A-Z]+)(\d+)$/.exec(ref)
    if (m === null) {
      throw new Error(`Bad ref ${ref}`)
    }
    return { col: columnNumber(m[1]), row: Number(m[2]) }
  }
  const left = parse(a)
  const right = parse(b)
  if (left.row !== right.row) {
    return left.row - right.row
  }
  return left.col - right.col
}

function columnNumber(letters: string): number {
  let n = 0
  for (const ch of letters) {
    n = n * 26 + (ch.charCodeAt(0) - 64)
  }
  return n
}

export { ITEMS_PER_SHEET }
