import { describe, expect, it } from 'vitest'
import {
  assertClaimAttachmentTotal,
  assertFileSize,
  MAX_CLAIM_ATTACHMENT_BYTES,
  MAX_FILE_BYTES,
} from './limits.ts'

describe('limits', () => {
  it('allows files at the limit and rejects over', () => {
    expect(() => assertFileSize(new Uint8Array(MAX_FILE_BYTES), 'a.pdf')).not.toThrow()
    expect(() => assertFileSize(new Uint8Array(MAX_FILE_BYTES + 1), 'a.pdf')).toThrow(/10 MiB/)
  })

  it('allows claim totals at the limit and rejects over', () => {
    expect(() => assertClaimAttachmentTotal(MAX_CLAIM_ATTACHMENT_BYTES)).not.toThrow()
    expect(() => assertClaimAttachmentTotal(MAX_CLAIM_ATTACHMENT_BYTES + 1)).toThrow(/25 MiB/)
  })
})
