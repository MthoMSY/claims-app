const RESERVED = new Set([
  'CON',
  'PRN',
  'AUX',
  'NUL',
  'COM1',
  'COM2',
  'COM3',
  'COM4',
  'COM5',
  'COM6',
  'COM7',
  'COM8',
  'COM9',
  'LPT1',
  'LPT2',
  'LPT3',
  'LPT4',
  'LPT5',
  'LPT6',
  'LPT7',
  'LPT8',
  'LPT9',
])

const MAX_SLUG = 48
const MAX_NAME_PART = 40

export function sanitizeSlug(text: string): string {
  const slug = text
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, MAX_SLUG)

  return slug === '' ? 'attachment' : slug
}

export function sanitizeNamePart(text: string): string {
  const part = text
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, MAX_NAME_PART)

  return part === '' ? 'Claimant' : part
}

export function attachmentExtension(originalName: string): string {
  const match = /\.([A-Za-z0-9]+)$/.exec(originalName)
  if (match === null) {
    throw new Error(`Attachment name has no extension: ${originalName}`)
  }
  return match[1].toLowerCase()
}

/**
 * Build `NN_YYYY-MM-DD_<slug>.<ext>`, rejecting path traversal and reserved names.
 * Duplicate base names get a numeric suffix before the extension.
 */
export function attachmentZipName(options: {
  index: number
  date: string
  description: string
  originalName: string
  used: Set<string>
}): string {
  if (options.index < 1 || options.index > 99) {
    throw new Error(`Attachment index out of range: ${String(options.index)}`)
  }
  if (options.originalName.includes('..') || /[/\\]/.test(options.originalName)) {
    throw new Error(`Unsafe attachment name: ${options.originalName}`)
  }

  const nn = String(options.index).padStart(2, '0')
  const slug = sanitizeSlug(options.description)
  const ext = attachmentExtension(options.originalName)
  let base = `${nn}_${options.date}_${slug}`
  const stem = base.split('/').pop() ?? base
  if (RESERVED.has(stem.toUpperCase())) {
    base = `${base}_file`
  }

  let candidate = `${base}.${ext}`
  let suffix = 2
  while (options.used.has(candidate.toLowerCase())) {
    candidate = `${base}_${String(suffix)}.${ext}`
    suffix += 1
  }
  options.used.add(candidate.toLowerCase())
  return candidate
}

export function packageBaseName(name: string, claimDate: string): string {
  const month = claimDate.slice(0, 7)
  return `Expense_Claim_${sanitizeNamePart(name)}_${month}`
}
