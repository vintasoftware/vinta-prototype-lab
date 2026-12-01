// @vitest-environment node
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { findPackageDir, packageWatch, SETTLE_MS } from './package-watch'

const UI_DIR = '/repo/node_modules/@acme/ui'

interface Setup {
  /** What Vite pre-bundled, by import id. */
  prebundled?: string[]
  /** Where each package is installed; leave one out to make it missing. */
  installed?: Record<string, string>
}

/** The plugin over a fake dev server, with every change it reacts to recorded. */
function serve(names: string[], { prebundled = [], installed = { '@acme/ui': UI_DIR } }: Setup = {}) {
  const changes = new Map<string, (file: string) => void>()
  const closed: string[] = []
  const plugin = packageWatch('/repo', names, {
    findPackage: (_root, name) => installed[name],
    watchFolder: (dir, onChange) => {
      changes.set(dir, onChange)
      return { close: () => closed.push(dir) }
    },
  })
  let onClose: (() => void) | undefined
  const server = {
    config: { logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } },
    environments: {
      client: {
        depsOptimizer: {
          metadata: { optimized: Object.fromEntries(prebundled.map(id => [id, {}])), discovered: {} },
        },
      },
    },
    restart: vi.fn(() => Promise.resolve()),
    httpServer: {
      once: (_event: string, listener: () => void) => {
        onClose = listener
      },
    },
  }
  ;(plugin.configureServer as (server: unknown) => void)(server)

  const change = (file: string) => {
    const dir = [...changes.keys()].find(candidate => file.startsWith(candidate))
    if (dir === undefined) {
      throw new Error(`nothing watches ${file}`)
    }
    changes.get(dir)?.(file)
  }
  return {
    server,
    change,
    watched: () => [...changes.keys()],
    closed,
    restarts: () => server.restart.mock.calls.length,
    closeServer: () => onClose?.(),
  }
}

describe('packageWatch', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('watches nothing when no package is named', () => {
    expect(serve([]).watched()).toEqual([])
  })

  it('watches where each named package is installed', () => {
    expect(serve(['@acme/ui']).watched()).toEqual([UI_DIR])
  })

  it('warns about a package that is not installed, and watches the rest', () => {
    const { server, watched } = serve(['@acme/ui', 'missing'])

    expect(watched()).toEqual([UI_DIR])
    expect(server.config.logger.warn).toHaveBeenCalledWith(expect.stringContaining('"missing"'), expect.anything())
  })

  it('bundles an installed package again once for a burst of changes, so the browser gets fresh files', () => {
    const { server, change, restarts, closed } = serve(['@acme/ui'])

    change(`${UI_DIR}/dist/index.js`)
    change(`${UI_DIR}/dist/button.js`)
    vi.advanceTimersByTime(SETTLE_MS - 1)
    expect(restarts()).toBe(0)

    vi.advanceTimersByTime(1)
    expect(server.restart).toHaveBeenCalledWith(true)
    expect(restarts()).toBe(1)
    // The restarted server sets up its own watches.
    expect(closed).toEqual([UI_DIR])
  })

  it("ignores the package's own dependencies and git folder", () => {
    const { change, restarts } = serve(['@acme/ui'])

    change(`${UI_DIR}/node_modules/react/index.js`)
    change(`${UI_DIR}/.git/index`)
    vi.advanceTimersByTime(SETTLE_MS)

    expect(restarts()).toBe(0)
  })

  it('leaves a linked package outside node_modules to Vite, which watches it already', () => {
    const { change, restarts, server } = serve(['@acme/ui'], { installed: { '@acme/ui': '/work/ui' } })

    change('/work/ui/dist/index.js')
    vi.advanceTimersByTime(SETTLE_MS)

    expect(restarts()).toBe(0)
    expect(server.restart).not.toHaveBeenCalled()
  })

  it('still bundles a linked package again when Vite pre-bundled it', () => {
    const { change, server } = serve(['@acme/ui'], { installed: { '@acme/ui': '/work/ui' }, prebundled: ['@acme/ui'] })

    change('/work/ui/dist/index.js')
    vi.advanceTimersByTime(SETTLE_MS)

    expect(server.restart).toHaveBeenCalledWith(true)
  })

  it('stops watching when the server closes', () => {
    const { change, restarts, closed, closeServer } = serve(['@acme/ui'])

    change(`${UI_DIR}/dist/index.js`)
    closeServer()
    vi.advanceTimersByTime(SETTLE_MS)

    expect(closed).toEqual([UI_DIR])
    expect(restarts()).toBe(0)
  })
})

describe('findPackageDir', () => {
  let workspace: string

  beforeEach(async () => {
    workspace = await mkdtemp(path.join(os.tmpdir(), 'prototype-lab-watch-'))
  })

  afterEach(async () => {
    await rm(workspace, { recursive: true, force: true })
  })

  async function makePackage(dir: string) {
    await mkdir(dir, { recursive: true })
    await writeFile(path.join(dir, 'package.json'), '{}')
  }

  it("finds a package in the project's node_modules", async () => {
    await makePackage(path.join(workspace, 'node_modules', '@acme', 'ui'))

    expect(findPackageDir(workspace, '@acme/ui')).toMatch(/node_modules\/@acme\/ui$/)
  })

  it('finds a package hoisted to a folder above the project', async () => {
    const project = path.join(workspace, 'apps', 'prototypes')
    await mkdir(project, { recursive: true })
    await makePackage(path.join(workspace, 'node_modules', '@acme', 'ui'))

    expect(findPackageDir(project, '@acme/ui')).toMatch(/node_modules\/@acme\/ui$/)
  })

  it('follows a link to where the package really is', async () => {
    const real = path.join(workspace, 'packages', 'ui')
    await makePackage(real)
    await mkdir(path.join(workspace, 'node_modules', '@acme'), { recursive: true })
    await symlink(real, path.join(workspace, 'node_modules', '@acme', 'ui'))

    expect(findPackageDir(workspace, '@acme/ui')).toMatch(/packages\/ui$/)
  })

  it('finds nothing for a package that is not installed', () => {
    expect(findPackageDir(workspace, 'not-installed')).toBeUndefined()
  })
})
