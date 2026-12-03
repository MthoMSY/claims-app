const SI_RE = /<si\b[^>]*>[\s\S]*?<\/si>/g

export type SharedStrings = {
  xml: string
  count: number
  indexOf: (text: string) => number
}

function escapeXml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function decodeXml(text: string): string {
  return text
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&')
}

function siText(si: string): string {
  const parts: string[] = []
  for (const match of si.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)) {
    parts.push(decodeXml(match[1]))
  }
  return parts.join('')
}

export function loadSharedStrings(xml: string): SharedStrings {
  const entries = xml.match(SI_RE) ?? []
  const byText = new Map<string, number>()
  entries.forEach((si, index) => {
    byText.set(siText(si), index)
  })

  let currentXml = xml
  let count = entries.length

  return {
    get xml() {
      return currentXml
    },
    get count() {
      return count
    },
    indexOf(text: string) {
      const existing = byText.get(text)
      if (existing !== undefined) {
        return existing
      }

      const index = count
      const escaped = escapeXml(text)
      const needsPreserve = text !== text.trim() || text.includes('\n') || text.includes('\t')
      const t = needsPreserve
        ? `<t xml:space="preserve">${escaped}</t>`
        : `<t>${escaped}</t>`
      const si = `<si>${t}</si>`

      if (!currentXml.includes('</sst>')) {
        throw new Error('sharedStrings.xml missing </sst>')
      }
      currentXml = currentXml.replace('</sst>', `${si}</sst>`)
      currentXml = currentXml.replace(
        /<sst\b([^>]*)\bcount="\d+"/,
        `<sst$1count="${String(count + 1)}"`,
      )
      currentXml = currentXml.replace(
        /<sst\b([^>]*)\buniqueCount="\d+"/,
        `<sst$1uniqueCount="${String(count + 1)}"`,
      )

      byText.set(text, index)
      count += 1
      return index
    },
  }
}
