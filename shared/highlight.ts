/*
 * A small syntax highlighter for the docs site's code blocks (shared/markdown.ts, docs mode).
 * It marks comments, strings, numbers, keywords and type names with <span class="tok-...">;
 * everything is HTML-escaped, so code can never become markup. Unknown languages are only
 * escaped. One pass over the text, no regex backtracking.
 */

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

interface LangSpec {
  /** Line comment markers ("//", "#", "--"). */
  line: string[]
  /** Block comment [open, close]. */
  block?: [string, string]
  /** Quote characters that start a string. */
  strings: string[]
  /** Backslash escapes inside strings. */
  escapes: boolean
  keywords: Set<string>
  /** Keywords match whatever the case (SQL, Dockerfile). */
  caseInsensitive?: boolean
  /** Capitalized words are types (Dart, TypeScript, C++...). */
  types?: boolean
  /** "#" only starts a comment at the start of a line or after a space (shells). */
  hashNeedsSpace?: boolean
  /** Markup (HTML, Vue): only comments are marked. */
  markup?: boolean
}

const words = (s: string) => new Set(s.split(/\s+/).filter(Boolean))

const DART = words(`abstract as assert async await base break case catch class const continue covariant default
  deferred do dynamic else enum export extends extension external factory false final finally for get hide if
  implements import in interface is late library mixin new null on operator part required rethrow return sealed
  set show static super switch sync this throw true try typedef var void when while with yield`)
const TS = words(`abstract any as async await boolean break case catch class const constructor continue debugger
  declare default delete do else enum export extends false finally for from function get if implements import in
  instanceof interface keyof let new null number of private protected public readonly return satisfies set static
  string super switch this throw true try type typeof undefined unknown var void while with yield`)
const PHP = words(`abstract and array as break callable case catch class clone const continue declare default do
  echo else elseif empty enum extends false final finally fn for foreach function global if implements include
  instanceof interface isset list match namespace new null or private protected public readonly require
  require_once return self static switch throw trait true try unset use var while xor yield`)
const CPP = words(`alignas alignof auto bool break case catch char class const constexpr consteval constinit
  const_cast continue co_await co_return co_yield decltype default delete do double dynamic_cast else enum explicit
  export extern false final float for friend goto if import inline int long module mutable namespace new noexcept
  nullptr operator override private protected public reinterpret_cast requires return short signed size_t sizeof
  static static_assert static_cast std struct switch template this thread_local throw true try typedef typeid
  typename union unsigned using virtual void volatile while`)
const C_LIKE = words(`abstract as async await break case catch class const continue default do else enum export
  extends false final finally fn for func function go if impl implements import in interface let match mut new nil
  null override package private protected public return static struct super switch this throw trait true try type
  val var void when where while`)
const SQL = words(`add all alter and as asc begin between by cascade case check column commit constraint create
  cross default delete desc distinct drop else end exists explain false foreign from full function grant group
  having if ilike in index inner insert into is join key language left like limit not null offset on or order outer
  policy primary references replace returning returns revoke right rollback row security select set table then to
  transaction trigger true union unique update using values view when where with`)
const SHELL = words('cd export echo sudo source set unset alias if then else elif fi for in do done while case esac function return exit')
const POWERSHELL = words('function param if else elseif foreach for while return switch try catch finally throw')
const DOCKERFILE = words('from run cmd copy add workdir env expose entrypoint arg user volume label healthcheck as shell stopsignal onbuild')
const PYTHON = words(`and as assert async await break class continue def del elif else except false finally for from
  global if import in is lambda none nonlocal not or pass raise return true try while with yield`)
const NONE = new Set<string>()

const QUOTES = ['"', "'"]
const c = (keywords: Set<string>, extra: Partial<LangSpec> = {}): LangSpec => ({
  line: ['//'], block: ['/*', '*/'], strings: [...QUOTES, '`'], escapes: true, keywords, types: true, ...extra,
})
const hash = (keywords: Set<string>, extra: Partial<LangSpec> = {}): LangSpec => ({
  line: ['#'], strings: QUOTES, escapes: true, keywords, hashNeedsSpace: true, ...extra,
})

