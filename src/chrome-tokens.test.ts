// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { chromeTokens } from '../scripts/generate-chrome-tokens.mjs'

const read = (name: string) => readFileSync(new URL(name, import.meta.url), 'utf8')

describe('chrome-tokens.css', () => {
  it('is what the generator writes from theme.css', () => {
    // Out of date: run `node scripts/generate-chrome-tokens.mjs`.
    expect(read('./chrome-tokens.css')).toBe(chromeTokens(read('./theme.css')))
  })

  it('registers each token as a colour, so a project value that is not one falls back', () => {
    const css = chromeTokens(
      '@theme inline {\n --color-card: var(--card);\n}\n:root {\n --card: var(--w);\n --w: #fff;\n}'
    )

    expect(css).toMatch(/@property --lab-card \{\s+syntax: "<color>";\s+inherits: true;\s+initial-value: #fff;/)
    expect(css).toContain('--lab-card: var(--card);')
    expect(css).toContain('--color-card: var(--lab-card);')
  })

  it("inlines the raw scales, which a project's palette may name too", () => {
    const css = chromeTokens('@theme inline {\n --color-red-500: var(--red-500);\n}\n:root {\n --red-500: #f00;\n}')

    expect(css).toContain('--color-red-500: #f00;')
    expect(css).not.toContain('--lab-red-500')
  })
})
