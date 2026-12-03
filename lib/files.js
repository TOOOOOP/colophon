/**
 * Filesystem helpers: atomic JSON writes (crash-safe), JSONL appends and the
 * Colophon data directory layout.
 * @module dsh-colophon/lib/files
 */

import { mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { appendFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

/**
 * The Harness home directory (same default the rest of DSH uses).
 * @param {NodeJS.ProcessEnv} [env] environment to read.
 * @returns {string}
 */
export function dshHome(env = process.env) {
  return env.DSH_HOME && env.DSH_HOME !== '' ? env.DSH_HOME : join(homedir(), '.dsh')
}

/**
 * Colophon's data root: `<DSH_HOME>/storages/colophon`.
 * @param {NodeJS.ProcessEnv} [env] environment to read.
 * @returns {string}
 */
export function dataRoot(env = process.env) {
  return join(dshHome(env), 'storages', 'colophon')
}

/**
 * Read and parse a JSON file, returning `fallback` when it is missing or torn.
 * @template T
 * @param {string} file absolute path.
 * @param {T} fallback value used when the file cannot be read.
 * @returns {Promise<T>}
 */
export async function readJson(file, fallback) {
  try {
    const text = await readFile(file, 'utf8')
    return /** @type {T} */ (JSON.parse(text))
  } catch {
    return fallback
  }
}

/**
 * Write JSON atomically (tmp file in the same directory, then rename).
 * @param {string} file absolute path.
 * @param {unknown} value JSON-serializable value.
 * @returns {Promise<void>}
 */
export async function writeJson(file, value) {
  await mkdir(dirname(file), { recursive: true })
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`
  await writeFile(tmp, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
  await rename(tmp, file)
}

/**
 * Synchronous atomic write, for the synchronous `process.on('exit')` path.
 * @param {string} file absolute path.
 * @param {unknown} value JSON-serializable value.
 */
export function writeJsonSync(file, value) {
  mkdirSync(dirname(file), { recursive: true })
  const tmp = `${file}.tmp-${process.pid}`
  writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
  renameSync(tmp, file)
}

/**
 * Append one JSON line.
 * @param {string} file absolute path.
 * @param {unknown} value JSON-serializable value.
 * @returns {Promise<void>}
 */
export async function appendJsonl(file, value) {
  await mkdir(dirname(file), { recursive: true })
  await appendFile(file, `${JSON.stringify(value)}\n`, 'utf8')
}

/**
 * Read a JSONL file, skipping torn or malformed lines.
 * @param {string} file absolute path.
 * @returns {Promise<Record<string, unknown>[]>}
 */
export async function readJsonl(file) {
  try {
    const text = await readFile(file, 'utf8')
    const rows = []
    for (const line of text.split('\n')) {
      if (line.trim() === '') continue
      try {
        const row = JSON.parse(line)
        if (row && typeof row === 'object') rows.push(row)
      } catch {
        // torn tail from a crash — ignore the line
      }
    }
    return rows
  } catch {
    return []
  }
}

/**
 * Ensure a directory exists.
 * @param {string} dir absolute path.
 * @returns {Promise<void>}
 */
export async function ensureDir(dir) {
  await mkdir(dir, { recursive: true })
}
