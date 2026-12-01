import { existsSync, watch as fsWatch, realpathSync } from 'node:fs'
import path from 'node:path'
import type { Plugin, ViteDevServer } from 'vite'

/** How long a package has to stay still before the page reloads, so one rebuild is one reload. */
export const SETTLE_MS = 200

/** A watch on one folder, as `fs.watch` gives it. Tests pass their own. */
export interface FolderWatch {
  close: () => void
}

export interface PackageWatchOptions {
  /** Where a package is installed, as the project would import it. Tests pass their own. */
  findPackage?: (root: string, name: string) => string | undefined
  /** Watches a folder and everything in it, calling back with the changed file. Tests pass their own. */
  watchFolder?: (dir: string, onChange: (file: string) => void, onError: (error: Error) => void) => FolderWatch
}

interface WatchedPackage {
  name: string
  /** The package's real folder, through the symlinks a package manager installs. */
  dir: string
}

/**
 * The folder a package is installed in, looked up the way Node does: `node_modules/<name>` beside
 * the project, then beside each folder above it. The real path, so a linked package is watched where
 * its files are written.
 */
export function findPackageDir(root: string, name: string): string | undefined {
  let dir = root
  for (;;) {
    const candidate = path.join(dir, 'node_modules', name)
    if (existsSync(path.join(candidate, 'package.json'))) {
      return realpathSync(candidate)
    }
    const parent = path.dirname(dir)
    if (parent === dir) {
      return undefined
    }
    dir = parent
  }
}

function watchFolderRecursively(
  dir: string,
  onChange: (file: string) => void,
  onError: (error: Error) => void
): FolderWatch {
  const watcher = fsWatch(dir, { recursive: true }, (_event, name) => {
    onChange(name === null ? dir : path.join(dir, name.toString()))
  })
  watcher.on('error', onError)
  return watcher
}

/** Whether a file is one of the package's own, not one of its dependencies' or its git folder's. */
function isOwnFile(dir: string, file: string): boolean {
  const parts = path.relative(dir, file).split(path.sep)
  return !parts.includes('node_modules') && !parts.includes('.git')
}

/** Whether Vite serves the package from its pre-bundled copy, which a change to its files leaves stale. */
function isPrebundled(server: ViteDevServer, name: string): boolean {
  const metadata = server.environments.client?.depsOptimizer?.metadata
  if (metadata === undefined) {
    return false
  }
  const ids = [...Object.keys(metadata.optimized), ...Object.keys(metadata.discovered)]
  return ids.some(id => id === name || id.startsWith(`${name}/`))
}

function insideNodeModules(dir: string): boolean {
  return dir.split(path.sep).includes('node_modules')
}

/**
 * Reloads the page when one of the named packages changes on disk, such as a component library
 * the prototypes import while it is rebuilt beside them.
 *
 * Vite does not watch `node_modules`, and serves most packages from a copy it bundled once, so on
 * its own it never notices. Even a package it serves file by file is served under a version the
 * browser caches for good. So a change bundles the dependencies again, which restarts the server
 * with a new version, and the page reloads when it reconnects. A linked package outside
 * `node_modules` is already watched by Vite and is left to it, unless Vite bundled it too.
 */
export function packageWatch(
  root: string,
  names: readonly string[],
  { findPackage = findPackageDir, watchFolder = watchFolderRecursively }: PackageWatchOptions = {}
): Plugin {
  return {
    name: 'prototype-lab:package-watch',
    apply: 'serve',
    configureServer(server) {
      if (names.length === 0) {
        return
      }
      const { logger } = server.config
      const packages: WatchedPackage[] = []
      for (const name of names) {
        const dir = findPackage(root, name)
        if (dir === undefined) {
          logger.warn(`prototype-lab: cannot watch "${name}": it is not installed in ${root}.`, { timestamp: true })
        } else {
          packages.push({ name, dir })
        }
      }

      const watches: FolderWatch[] = []
      const changed = new Set<WatchedPackage>()
      let timer: ReturnType<typeof setTimeout> | undefined
      let closed = false

      const close = () => {
        closed = true
        clearTimeout(timer)
        for (const watch of watches) {
          watch.close()
        }
        watches.length = 0
      }

      const flush = () => {
        timer = undefined
        if (closed) {
          return
        }
        const batch = [...changed]
        changed.clear()

        // Vite watches a linked package outside node_modules itself, unless it bundled it, and reloads
        // it as it does the project's files. Anything else is served under a version the browser caches
        // for good, so a reload alone would show the old files: only bundling again gives a new one.
        const stale = batch.filter(pkg => insideNodeModules(pkg.dir) || isPrebundled(server, pkg.name))
        if (stale.length === 0) {
          return
        }
        logger.info(`prototype-lab: ${stale.map(pkg => pkg.name).join(', ')} changed; bundling again and reloading.`, {
          timestamp: true,
        })
        // The restart sets the plugins up again, and this server's watches with them. The page reloads
        // when it reconnects.
        close()
        server.restart(true).catch((error: unknown) => {
          logger.error(`prototype-lab: restarting after a package change failed: ${String(error)}`, {
            timestamp: true,
          })
        })
      }

      for (const pkg of packages) {
        try {
          watches.push(
            watchFolder(
              pkg.dir,
              file => {
                if (closed || !isOwnFile(pkg.dir, file)) {
                  return
                }
                changed.add(pkg)
                clearTimeout(timer)
                timer = setTimeout(flush, SETTLE_MS)
              },
              error =>
                logger.warn(`prototype-lab: stopped watching "${pkg.name}": ${error.message}`, { timestamp: true })
            )
          )
        } catch (error) {
          logger.warn(`prototype-lab: cannot watch "${pkg.name}": ${String(error)}`, { timestamp: true })
        }
      }

      server.httpServer?.once('close', close)
    },
  }
}