const LANGS: Record<string, LangSpec> = {
  dart: c(DART, { strings: QUOTES }),
  ts: c(TS), typescript: c(TS), js: c(TS), javascript: c(TS), mjs: c(TS), tsx: c(TS), jsx: c(TS),
  php: c(PHP, { line: ['//', '#'], hashNeedsSpace: false, strings: QUOTES, types: true }),
  cpp: c(CPP, { strings: QUOTES }), 'c++': c(CPP, { strings: QUOTES }), c: c(CPP, { strings: QUOTES }),
  h: c(CPP, { strings: QUOTES }), hpp: c(CPP, { strings: QUOTES }), cmake: hash(words('cmake_minimum_required project add_executable add_library target_link_libraries target_include_directories set find_package')),
  java: c(C_LIKE), kotlin: c(C_LIKE), kt: c(C_LIKE), swift: c(C_LIKE), go: c(C_LIKE), rust: c(C_LIKE), rs: c(C_LIKE),
  cs: c(C_LIKE), csharp: c(C_LIKE), gradle: c(C_LIKE), groovy: c(C_LIKE),
  sql: { line: ['--'], block: ['/*', '*/'], strings: ["'"], escapes: false, keywords: SQL, caseInsensitive: true },
  psql: { line: ['--'], block: ['/*', '*/'], strings: ["'"], escapes: false, keywords: SQL, caseInsensitive: true },
  plpgsql: { line: ['--'], block: ['/*', '*/'], strings: ["'"], escapes: false, keywords: SQL, caseInsensitive: true },
  bash: hash(SHELL, { escapes: false }), sh: hash(SHELL, { escapes: false }), shell: hash(SHELL, { escapes: false }),
  zsh: hash(SHELL, { escapes: false }), console: hash(SHELL, { escapes: false }), terminal: hash(SHELL, { escapes: false }),
  powershell: hash(POWERSHELL, { caseInsensitive: true, escapes: false }), ps1: hash(POWERSHELL, { caseInsensitive: true, escapes: false }),
  pwsh: hash(POWERSHELL, { caseInsensitive: true, escapes: false }),
  dockerfile: hash(DOCKERFILE, { caseInsensitive: true, escapes: false }), docker: hash(DOCKERFILE, { caseInsensitive: true, escapes: false }),
  yaml: hash(words('true false null yes no on off')), yml: hash(words('true false null yes no on off')),
  toml: hash(words('true false')), ini: { line: [';', '#'], strings: QUOTES, escapes: false, keywords: NONE, hashNeedsSpace: false },
  env: hash(NONE, { escapes: false }), dotenv: hash(NONE, { escapes: false }),
  python: hash(PYTHON), py: hash(PYTHON),
  json: { line: [], strings: ['"'], escapes: true, keywords: words('true false null') },
  jsonc: { line: ['//'], block: ['/*', '*/'], strings: ['"'], escapes: true, keywords: words('true false null') },
  html: { line: [], block: ['<!--', '-->'], strings: [], escapes: false, keywords: NONE, markup: true },
  xml: { line: [], block: ['<!--', '-->'], strings: [], escapes: false, keywords: NONE, markup: true },
  vue: { line: [], block: ['<!--', '-->'], strings: [], escapes: false, keywords: NONE, markup: true },
  css: { line: [], block: ['/*', '*/'], strings: QUOTES, escapes: true, keywords: NONE },
}

/** Shell-like languages get the "Terminal" frame on the docs site. */
const SHELLS = new Set(['bash', 'sh', 'shell', 'zsh', 'console', 'terminal', 'powershell', 'ps1', 'pwsh', 'cmd'])
export const isShellLanguage = (lang: string) => SHELLS.has(lang.toLowerCase())

