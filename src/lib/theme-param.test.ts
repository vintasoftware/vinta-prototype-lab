// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { withPresenting } from './present-param'
import { chosenTheme, themeIn } from './theme-param'

describe('themeIn', () => {
  it('reads each of the three themes, alone or among other parameters', () => {
    expect(themeIn('?theme=light')).toBe('light')
    expect(themeIn('?theme=dark')).toBe('dark')
    expect(themeIn('?theme=system')).toBe('system')
    expect(themeIn('?present&theme=dark&lang=en')).toBe('dark')
  })

  it('finds nothing in a query without it, or with a value it does not know', () => {
    expect(themeIn('')).toBeUndefined()
    expect(themeIn('?theme')).toBeUndefined()
    expect(themeIn('?theme=')).toBeUndefined()
    expect(themeIn('?theme=Dark')).toBeUndefined()
    expect(themeIn('?theme=sepia')).toBeUndefined()
    expect(themeIn('?themes=dark')).toBeUndefined()
  })
})

describe('chosenTheme', () => {
  it('takes the query string over the default the page was mounted with', () => {
    expect(chosenTheme('?theme=dark', 'light')).toBe('dark')
    expect(chosenTheme('?theme=light', 'system')).toBe('light')
  })

  it('falls back to the default for no value, or one it does not know', () => {
    expect(chosenTheme('', 'dark')).toBe('dark')
    expect(chosenTheme('?theme=sepia', 'system')).toBe('system')
  })

  it('is light with neither, as the viewer was before it had a theme', () => {
    expect(chosenTheme('')).toBe('light')
    expect(chosenTheme('?theme=sepia')).toBe('light')
  })
})

describe('the theme in an address the viewer rewrites', () => {
  const route = '#/p/booking/home'

  it('stays when presenting is added and taken out', () => {
    const presenting = withPresenting(`http://127.0.0.1:5173/?theme=dark${route}`, 'frame')

    expect(presenting).toBe(`http://127.0.0.1:5173/?theme=dark&present${route}`)
    expect(themeIn(new URL(presenting).search)).toBe('dark')
    expect(withPresenting(presenting, undefined)).toBe(`http://127.0.0.1:5173/?theme=dark${route}`)
  })
})
