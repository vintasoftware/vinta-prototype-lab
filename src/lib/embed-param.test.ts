// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { embeddedIn } from './embed-param'
import { withPresenting } from './present-param'

describe('embeddedIn', () => {
  it('reads the parameter bare, with a value, or among others', () => {
    expect(embeddedIn('?embed')).toBe(true)
    expect(embeddedIn('?embed=1')).toBe(true)
    expect(embeddedIn('?theme=dark&embed&present')).toBe(true)
  })

  it('is off without it', () => {
    expect(embeddedIn('')).toBe(false)
    expect(embeddedIn('?embedded')).toBe(false)
    expect(embeddedIn('?theme=embed')).toBe(false)
  })

  it('stays when presenting is added and taken out', () => {
    const presenting = withPresenting('http://localhost:6007/?embed#/p/booking/home', 'frame')
    expect(embeddedIn(new URL(presenting).search)).toBe(true)
    expect(embeddedIn(new URL(withPresenting(presenting, undefined)).search)).toBe(true)
  })
})
