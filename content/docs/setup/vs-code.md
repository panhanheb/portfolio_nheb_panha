---
title: VS Code
summary: Extensions per stack, shared workspace settings, format on save, launch configurations and the shortcuts worth learning first.
---

VS Code is the editor used for every stack in these docs: Flutter, Nuxt, Laravel and the Docker and
Git work around them. This page lists the extensions per stack, a workspace setup you can commit
with a project so everyone formats code the same way, and the shortcuts that save the most time.

## Extensions per stack

Install the extensions for the stacks you work in. The ID is what you search for in the Extensions
view (Ctrl+Shift+X) or pass to `code --install-extension`.

| Stack | Extension | ID |
| --- | --- | --- |
| Every project | EditorConfig for VS Code | `EditorConfig.EditorConfig` |
| Every project | GitLens | `eamodio.gitlens` |
| Flutter and Dart | Flutter (installs Dart with it) | `Dart-Code.flutter` |
| Flutter and Dart | Dart | `Dart-Code.dart-code` |
| Nuxt and Vue | Vue (Official) | `Vue.volar` |
| Nuxt and Vue | Tailwind CSS IntelliSense | `bradlc.vscode-tailwindcss` |
| Nuxt and Vue | ESLint | `dbaeumer.vscode-eslint` |
| Nuxt and Vue | Prettier | `esbenp.prettier-vscode` |
| Laravel and PHP | PHP Intelephense | `bmewburn.vscode-intelephense-client` |
| Laravel and PHP | Laravel | `laravel.vscode-laravel` |
| Docker | Container Tools | `ms-azuretools.vscode-containers` |

```bash
# Install extensions from the terminal
code --install-extension Dart-Code.flutter
code --install-extension Vue.volar
code --install-extension bradlc.vscode-tailwindcss
```

Install one formatter per language. If a project formats TypeScript with ESLint or another tool
instead of Prettier, use that and skip Prettier for the project.

:::tip
With PHP Intelephense, disable the built-in **PHP Language Features** extension (search `@builtin php`
in the Extensions view) so you don't get every suggestion twice. Leave **PHP Language Basics** enabled
for syntax highlighting.
:::

## Recommend extensions per project

Commit a `.vscode/extensions.json` file so VS Code suggests the right extensions to anyone who opens
the project. They also appear when you filter the Extensions view with `@recommended`.

```jsonc
// .vscode/extensions.json for a Nuxt project
{
  "recommendations": [
    "EditorConfig.EditorConfig",
    "Vue.volar",
    "bradlc.vscode-tailwindcss",
    "dbaeumer.vscode-eslint",
    "esbenp.prettier-vscode"
  ]
}
```

## Workspace settings

User settings apply to every folder you open. Workspace settings in `.vscode/settings.json` apply to
one project and override your user settings, so they are the right place for anything that keeps
the code consistent: the formatter, line endings and excluded folders. Keep personal choices, such
as the theme and font, in your user settings.

```jsonc
// .vscode/settings.json: shared with the team and committed
{
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": "explicit"
  },
  "files.eol": "\n",
  "files.insertFinalNewline": true,
  "files.trimTrailingWhitespace": true,

  // Nuxt, Vue and TypeScript
  "[vue]": { "editor.defaultFormatter": "esbenp.prettier-vscode" },
  "[typescript]": { "editor.defaultFormatter": "esbenp.prettier-vscode" },

  // Dart and Flutter: the settings recommended by the Dart extension
  "[dart]": {
    "editor.defaultFormatter": "Dart-Code.dart-code",
    "editor.rulers": [80],
    "editor.selectionHighlight": false,
    "editor.tabCompletion": "onlySnippets",
    "editor.wordBasedSuggestions": "off"
  },

  // PHP: Laravel projects format with Pint (see below), not on save
  "[php]": { "editor.formatOnSave": false },

  // Keep generated folders out of search results
  "search.exclude": {
    "**/.nuxt": true,
    "**/.output": true,
    "**/.dart_tool": true,
    "**/build": true,
    "**/vendor": true
  }
}
```

## Format on save

With format on save, the formatter decides style instead of a review. Run the same formatter from
the terminal and in CI, so files edited outside VS Code are checked too.

| Language | Formatter | From the terminal |
| --- | --- | --- |
| Dart | The Dart extension (`dart format`) | `dart format .` |
| TypeScript and Vue | Prettier, or the project's ESLint setup | `npx prettier --write .` |
| PHP | Laravel Pint | `./vendor/bin/pint` |
| Any file | EditorConfig: indentation, line endings, final newline | Applied by the editor |

An `.editorconfig` file at the root sets the basics for every editor, not only VS Code:

```ini
# .editorconfig
root = true

[*]
charset = utf-8
end_of_line = lf
indent_style = space
indent_size = 2
insert_final_newline = true
trim_trailing_whitespace = true

[*.php]
indent_size = 4
```

## Run and debug

Press F5 to start the app in the debugger. For Flutter, saving a file while the app runs in debug
mode triggers a hot reload. Commit a `.vscode/launch.json` when a project needs arguments, such as a
file of build-time values:

```jsonc
// .vscode/launch.json for a Flutter app
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "app (dev)",
      "request": "launch",
      "type": "dart",
      "program": "lib/main.dart",
      "args": ["--dart-define-from-file=env/dev.json"]
    }
  ]
}
```

For Nuxt and Laravel, the integrated terminal (Ctrl+Backtick) is usually enough: run `npm run dev` or
`composer run dev` there and keep it open next to the code.

## Useful shortcuts

| Action | Windows and Linux | macOS |
| --- | --- | --- |
| Command Palette | Ctrl+Shift+P | Cmd+Shift+P |
| Go to file | Ctrl+P | Cmd+P |
| Search in all files | Ctrl+Shift+F | Cmd+Shift+F |
| Go to symbol in file | Ctrl+Shift+O | Cmd+Shift+O |
| Go to definition | F12 | F12 |
| Rename symbol everywhere | F2 | F2 |
| Quick fix (imports, wrap widget) | Ctrl+. | Cmd+. |
| Select the next match | Ctrl+D | Cmd+D |
| Move a line up or down | Alt+Up / Alt+Down | Option+Up / Option+Down |
| Toggle the terminal | Ctrl+Backtick | Ctrl+Backtick |
| Format the document | Shift+Alt+F (Linux: Ctrl+Shift+I) | Shift+Option+F |

Quick fix is the one to learn first in Flutter: on a widget it offers **Wrap with widget**,
**Wrap with Padding** and **Remove this widget**, and on an unknown name it offers the import.
