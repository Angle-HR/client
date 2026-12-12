// Props tables for build-docs.mjs. react-docgen-typescript builds a whole
// TypeScript program for every file, so build-docs runs this in worker threads,
// each with a share of the components. Each file keeps its own program, so
// union values come out in the order they always did.
import { isMainThread, parentPort, workerData } from 'node:worker_threads'

import docgen from 'react-docgen-typescript'

export function readProps(tsconfig, items) {
  const parser = docgen.withCustomConfig(tsconfig, {
    savePropValueAsString: true,
    shouldExtractLiteralValuesFromEnum: true,
    shouldRemoveUndefinedFromOptional: true,
    // Keep the component's own props; native HTML attributes are summarised
    // under the table instead of listed one by one.
    propFilter: (prop) => !prop.parent || !prop.parent.fileName.includes('node_modules'),
  })

  const props = {}
  for (const { file, name } of items) {
    const parsed = parser.parse(file).find((c) => c.displayName === name)
    if (!parsed) throw new Error(`build-docs: ${name} not found in ${file}`)
    props[name] = Object.values(parsed.props)
      .map((p) => ({
        name: p.name,
        type: p.type.raw && p.type.raw.length < 120 ? p.type.raw : p.type.name,
        values: Array.isArray(p.type.value) ? p.type.value.map((v) => v.value) : null,
        required: p.required,
        defaultValue: p.defaultValue?.value ?? null,
        description: p.description || '',
      }))
      .sort((a, b) => Number(b.required) - Number(a.required))
  }
  return props
}

if (!isMainThread) parentPort.postMessage(readProps(workerData.tsconfig, workerData.items))
