import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const palette = ['#2C3234', '#1795D4', '#22567C', '#545454', '#FFFFFF', '#F4F6F7']

describe('theme', () => {
  it('theme tokens are the consultant-network palette', () => {
    const cssPath = join(dirname(fileURLToPath(import.meta.url)), 'index.css')
    const css = readFileSync(cssPath, 'utf8')

    for (const token of palette) {
      expect(css).toContain(token)
    }
    expect(css).not.toContain('prefers-color-scheme')
  })
})
