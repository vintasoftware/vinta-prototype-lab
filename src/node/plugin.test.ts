// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer, type ViteDevServer } from 'vite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { ANNOTATIONS_ENDPOINT, CANVAS_ENDPOINT } from '../lib/source-ref'
import {
  ENTRY_URL,
  entryCode,
  indexHtml,
  inlineIntoPage,
  playerEntryCode,
  playerFile,
  prototypeLab,
  resolvePrototypesDir,
  resolveTabsFile,
} from './plugin'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const SERVER_TIMEOUT = 60_000

describe('resolvePrototypesDir', () => {
  it('defaults to a prototypes folder at the root', () => {
    expect(resolvePrototypesDir('/project')).toBe('/project/prototypes')
  })

  it('takes a prototypes folder deeper in the project', () => {
    expect(resolvePrototypesDir('/project', 'design/prototypes')).toBe('/project/design/prototypes')
  })

  it('refuses a folder with another name, since screen files are recognised by it', () => {
    expect(() => resolvePrototypesDir('/project', 'flows')).toThrow(/must be named "prototypes"/)
  })

  it('refuses a folder outside the project', () => {
    expect(() => resolvePrototypesDir('/project', '../prototypes')).toThrow(/outside the project root/)
  })
})

describe('entryCode', () => {
  it('globs every kind of file under the folder, from the root', () => {
    const code = entryCode({ root: '/project', prototypesDir: '/project/design/prototypes', css: [] })

    expect(code).toContain("import.meta.glob('/design/prototypes/**/prototype.md', { query: '?raw'")
    expect(code).toContain("import.meta.glob('/design/prototypes/**/annotations.json'")
    expect(code).toContain("import.meta.glob('/design/prototypes/**/screens/*.tsx', { eager: true })")
    expect(code).toContain("import.meta.glob('/design/prototypes/**/canvas.json'")
    expect(code).toContain('mountViewer({ docs, annotations, screens, canvases }, {})')
  })

  it('tells the viewer when the dev server is about to reload the page', () => {
    const code = entryCode({ root: '/project', prototypesDir: '/project/prototypes', css: [] })

    expect(code).toContain("import.meta.hot?.on('vite:beforeFullReload'")
    expect(code).toContain("new Event('prototype-lab:dev-reload')")
  })

  it("loads the viewer's stylesheet first and the default one when the project names none", () => {
    const code = entryCode({ root: '/project', prototypesDir: '/project/prototypes', css: [] })
    const imports = code.split('\n').filter(line => line.startsWith('import '))

    expect(imports).toEqual([
      "import 'vinta-prototype-lab/viewer.css'",
      'import "vinta-prototype-lab/default.css"',
      "import { mountViewer } from 'vinta-prototype-lab'",
    ])
  })

  it("loads the project's stylesheets after the viewer's, by their path from the root", () => {
    const code = entryCode({
      root: '/project',
      prototypesDir: '/project/prototypes',
      css: ['./src/styles.css', 'src/tokens.css'],
    })

    expect(code).toContain(
      'import \'vinta-prototype-lab/viewer.css\'\nimport "/src/styles.css"\nimport "/src/tokens.css"'
    )
    expect(code).not.toContain('default.css')
  })

  it('passes the Storybook options through', () => {
    const code = entryCode({
      root: '/project',
      prototypesDir: '/project/prototypes',
      css: [],
      storybook: { url: 'http://localhost:6100', marker: 'Design System' },
    })

    expect(code).toContain('{"storybook":{"url":"http://localhost:6100","marker":"Design System"}}')
  })

  it('passes the tour player address through', () => {
    const code = entryCode({ root: '/project', prototypesDir: '/project/prototypes', css: [], player: 'tours.html' })

    expect(code).toContain('{"player":"tours.html"}')
  })

  it('passes a turned-off viewport switcher through', () => {
    const code = entryCode({ root: '/project', prototypesDir: '/project/prototypes', css: [], viewportSwitcher: false })

    expect(code).toContain('{"viewportSwitcher":false}')
  })

  it("imports the project's tabs module and hands its default export to the viewer", () => {
    const code = entryCode({
      root: '/project',
      prototypesDir: '/project/prototypes',
      css: [],
      player: 'tours.html',
      tabsFile: '/project/design/lab.tabs.tsx',
    })

    expect(code).toContain('import tabs from "/design/lab.tabs.tsx"')
    expect(code).toContain(
      'mountViewer({ docs, annotations, screens, canvases }, { ...{"player":"tours.html"}, tabs })'
    )
  })
})

