import { readFileSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

/**
 * The thread's overlays — the long-press menu, the emoji picker, the parts
 * and word sheets, search, send-later, the forward picker, the upload bubble
 * and the link cards — keep their stylesheet, `useStylesV3`, in their own
 * files. What this holds is the part a compiler does not: the sheet reads
 * v3's tokens alone, never the old palette, and types no size.
 */
const SRC = path.resolve(__dirname, '..')

const FILES = [
  'components/MessageMenuHost.tsx',
  'components/ReactionPicker.tsx',
  'components/MessagePartsSheet.tsx',
  'components/WordLookup.tsx',
  'components/ChatSearch.tsx',
  'components/ScheduleTimeSheet.tsx',
  'components/ConversationPicker.tsx',
  'components/PendingMediaBubble.tsx',
  'components/LinkPreviewCard.tsx',
  'components/ProfileLinkCard.tsx',
] as const

function parse(file: string): ts.SourceFile {
  const full = path.join(SRC, file)
  return ts.createSourceFile(
    full,
    readFileSync(full, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
}

/** The arrow handed to `makeStyles` for the stylesheet bound to `name`. */
function factoryOf(source: ts.SourceFile, name: string): ts.ArrowFunction | undefined {
  let found: ts.ArrowFunction | undefined
  const visit = (node: ts.Node): void => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === name &&
      node.initializer &&
      ts.isCallExpression(node.initializer) &&
      node.initializer.expression.getText(source) === 'makeStyles'
    ) {
      const arg = node.initializer.arguments[0]
      if (arg && ts.isArrowFunction(arg)) found = arg
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

function tokensOf(factory: ts.ArrowFunction, source: ts.SourceFile): string[] {
  const param = factory.parameters[0]
  if (!param || !ts.isObjectBindingPattern(param.name)) return []
  return param.name.elements.map((element) => element.name.getText(source))
}

function typedSizes(factory: ts.ArrowFunction, source: ts.SourceFile): string[] {
  const found: string[] = []
  const visit = (node: ts.Node): void => {
    if (
      ts.isPropertyAssignment(node) &&
      node.name.getText(source) === 'fontSize' &&
      ts.isNumericLiteral(node.initializer)
    ) {
      found.push(node.getText(source))
    }
    ts.forEachChild(node, visit)
  }
  visit(factory.body)
  return found
}

describe('thread overlays in v3', () => {
  for (const file of FILES) {
    describe(file, () => {
      const source = parse(file)
      const redesigned = factoryOf(source, 'useStylesV3')

      it("draws v3's look from v3's tokens alone", () => {
        expect(redesigned, 'useStylesV3').toBeDefined()
        expect(tokensOf(redesigned!, source)).toEqual(['v3'])
      })

      it('types no size in the v3 sheet', () => {
        expect(typedSizes(redesigned!, source)).toEqual([])
      })
    })
  }
})