const LABELS: Record<string, string> = {
  dart: 'Dart', ts: 'TypeScript', typescript: 'TypeScript', js: 'JavaScript', javascript: 'JavaScript', mjs: 'JavaScript',
  tsx: 'TSX', jsx: 'JSX', vue: 'Vue', php: 'PHP', cpp: 'C++', 'c++': 'C++', c: 'C', h: 'C/C++ header', hpp: 'C++ header',
  cmake: 'CMake', java: 'Java', kotlin: 'Kotlin', kt: 'Kotlin', swift: 'Swift', go: 'Go', rust: 'Rust', rs: 'Rust',
  cs: 'C#', csharp: 'C#', gradle: 'Gradle', groovy: 'Groovy', sql: 'SQL', psql: 'SQL', plpgsql: 'PL/pgSQL',
  dockerfile: 'Dockerfile', docker: 'Dockerfile', yaml: 'YAML', yml: 'YAML', toml: 'TOML', ini: 'INI', env: '.env',
  dotenv: '.env', python: 'Python', py: 'Python', json: 'JSON', jsonc: 'JSON', html: 'HTML', xml: 'XML', css: 'CSS',
  text: 'Text', txt: 'Text', diff: 'Diff', http: 'HTTP', graphql: 'GraphQL',
}

/** "ts" -> "TypeScript": the label in a code block's header. */
export const languageLabel = (lang: string) => LABELS[lang.toLowerCase()] ?? (lang || 'Code')

const span = (cls: string, text: string) => `<span class="tok-${cls}">${escapeHtml(text)}</span>`
const isWordStart = (ch: string) => /[A-Za-z_$@]/.test(ch)
const isWordChar = (ch: string) => /[\w$-]/.test(ch)

/** Code as HTML with token spans. Always safe to put inside <pre><code>. */
export const highlight = (code: string, lang: string): string => {
  const spec = LANGS[lang.toLowerCase()]
  if (!spec) return escapeHtml(code)
  let out = ''
  let plain = ''
  const flush = () => {
    if (plain) out += escapeHtml(plain)
    plain = ''
  }
  const n = code.length
  let i = 0
  while (i < n) {
    const ch = code[i]!

    const lineComment = spec.line.find(t =>
      code.startsWith(t, i) && (t !== '#' || !spec.hashNeedsSpace || i === 0 || /\s/.test(code[i - 1]!)))
    if (lineComment) {
      const end = code.indexOf('\n', i)
      const stop = end < 0 ? n : end
      flush()
      out += span('comment', code.slice(i, stop))
      i = stop
      continue
    }

    if (spec.block && code.startsWith(spec.block[0], i)) {
      const end = code.indexOf(spec.block[1], i + spec.block[0].length)
      const stop = end < 0 ? n : end + spec.block[1].length
      flush()
      out += span('comment', code.slice(i, stop))
      i = stop
      continue
    }

    if (spec.strings.includes(ch)) {
      let j = i + 1
      let closed = false
      while (j < n) {
        const cj = code[j]!
        if (cj === '\\' && spec.escapes) { j += 2; continue }
        if (cj === ch) { closed = true; j++; break }
        if (cj === '\n' && ch !== '`') break
        j++
      }
      if (closed) {
        flush()
        out += span('string', code.slice(i, j))
        i = j
        continue
      }
      // An apostrophe in a comment-less line ("don't"): plain text.
      plain += ch
      i++
      continue
    }

    if (!spec.markup && /[0-9]/.test(ch) && (i === 0 || !isWordChar(code[i - 1]!))) {
      let j = i + 1
      while (j < n && /[0-9a-fA-FxX._]/.test(code[j]!)) j++
      flush()
      out += span('number', code.slice(i, j))
      i = j
      continue
    }

    if (isWordStart(ch) && (i === 0 || !isWordChar(code[i - 1]!))) {
      let j = i + 1
      while (j < n && /[\w$]/.test(code[j]!)) j++
      const word = code.slice(i, j)
      const key = spec.caseInsensitive ? word.toLowerCase() : word
      if (spec.keywords.has(key)) {
        flush()
        out += span('keyword', word)
      } else if (word.startsWith('@') && word.length > 1 && spec.types) {
        flush()
        out += span('meta', word)
      } else if (spec.types && /^[A-Z][A-Za-z0-9_]*[a-z][A-Za-z0-9_]*$/.test(word)) {
        flush()
        out += span('type', word)
      } else {
        plain += word
      }
      i = j
      continue
    }

    plain += ch
    i++
  }
  flush()
  return out
}
