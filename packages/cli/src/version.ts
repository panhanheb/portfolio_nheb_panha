// Replaced with package.json's version by esbuild (build.mjs); "0.0.0-dev" when run from source.
declare const __CLI_VERSION__: string | undefined

export const VERSION: string = typeof __CLI_VERSION__ === 'string' ? __CLI_VERSION__ : '0.0.0-dev'
