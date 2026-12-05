// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DARK_TOKEN_NAMES, darkTokenNamesIn } from './theme-tokens'

const themeCss = readFileSync(new URL('../theme.css', import.meta.url), 'utf8')

describe('darkTokenNamesIn', () => {
  it('lists the custom properties of every dark block, once each, sorted', () => {
    const css = [
      ':root {\n  --kept: 1;\n  --primary: blue;\n}',
      '.dark,\n[data-lab-theme="dark"] {\n  --primary: navy;\n  --border: grey;\n}',
      '.dark {\n  --border: black; --accent: var(--primary);\n}',
    ].join('\n\n')

    expect(darkTokenNamesIn(css)).toEqual(['--accent', '--border', '--primary'])
  })
})

describe('DARK_TOKEN_NAMES', () => {
  it('names every token the dark theme redefines in theme.css, and no other', () => {
    // A token added to a dark block and left out here would show dark inside the screens.
    expect([...DARK_TOKEN_NAMES]).toEqual(darkTokenNamesIn(themeCss))
  })

  it('finds the dark blocks at all', () => {
    expect(DARK_TOKEN_NAMES.length).toBeGreaterThan(50)
    expect(DARK_TOKEN_NAMES).toContain('--background')
    expect(DARK_TOKEN_NAMES).toContain('--text-default')
  })
})

describe('theme.css', () => {
  it('still gives a project its own `.dark`, beside the selector the viewer uses for itself', () => {
    expect(themeCss).toContain('@custom-variant dark (&:is(.dark *));')
    expect(themeCss.match(/^\.dark,\n\[data-lab-theme="dark"\] \{/gm)).toHaveLength(2)
  })
})
