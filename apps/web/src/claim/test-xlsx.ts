import JSZip from 'jszip'

/** Build a minimal workbook with shared-string and number cells for preview tests. */
export async function buildTestXlsx(
  cells: Record<string, string | number>,
): Promise<Uint8Array> {
  const strings: string[] = []
  const stringIndex = (value: string) => {
    const existing = strings.indexOf(value)
    if (existing >= 0) {
      return existing
    }
    strings.push(value)
    return strings.length - 1
  }

  const cellXml: string[] = []
  for (const [ref, value] of Object.entries(cells)) {
    if (typeof value === 'number') {
      cellXml.push(`<c r="${ref}"><v>${String(value)}</v></c>`)
    } else {
      const index = stringIndex(value)
      cellXml.push(`<c r="${ref}" t="s"><v>${String(index)}</v></c>`)
    }
  }

  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData><row>${cellXml.join('')}</row></sheetData>
</worksheet>`

  const shared = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${String(strings.length)}" uniqueCount="${String(strings.length)}">
${strings.map((text) => `<si><t>${escapeXml(text)}</t></si>`).join('')}
</sst>`

  const zip = new JSZip()
  zip.file('xl/worksheets/sheet1.xml', sheet)
  zip.file('xl/sharedStrings.xml', shared)
  const bytes = await zip.generateAsync({ type: 'uint8array' })
  return bytes
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}