describe('resolveTabsFile', () => {
  it('finds a module inside the root', () => {
    expect(resolveTabsFile(repo, 'example/prototype-lab.tabs.tsx')).toBe(
      path.join(repo, 'example/prototype-lab.tabs.tsx')
    )
  })

  it('refuses one outside the root, or one that is not a file', () => {
    expect(() => resolveTabsFile(repo, '../tabs.tsx')).toThrow(/outside the project root/)
    expect(() => resolveTabsFile(repo, 'example/missing.tabs.tsx')).toThrow(/is not a file/)
    expect(() => resolveTabsFile(repo, 'example')).toThrow(/is not a file/)
  })
})

describe('playerFile', () => {
  it('defaults to tours.html in prototype-lab-player', () => {
    expect(playerFile('/project', undefined)).toEqual({ dir: '/project/prototype-lab-player', name: 'tours.html' })
  })

  it('takes the folder and the file name the project names', () => {
    expect(playerFile('/project', { outDir: 'public/tours', fileName: 'acme.html' })).toEqual({
      dir: '/project/public/tours',
      name: 'acme.html',
    })
  })

  it('refuses a file name with a folder in it, or one that is not a page', () => {
    expect(() => playerFile('/project', { fileName: '../acme.html' })).toThrow(/player.fileName/)
    expect(() => playerFile('/project', { fileName: 'acme.js' })).toThrow(/player.fileName/)
  })
})

describe('playerEntryCode', () => {
  it('globs the tours with the prototype files and starts the player with the project text', () => {
    const code = playerEntryCode({
      root: '/project',
      prototypesDir: '/project/prototypes',
      css: ['./src/app.css'],
      text: { client: 'Acme Health' },
    })

    expect(code).toContain('import "/src/app.css"')
    expect(code).toContain("import { mountPlayer } from 'vinta-prototype-lab'")
    expect(code).toContain("import.meta.glob('/prototypes/**/tours/*.json', { import: 'default', eager: true })")
    expect(code).toContain('mountPlayer({ docs, annotations, screens, tours }, {"text":{"client":"Acme Health"}})')
  })
})

describe('inlineIntoPage', () => {
  it('folds the script and the stylesheet into the page and renames it', () => {
    const bundle: Parameters<typeof inlineIntoPage>[0] = {
      'index.html': {
        type: 'asset',
        fileName: 'index.html',
        source:
          '<head><script type="module" crossorigin src="./assets/index-a1.js"></script><link rel="stylesheet" crossorigin href="./assets/index-b2.css"></head>',
      },
      'assets/index-a1.js': { type: 'chunk', fileName: 'assets/index-a1.js', isEntry: true, code: 'go("</script>")' },
      'assets/index-b2.css': { type: 'asset', fileName: 'assets/index-b2.css', source: 'a{color:red}' },
    }

    inlineIntoPage(bundle, 'acme-tours.html')

    expect(Object.keys(bundle)).toEqual(['index.html'])
    expect(bundle['index.html']?.fileName).toBe('acme-tours.html')
    expect(bundle['index.html']?.source).toBe(
      '<head><script type="module">go("<\\/script>")</script><style>a{color:red}</style></head>'
    )
  })
})

describe('indexHtml', () => {
  it('loads the entry and escapes the title', () => {
    const html = indexHtml('Flows <draft>')

    expect(html).toContain('<title>Flows &#60;draft&#62;</title>')
    expect(html).toContain(`<script type="module" src="${ENTRY_URL}"></script>`)
    expect(html).toContain('<div id="root"></div>')
  })
})

describe('prototypeLab', () => {
  it('adds React and Tailwind unless told not to', () => {
    const names = (plugins: ReturnType<typeof prototypeLab>) =>
      plugins.flat().map(plugin => (plugin as { name?: string } | undefined)?.name ?? '')

    const all = names(prototypeLab({ root: repo, dir: 'example/prototypes' }))
    const bare = names(prototypeLab({ root: repo, dir: 'example/prototypes', react: false, tailwind: false }))

    expect(all.some(name => name.startsWith('vite:react'))).toBe(true)
    expect(all.some(name => name.startsWith('@tailwindcss/vite'))).toBe(true)
    expect(bare).toEqual([
      'prototype-lab:viewer',
      'prototype-lab:player-single-file',
      'prototype-lab:stamp-jsx-source',
      'prototype-lab:annotations-writer',
      'prototype-lab:share-uploader',
      'prototype-lab:own-build-reload',
      'prototype-lab:package-watch',
    ])
  })
})

/**
 * The globs are all that stands between a prototype folder and the viewer. A typo in one gives no
 * error and no prototypes, so this runs a dev server over the example folder and reads what the
 * entry expands to.
 */
