import { describe, expect, it, vi } from 'vitest'
import { type CustomPanelTab, forwardActions, type PrototypeLabActions, usableTabs } from './lab-api'

const Empty = () => null
const tab = (id: string): CustomPanelTab => ({ id, label: id, component: Empty })

describe('usableTabs', () => {
  it('keeps distinct ids and leaves out built-in ones and repeats, saying why', () => {
    const { tabs, problems } = usableTabs([
      tab('tokens'),
      tab('notes'),
      tab('tokens'),
      tab(''),
      tab('a11y'),
      tab('tokens'),
      tab('notes'),
    ])

    expect(tabs.map(candidate => candidate.id)).toEqual(['tokens', 'a11y'])
    expect(problems).toEqual([
      'The custom panel tab "notes" takes a built-in tab\'s id, so it is left out.',
      'Two custom panel tabs share the id "tokens"; only the first is shown.',
      'A custom panel tab has no id, so it is left out.',
    ])
    // The Problems tab keys its lines by their text, so a mistake made twice is listed once.
    expect(new Set(problems).size).toBe(problems.length)
  })
})

describe('forwardActions', () => {
  it('keeps one identity and calls whichever actions are latest', () => {
    const latest: { current: PrototypeLabActions | null } = { current: null }
    const actions = forwardActions(latest)
    const first = vi.fn()
    const second = vi.fn()

    expect(() => actions.back()).toThrow(/before the viewer was ready/)

    latest.current = { back: first } as unknown as PrototypeLabActions
    const back = actions.back
    back()
    latest.current = { back: second } as unknown as PrototypeLabActions
    back()

    expect(first).toHaveBeenCalledTimes(1)
    expect(second).toHaveBeenCalledTimes(1)
  })
})
