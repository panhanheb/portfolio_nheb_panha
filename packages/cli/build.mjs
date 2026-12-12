// Bundle src/ (and the shared validators it imports from ../../shared) into one ESM file,
// dist/index.js, with no runtime dependencies. Run by `npm run build` and before publishing.
// The live view's page (src/live/client.ts and style.css) is bundled first and inlined as
// two strings, so `add --live` needs no other files.
import { build, transform } from 'esbuild'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

const client = await build({
  entryPoints: ['src/live/client.ts'],
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: ['chrome111', 'firefox113', 'safari16'],
  tsconfig: 'tsconfig.json',
  minify: true,
  legalComments: 'none',
})
const css = await transform(readFileSync(new URL('./src/live/style.css', import.meta.url), 'utf8'), {
  loader: 'css',
  minify: true,
  target: ['chrome111', 'firefox113', 'safari16'],
})

await build({
  entryPoints: ['src/index.ts'],
  outfile: 'dist/index.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node18',
  tsconfig: 'tsconfig.json',
  define: {
    __CLI_VERSION__: JSON.stringify(pkg.version),
    __LIVE_JS__: JSON.stringify(client.outputFiles[0].text),
    __LIVE_CSS__: JSON.stringify(css.code),
  },
  legalComments: 'none',
  logLevel: 'info',
})
