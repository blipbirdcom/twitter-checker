import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'

// Use the project's TypeScript and React dependencies without starting Next.
const hooks = registerHooks({
  load(url, context, next) {
    if (!url.endsWith('/ResultsDisplay.tsx')) return next(url, context)
    const { outputText } = ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
      compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 }
    })
    return { shortCircuit: true, format: 'module', source: outputText }
  }
})
const { default: ResultsDisplay } = await import('../src/components/ResultsDisplay.tsx')
hooks.deregister()

function render(fields) {
  const user = { id: '42', username: 'alice', name: 'Alice', ...fields }
  return renderToStaticMarkup(createElement(ResultsDisplay, {
    results: { user, historicalNames: [], dates: {} }
  }))
}

test('zero likes and media have labels while missing counts stay hidden', () => {
  const html = render({ favouritesCount: 0, mediaCount: 0 })
  assert.match(html, /class="stat-number">0<\/span><span class="stat-label">Likes<\/span>/)
  assert.match(html, /class="stat-number">0<\/span><span class="stat-label">Media<\/span>/)
  assert.doesNotMatch(render({ favouritesCount: null }), />Likes<|>Media</)
})

test('bio markup stays text and only standalone handles link to searches', () => {
  const html = render({ bio: '<b>Hello</b> @alice_2. & a@example.com' })
  assert.match(html, /&lt;b&gt;Hello&lt;\/b&gt;/)
  assert.match(html, /href="\/\?search=alice_2"[^>]*>@alice_2<\/a>/)
  assert.match(html, /&amp; a@example\.com/)
  assert.doesNotMatch(html, /<b>|onclick=|search=example/)
})
