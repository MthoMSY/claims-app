import { describe, expect, it } from 'vitest'
import { parseClaimJson } from './claim-parse.ts'

describe('parseClaimJson', () => {
  it('rejects non-string and invalid JSON', () => {
    expect(() => parseClaimJson(null)).toThrow(/JSON string/)
    expect(() => parseClaimJson('{')).toThrow(/valid JSON/)
  })
})
