import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

/** The server's source folder. */
export const SRC = fileURLToPath(new URL('../src', import.meta.url))

const filesUnder = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? filesUnder(path.join(dir, entry.name)) : entry.name.endsWith('.ts') ? [path.join(dir, entry.name)] : []))

/** Every .ts file of the source, by its path under `SRC`, with forward slashes. */
export const sourceFiles = () => filesUnder(SRC).map((file) => path.relative(SRC, file).split(path.sep).join('/'))

/** Every string a source file (a path under `SRC`) holds: its string literals, and the literal parts of its templates. */
export function literalsOf(file: string): { line: number; text: string }[] {
  const fullPath = path.join(SRC, file)
  const source = ts.createSourceFile(fullPath, readFileSync(fullPath, 'utf8'), ts.ScriptTarget.Latest, true)
  const found: { line: number; text: string }[] = []
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      found.push({ line: source.getLineAndCharacterOfPosition(node.getStart()).line + 1, text: node.text })
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}
