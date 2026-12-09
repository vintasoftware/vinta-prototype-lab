import { render, renderHook, waitFor } from '@testing-library/react'
import { useLayoutEffect, useRef } from 'react'
import { describe, expect, it } from 'vitest'
import { OVERLAY_ATTRIBUTE } from '../lib/component-tree'
import { useComponentTree } from './use-component-tree'

function frame(): HTMLDivElement {
  const element = document.createElement('div')
  element.innerHTML = '<button data-slot="button">Book</button>'
  document.body.append(element)
  return element
}

const settle = () => new Promise(resolve => setTimeout(resolve, 50))

describe('useComponentTree', () => {
  it('reads the tree again when the screen changes', async () => {
    const element = frame()
    const ref = { current: element }
    const { result } = renderHook(() => useComponentTree(ref, 'home'))
    const first = result.current

    element.insertAdjacentHTML('beforeend', '<span data-slot="badge">2</span>')

    await waitFor(() => expect(result.current).not.toBe(first))
    expect(result.current.roots.map(node => node.label)).toEqual(['Button', 'Badge'])
    element.remove()
  })

  it("leaves the tree alone when only the viewer's overlays change, so a hover it drew is kept", async () => {
    const element = frame()
    const ref = { current: element }
    const { result } = renderHook(() => useComponentTree(ref, 'home'))
    await settle()
    const first = result.current

    const overlay = document.createElement('div')
    overlay.setAttribute(OVERLAY_ATTRIBUTE, '')
    element.append(overlay)
    overlay.innerHTML = '<div class="outline"></div>'
    overlay.remove()
    await settle()

    expect(result.current).toBe(first)
    element.remove()
  })

  it('stops rendering the screen when a render redraws only elements that are not rows, as a chart does', async () => {
    let renders = 0
    function Chart() {
      const drawing = useRef<HTMLDivElement>(null)
      useLayoutEffect(() => {
        if (drawing.current) {
          drawing.current.innerHTML = '<svg><g></g></svg>'
        }
      })
      return <div ref={drawing} />
    }
    function Stage() {
      renders++
      const stage = useRef<HTMLDivElement>(null)
      useComponentTree(stage, 'home')
      return (
        <div ref={stage}>
          <button data-slot='button' type='button'>
            Book
          </button>
          <Chart />
        </div>
      )
    }

    const { unmount } = render(<Stage />)
    await settle()
    const settled = renders
    await settle()

    expect(renders).toBe(settled)
    unmount()
  })

  it("reads the tree again when a row's element is replaced, so outlines measure the element on screen", async () => {
    const element = frame()
    const ref = { current: element }
    const { result } = renderHook(() => useComponentTree(ref, 'home'))
    await settle()
    const first = result.current

    element.innerHTML = '<button data-slot="button">Book</button>'

    await waitFor(() => expect(result.current).not.toBe(first))
    expect(result.current.elementByPath.get('0')).toBe(element.firstElementChild)
    element.remove()
  })
})
