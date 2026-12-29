import ts from "typescript";
import { messages } from "@noxfabric/ui/messages";

/** Attributes that people read or hear. */
const copyAttributes =
  /^(aria-(label|description|valuetext|roledescription|placeholder)|title|placeholder|alt|label|description|hint|term|choose|summary|\w+(Label|Message|Title|Text))$/;
/** Values with a fixed spelling: key names, tab IDs and format names. */
const fixedValues = new Set([
  ...["Enter", "Escape", "Tab", "Home", "End", "Backspace"],
  ...["Overview", "Payload", "Headers", "Webhooks", "Form"],
  ...["JSON", "YAML", "UTC"],
  ...Object.keys(messages),
]);
/** Errors for developers that no component shows. */
const developerErrors = new Set([
  "Use 1–10000 buckets.",
  "Invalid threshold or window.",
  "Expected a JSON tree.",
  "Select a smaller configuration section.",
]);
const hasWord = (text) =>
  /\p{L}{2,}/u.test(text) &&
  !fixedValues.has(text.trim()) &&
  !developerErrors.has(text);
const looksLikeCopy = (text) =>
  hasWord(text) && /^\p{Lu}\p{Ll}+($|[.…?!:]$|,? \S)/u.test(text);

/** Literals that an expression can turn into: branches, fallbacks and sums. */
function* results(node) {
  if (ts.isStringLiteralLike(node)) yield [node, node.text];
  else if (ts.isTemplateExpression(node)) {
    yield [node, node.head.text];
    for (const span of node.templateSpans) yield [span, span.literal.text];
  } else if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node))
    yield* results(node.expression);
  else if (ts.isConditionalExpression(node)) {
    yield* results(node.whenTrue);
    yield* results(node.whenFalse);
  } else if (
    ts.isBinaryExpression(node) &&
    /^(\+|&&|\|\||\?\?)$/.test(node.operatorToken.getText())
  ) {
    yield* results(node.left);
    yield* results(node.right);
  }
}
/** Text in a module that belongs in the message catalog. */
export function findFixedCopy(name, source) {
  const file = ts.createSourceFile(
    name,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const found = new Map();
  const report = (node, text) => {
    const { line } = file.getLineAndCharacterOfPosition(node.getStart());
    found.set(node.getStart(), `${name}:${line + 1} ${text.trim()}`);
  };
  function visit(node) {
    if (ts.isJsxText(node) && hasWord(node.text)) report(node, node.text);
    const parent = node.parent;
    const shown =
      parent &&
      (ts.isJsxExpression(node) &&
      (ts.isJsxElement(parent) || ts.isJsxFragment(parent))
        ? node.expression
        : ts.isJsxAttribute(node) && copyAttributes.test(node.name.getText())
          ? ts.isStringLiteral(node.initializer ?? file)
            ? node.initializer
            : node.initializer?.expression
          : undefined);
    if (shown)
      for (const [at, text] of results(shown))
        if (hasWord(text)) report(at, text);
    if (ts.isStringLiteralLike(node) && looksLikeCopy(node.text))
      report(node, node.text);
    ts.forEachChild(node, visit);
  }
  visit(file);
  return [...found.values()];
}
