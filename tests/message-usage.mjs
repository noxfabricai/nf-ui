import { fileURLToPath } from "node:url";
import ts from "typescript";

const source = fileURLToPath(new URL("../packages/ui/src/", import.meta.url));
const config = ts.getParsedCommandLineOfConfigFile(
  fileURLToPath(new URL("../packages/ui/tsconfig.json", import.meta.url)),
  { noEmit: true },
  { ...ts.sys, onUnRecoverableConfigFileDiagnostic() {} },
);

/** Message keys that no component looks up, as "Component.key". */
export function findUnusedMessages() {
  const program = ts.createProgram(config.fileNames, config.options);
  const checker = program.getTypeChecker();
  const used = new Set();
  const mark = (group, key) => {
    const type = checker.getNonNullableType(checker.getTypeAtLocation(key));
    const keys = checker.getBaseConstraintOfType(type) ?? type;
    for (const { value } of keys.isUnion() ? keys.types : [keys])
      if (typeof value === "string")
        // A spread keeps the declaration, so shared text counts for each owner.
        for (const node of group.getProperty(value)?.declarations ?? [])
          used.add(node);
  };
  const visit = (node) => {
    if (ts.isPropertyAccessExpression(node))
      for (const found of checker.getSymbolAtLocation(node.name)
        ?.declarations ?? [])
        used.add(found);
    else if (ts.isElementAccessExpression(node))
      mark(checker.getTypeAtLocation(node.expression), node.argumentExpression);
    else if (ts.isCallExpression(node)) {
      const [first, group, key] = node.arguments;
      const callee = checker.getTypeAtLocation(node.expression);
      if (callee.aliasSymbol?.name === "Translate")
        mark(callee.aliasTypeArguments[0], first);
      else if (ts.isIdentifier(node.expression) && node.expression.text === "modelError")
        mark(checker.getTypeAtLocation(group), key);
    }
    ts.forEachChild(node, visit);
  };
  for (const file of program.getSourceFiles())
    if (file.fileName.startsWith(source)) visit(file);
  const catalog = checker.getSymbolAtLocation(
    program.getSourceFile(`${source}catalog.ts`),
  );
  return checker.getExportsOfModule(catalog).flatMap((component) =>
    checker
      .getTypeOfSymbol(component)
      .getProperties()
      .filter((key) => !key.declarations.some((node) => used.has(node)))
      .map((key) => `${component.name}.${key.name}`),
  );
}
