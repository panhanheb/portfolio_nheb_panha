// Bundle src/ (and the shared validators it imports from ../../shared) into one ESM file,
// dist/index.js, with no runtime dependencies. Run by `npm run build` and before publishing.
import { build } from 'esbuild'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

await build({
  entryPoints: ['src/index.ts'],
  outfile: 'dist/index.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node18',
  tsconfig: 'tsconfig.json',
  define: { __CLI_VERSION__: JSON.stringify(pkg.version) },
  legalComments: 'none',
  logLevel: 'info',
})