describe('the dev server', () => {
  let server: ViteDevServer
  let origin: string

  beforeAll(async () => {
    server = await createServer({
      root: repo,
      configFile: false,
      logLevel: 'silent',
      server: { port: 0 },
      plugins: [prototypeLab({ root: repo, dir: 'example/prototypes', tailwind: false })],
      // The package's own name, pointed at its source the way the repo's vite.config.ts does.
      resolve: {
        alias: [
          { find: /^vinta-prototype-lab$/, replacement: path.join(repo, 'src/index.ts') },
          { find: /^vinta-prototype-lab\/(viewer|default)\.css$/, replacement: path.join(repo, 'src/$1.css') },
        ],
      },
    })
    await server.listen()
    origin = server.resolvedUrls?.local[0]?.replace(/\/$/, '') ?? ''
  }, SERVER_TIMEOUT)

  // Closing waits for Vite's first dependency pre-bundle, which takes a while on a cold cache.
  afterAll(async () => {
    await server.close()
  }, SERVER_TIMEOUT)

  it('serves the viewer page at the root', async () => {
    const response = await fetch(`${origin}/`)
    const html = await response.text()

    expect(response.headers.get('content-type')).toBe('text/html')
    expect(html).toContain('<title>Prototype Lab</title>')
    expect(html).toContain(ENTRY_URL)
  })

  it('expands the entry to every file of the example prototype', async () => {
    const result = await server.transformRequest(ENTRY_URL)
    const code = result?.code ?? ''

    for (const file of [
      'prototype.md',
      'annotations.json',
      'screens/10-home.tsx',
      'screens/20-choose-time.tsx',
      'screens/20-choose-time.no-slots.tsx',
      'screens/30-review.tsx',
      'screens/40-confirmed.tsx',
    ]) {
      expect(code).toContain(`/example/prototypes/patient-booking/${file}`)
    }
  })

  it('expands the entry to prototypes inside group folders', async () => {
    const result = await server.transformRequest(ENTRY_URL)
    const code = result?.code ?? ''

    expect(code).toContain('/example/prototypes/billing/invoice-list/screens/10-invoices.tsx')
    expect(code).toContain('/example/prototypes/billing/refunds/partial-refund/prototype.md')
    expect(code).toContain('/example/prototypes/billing/refunds/partial-refund/annotations.json')
  })

  describe('and the notes files', () => {
    const notesFile = (slug: string) => path.join(repo, 'example/prototypes', slug, 'annotations.json')
    const notesUrl = (slug: string) => `/example/prototypes/${slug}/annotations.json`
    // Long enough for the watcher to have reported a write and the server to have acted on it.
    const settle = () => new Promise(resolve => setTimeout(resolve, 1_000))

    /** Runs `act` and returns the type of every message the server sent the page because of it. */
    const sentBy = async (act: () => Promise<void>) => {
      const send = vi.spyOn(server.environments.client.hot, 'send')
      try {
        await act()
        await settle()
        return send.mock.calls.map(([payload]) => (payload as { type?: string }).type)
      } finally {
        send.mockRestore()
      }
    }

    /** Puts a prototype's notes file back as it was, and waits out the reload that causes. */
    const restoring = async (slug: string, run: () => Promise<void>) => {
      const before = await readFile(notesFile(slug), 'utf8')
      try {
        // Load the page's modules first, so a change the watcher sees has somewhere to go.
        await server.transformRequest(ENTRY_URL)
        await server.transformRequest(notesUrl(slug))
        await run()
      } finally {
        await writeFile(notesFile(slug), before, 'utf8')
        await settle()
      }
    }

    const save = async (slug: string, title: string) => {
      const note = { id: 'reload-check', target: 'reload-check', title }
      const response = await fetch(`${origin}${ANNOTATIONS_ENDPOINT}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, edit: { op: 'save', note } }),
      })
      expect(response.status).toBe(200)
    }

    it(
      'saves a comment without reloading the page, and serves the saved notes afterwards',
      () =>
        restoring('patient-booking', async () => {
          expect(await sentBy(() => save('patient-booking', 'Saved without a reload'))).not.toContain('full-reload')

          const served = await server.transformRequest(notesUrl('patient-booking'))
          expect(served?.code).toContain('Saved without a reload')
        }),
      SERVER_TIMEOUT
    )

    it(
      'saves a comment on a prototype inside a group folder without reloading the page',
      () =>
        restoring('billing/refunds/partial-refund', async () => {
          const sent = await sentBy(() => save('billing/refunds/partial-refund', 'Saved in a group'))
          expect(sent).not.toContain('full-reload')
        }),
      SERVER_TIMEOUT
    )

    it(
      "saves a prototype's first comment without reloading the page, and the entry lists the new file",
      () =>
        restoring('billing/invoice-list', async () => {
          await rm(notesFile('billing/invoice-list'))
          await settle()
          expect((await server.transformRequest(ENTRY_URL))?.code).not.toContain(notesUrl('billing/invoice-list'))

          expect(await sentBy(() => save('billing/invoice-list', 'The first one'))).not.toContain('full-reload')

          expect((await server.transformRequest(ENTRY_URL))?.code).toContain(notesUrl('billing/invoice-list'))
          const served = await server.transformRequest(notesUrl('billing/invoice-list'))
          expect(served?.code).toContain('The first one')
        }),
      SERVER_TIMEOUT
    )

    it(
      'saves the canvas arrangement to canvas.json without reloading the page',
      async () => {
        const file = path.join(repo, 'example/prototypes', 'patient-booking', 'canvas.json')
        try {
          await server.transformRequest(ENTRY_URL)
          const canvas = { version: 1, sections: [{ screen: 'home', x: 0, y: 0 }] }
          const sent = await sentBy(async () => {
            const response = await fetch(`${origin}${CANVAS_ENDPOINT}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ slug: 'patient-booking', canvas }),
            })
            expect(response.status).toBe(200)
          })
          expect(sent).not.toContain('full-reload')
          expect(JSON.parse(await readFile(file, 'utf8'))).toEqual(canvas)
        } finally {
          await rm(file, { force: true })
          await settle()
        }
      },
      SERVER_TIMEOUT
    )

    it(
      'reloads the page when a notes file is edited by hand, and serves the edit',
      () =>
        restoring('patient-booking', async () => {
          const file = notesFile('patient-booking')
          const before = await readFile(file, 'utf8')
          const edit = () => writeFile(file, before.replace('One filled button per screen', 'Edited by hand'), 'utf8')

          expect(await sentBy(edit)).toContain('full-reload')

          const served = await server.transformRequest(notesUrl('patient-booking'))
          expect(served?.code).toContain('Edited by hand')
        }),
      SERVER_TIMEOUT
    )

    it(
      'reloads the page for a hand edit made after the viewer wrote the file',
      () =>
        restoring('patient-booking', async () => {
          await save('patient-booking', 'Saved first')
          await settle()
          const file = notesFile('patient-booking')
          const saved = await readFile(file, 'utf8')
          const edit = () => writeFile(file, saved.replace('Saved first', 'Then edited by hand'), 'utf8')

          expect(await sentBy(edit)).toContain('full-reload')
        }),
      SERVER_TIMEOUT
    )
  })
})

