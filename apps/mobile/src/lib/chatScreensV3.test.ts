import { readFileSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { en } from '../i18n/messages/en'

/**
 * The v3 chat pages under `src/screens/chat/`: the steps of the camera say
 * every word their flow needs, and a conversation not started yet is drawn in
 * the thread's own chrome. Read over the AST, so a comment that names a key
 * does not count.
 */
const SCREENS = path.resolve(__dirname, '../screens/chat')
const SRC = path.resolve(__dirname, '..')

function isMessageKey(value: string): boolean {
  let node: unknown = en
  for (const part of value.split('.')) {
    if (typeof node !== 'object' || node === null || !(part in node)) return false
    node = (node as Record<string, unknown>)[part]
  }
  return node !== undefined && value.includes('.')
}

interface Uses {
  keys: Set<string>
  paths: Set<string>
  roles: Set<string>
  calls: Set<string>
}

/**
 * Calls that are about drawing, not doing: the hooks every page uses for its
 * own state and styles, and the route's flag switch. Everything else the
 * current page calls — a request, a sign-out, a confirmation, an
 * invalidation, a permission prompt — must be called by its twin too, so a
 * handler that drops a step fails here, not on a device.
 */
const DRAWING_CALLS = new Set([
  'useStyles',
  'useTheme',
  'useState',
  'useCallback',
  'useEffect',
  'useMemo',
  'useRef',
  'makeStyles',
  'useLocale',
  'useT',
  't',
])

/** `api.post(…)` → `api.post`, `confirmAlert(…)` → `confirmAlert`. */
function calleeName(expression: ts.Expression, source: ts.SourceFile): string | undefined {
  if (ts.isIdentifier(expression)) return expression.text
  if (ts.isPropertyAccessExpression(expression)) {
    const target = expression.expression
    if (ts.isIdentifier(target)) return `${target.text}.${expression.name.text}`
    return expression.name.getText(source)
  }
  return undefined
}

function uses(file: string): Uses {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const found: Uses = { keys: new Set(), paths: new Set(), roles: new Set(), calls: new Set() }
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) {
      const name = calleeName(node.expression, source)
      if (name && !DRAWING_CALLS.has(name)) found.calls.add(name)
    }
    // The kit's row says `link` for itself when it leaves the app.
    if (ts.isJsxAttribute(node) && node.name.getText(source) === 'external') found.roles.add('link')
    // A header handed `onBack` draws the back button, named `common.backPlain`.
    if (ts.isJsxAttribute(node) && node.name.getText(source) === 'onBack') {
      found.keys.add('common.backPlain')
    }
    // …and calls `goBackTo` for the page that hands it `back`.
    if (ts.isJsxAttribute(node) && node.name.getText(source) === 'back') found.calls.add('goBackTo')
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const text = node.text
      const parent = node.parent
      if (ts.isJsxAttribute(parent) && parent.name.getText(source) === 'accessibilityRole') {
        found.roles.add(text)
      } else if (isMessageKey(text)) {
        found.keys.add(text)
      } else if (/^\/[a-z]/.test(text) && !text.startsWith('/(')) {
        found.paths.add(text)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

/**
 * The steps drawn as a part rather than a whole page: the route keeps every
 * handler and hands them over, so only the words of the step are checked —
 * the three ways a snap is sent, Retake and Send.
 */
const PARTS: readonly { v3: string; keys: readonly string[] }[] = [
  {
    v3: 'SnapPreviewV3.tsx',
    keys: [
      'viewOnce.modeOnce',
      'viewOnce.modeReplay',
      'viewOnce.modeKeep',
      'viewOnce.retake',
      'viewOnce.send',
    ],
  },
]

describe('v3 chat steps say their step’s words', () => {
  for (const { v3, keys } of PARTS) {
    it(`${v3} says every word of its step`, () => {
      const found = uses(path.join(SCREENS, v3))
      for (const key of keys) expect(found.keys, `key ${key}`).toContain(key)
    })
  }
})

/** The attribute names each `<tag …>` in the file is given, one set per element. */
function jsxAttributes(file: string, tag: string): Set<string>[] {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const found: Set<string>[] = []
  const visit = (node: ts.Node): void => {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      node.tagName.getText(source) === tag
    ) {
      found.push(
        new Set(
          node.attributes.properties.flatMap((attribute) =>
            ts.isJsxAttribute(attribute) ? [attribute.name.getText(source)] : [],
          ),
        ),
      )
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

/*
 * A first message is written on `chat/new`, not in a thread: the conversation
 * does not exist until it is sent. That page is replaced by the thread on the
 * send, so it must be drawn in the thread's own chrome — the band behind the
 * status bar, the v3 composer — or the band drops into place after the first
 * send.
 */
describe('a conversation not started yet opens in the v3 thread look', () => {
  const twin = path.join(SCREENS, 'NewChatScreenV3.tsx')
  const thread = path.join(SRC, 'screens/ChatScreen.tsx')

  it('draws the thread’s v3 band and composer', () => {
    const source = readFileSync(twin, 'utf8')
    expect(jsxAttributes(twin, 'ThreadHeaderV3')).toHaveLength(1)
    expect(jsxAttributes(twin, 'ComposerV3')).toHaveLength(1)
    expect(source).not.toMatch(/<PresenceLine\b/)
  })

  it('runs the band behind the status bar, as the thread it becomes does', () => {
    // The thread's own v3 band does; if that ever stops, so may this.
    expect(jsxAttributes(thread, 'ThreadHeaderV3')[0]).toContain('underStatusBar')
    expect(jsxAttributes(twin, 'ThreadHeaderV3')[0]).toContain('underStatusBar')
    expect(jsxAttributes(twin, 'Screen')[0]).toContain('underStatusBar')
    expect(jsxAttributes(twin, 'StatusBar')).toHaveLength(1)
  })
})
