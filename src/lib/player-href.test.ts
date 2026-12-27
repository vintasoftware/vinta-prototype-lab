// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { playerHrefFrom } from './player-href'

describe('playerHrefFrom', () => {
  it('passes on ?embed and ?theme=, each alone or together', () => {
    expect(playerHrefFrom('tours.html', '?embed')).toBe('tours.html?embed')
    expect(playerHrefFrom('tours.html', '?theme=dark')).toBe('tours.html?theme=dark')
    expect(playerHrefFrom('tours.html', '?theme=system&embed=1')).toBe('tours.html?embed&theme=system')
  })

  it('leaves out everything else, and a theme it does not know', () => {
    expect(playerHrefFrom('tours.html', '')).toBe('tours.html')
    expect(playerHrefFrom('tours.html', '?present&storybook=http://localhost:6010&theme=sepia')).toBe('tours.html')
  })
})