describe('the dev server and a built tour player', () => {
  let server: ViteDevServer
  let origin: string
  let outDir: string

  beforeAll(async () => {
    outDir = await mkdtemp(path.join(os.tmpdir(), 'prototype-lab-player-'))
    server = await createServer({
      root: repo,
      configFile: false,
      logLevel: 'silent',
      server: { port: 0 },
      plugins: [
        prototypeLab({
          root: repo,
          dir: 'example/prototypes',
          tailwind: false,
          player: { outDir, fileName: 'acme.html' },
        }),
      ],
      // The package's own name, pointed at its source, so the test does not need a build.
      resolve: {
        alias: [
          { find: /^vinta-prototype-lab$/, replacement: path.join(repo, 'src/index.ts') },
          { find: /^vinta-prototype-lab\/(viewer|default)\.css$/, replacement: path.join(repo, 'src/$1.css') },
        ],
      },
    })
    await server.listen()
    origin = server.resolvedUrls?.local[0]?.replace(/\/$/, '') ?? ''
  }, SERVER_TIMEOUT)

  afterAll(async () => {
    await server.close()
    await rm(outDir, { recursive: true, force: true })
  }, SERVER_TIMEOUT)

  it(
    'links the header to the player once it is built, and serves it beside the viewer',
    async () => {
      expect((await server.transformRequest(ENTRY_URL))?.code).not.toContain('"player"')
      expect((await fetch(`${origin}/acme.html`)).headers.get('content-type')).not.toBe('text/html')

      await writeFile(path.join(outDir, 'acme.html'), '<title>Acme tours</title>', 'utf8')
      await vi.waitFor(
        async () => expect((await server.transformRequest(ENTRY_URL))?.code).toContain('"player":"acme.html"'),
        { timeout: 10_000, interval: 200 }
      )

      const response = await fetch(`${origin}/acme.html`)
      expect(response.headers.get('content-type')).toBe('text/html')
      expect(await response.text()).toBe('<title>Acme tours</title>')
    },
    SERVER_TIMEOUT
  )
})
