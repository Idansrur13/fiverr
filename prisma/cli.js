import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export function isRunFromCli(moduleUrl) {
  try {
    return realpathSync(process.argv[1]) === fileURLToPath(moduleUrl)
  } catch {
    return false
  }
}
