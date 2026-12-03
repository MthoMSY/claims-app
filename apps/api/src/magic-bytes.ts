export type AttachmentKind = 'pdf' | 'jpg' | 'png'

const PDF = [0x25, 0x50, 0x44, 0x46] // %PDF
const JPG = [0xff, 0xd8, 0xff]
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

export function detectMagicKind(bytes: Uint8Array): AttachmentKind | null {
  if (startsWith(bytes, PDF)) {
    return 'pdf'
  }
  if (startsWith(bytes, JPG)) {
    return 'jpg'
  }
  if (startsWith(bytes, PNG)) {
    return 'png'
  }
  return null
}

export function kindFromFileName(name: string): AttachmentKind | null {
  if (/\.pdf$/i.test(name)) {
    return 'pdf'
  }
  if (/\.jpe?g$/i.test(name)) {
    return 'jpg'
  }
  if (/\.png$/i.test(name)) {
    return 'png'
  }
  return null
}

/**
 * Reject when magic bytes are missing or do not match the file extension.
 */
export function assertMagicBytes(bytes: Uint8Array, fileName: string): void {
  const expected = kindFromFileName(fileName)
  if (expected === null) {
    throw new Error(`Unsupported attachment type: ${fileName}`)
  }
  const actual = detectMagicKind(bytes)
  if (actual === null) {
    throw new Error(`Attachment failed magic-byte checks: ${fileName}`)
  }
  if (actual !== expected) {
    throw new Error(`Attachment magic bytes do not match extension: ${fileName}`)
  }
}

function startsWith(bytes: Uint8Array, prefix: readonly number[]): boolean {
  if (bytes.byteLength < prefix.length) {
    return false
  }
  return prefix.every((value, index) => bytes[index] === value)
}
