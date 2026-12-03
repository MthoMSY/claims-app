import { describe, expect, it } from 'vitest'
import { assertMagicBytes, detectMagicKind, kindFromFileName } from './magic-bytes.ts'

describe('magic-bytes', () => {
  it('detects pdf jpg and png', () => {
    expect(detectMagicKind(new Uint8Array([0x25, 0x50, 0x44, 0x46]))).toBe('pdf')
    expect(detectMagicKind(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpg')
    expect(
      detectMagicKind(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    ).toBe('png')
    expect(detectMagicKind(new Uint8Array([0x00]))).toBeNull()
  })

  it('maps extensions and rejects mismatches', () => {
    expect(kindFromFileName('a.PDF')).toBe('pdf')
    expect(kindFromFileName('a.jpeg')).toBe('jpg')
    expect(kindFromFileName('a.png')).toBe('png')
    expect(kindFromFileName('a.gif')).toBeNull()

    expect(() => assertMagicBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46]), 'x.pdf')).not.toThrow()
    expect(() =>
      assertMagicBytes(new Uint8Array([0xff, 0xd8, 0xff]), 'x.pdf'),
    ).toThrow(/do not match extension/)
    expect(() => assertMagicBytes(new Uint8Array([1, 2, 3]), 'x.pdf')).toThrow(/magic-byte/)
    expect(() => assertMagicBytes(new Uint8Array([1, 2, 3]), 'x.gif')).toThrow(/Unsupported/)
  })
})
