import JSZip from 'jszip'
import { loadSharedStrings } from './shared-strings.ts'

export type CellValue = string | number | null

export async function readWorkbookCells(
  xlsx: Uint8Array,
  refs: readonly string[],
): Promise<Record<string, CellValue>> {
  const zip = await JSZip.loadAsync(xlsx)
  const sheet = await zip.file('xl/worksheets/sheet1.xml')?.async('string')
  const stringsXml = await zip.file('xl/sharedStrings.xml')?.async('string')
  if (sheet === undefined || stringsXml === undefined) {
    throw new Error('Workbook missing sheet or shared strings')
  }
  const shared = loadSharedStrings(stringsXml)
  const values: Record<string, CellValue> = {}
  for (const ref of refs) {
    values[ref] = readCell(sheet, shared, ref)
  }
  return values
}

export async function workbookPartNames(xlsx: Uint8Array): Promise<string[]> {
  const zip = await JSZip.loadAsync(xlsx)
  return Object.keys(zip.files).filter((name) => !zip.files[name]?.dir).sort()
}

export async function readCellFormula(
  xlsx: Uint8Array,
  ref: string,
): Promise<string | null> {
  const zip = await JSZip.loadAsync(xlsx)
  const sheet = await zip.file('xl/worksheets/sheet1.xml')?.async('string')
  if (sheet === undefined) {
    throw new Error('Workbook missing sheet')
  }
  const cell = findCellXml(sheet, ref)
  if (cell === null) {
    return null
  }
  const match = /<f(?:\s[^>]*)?>([\s\S]*?)<\/f>/.exec(cell)
  return match?.[1] ?? null
}

function readCell(
  sheet: string,
  shared: ReturnType<typeof loadSharedStrings>,
  ref: string,
): CellValue {
  const cell = findCellXml(sheet, ref)
  if (cell === null || cell.endsWith('/>')) {
    return null
  }
  const typeMatch = /\bt="([^"]*)"/.exec(cell)
  const valueMatch = /<v>([\s\S]*?)<\/v>/.exec(cell)
  if (valueMatch === null) {
    return null
  }
  const raw = valueMatch[1]
  if (typeMatch?.[1] === 's') {
    // Resolve via index list rebuilt from xml order.
    return sharedStringAt(shared.xml, Number(raw))
  }
  const number = Number(raw)
  return Number.isFinite(number) ? number : raw
}

function sharedStringAt(xml: string, index: number): string {
  const entries = xml.match(/<si\b[^>]*>[\s\S]*?<\/si>/g) ?? []
  const si = entries[index]
  if (si === undefined) {
    throw new Error(`Missing shared string ${String(index)}`)
  }
  const parts: string[] = []
  for (const match of si.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)) {
    parts.push(
      match[1]
        .replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>')
        .replaceAll('&quot;', '"')
        .replaceAll('&apos;', "'")
        .replaceAll('&amp;', '&'),
    )
  }
  return parts.join('')
}

function findCellXml(sheet: string, ref: string): string | null {
  const re = new RegExp(
    `<c\\b[^>]*\\br="${ref}"[^>]*/>|<c\\b[^>]*\\br="${ref}"[^>]*>[\\s\\S]*?</c>`,
  )
  const match = re.exec(sheet)
  return match?.[0] ?? null
}
