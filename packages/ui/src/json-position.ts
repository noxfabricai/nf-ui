const token =
  /([{}[\],:])|("[^"\\\u0000-\u001f]*(?:\\(?:["\\/bfnrt]|u[\da-fA-F]{4})[^"\\\u0000-\u001f]*)*")|(?:-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/y;
/**
 * Where JSON.parse fails. Browsers do not agree on the message of its error,
 * and Chrome leaves the position out for some of them.
 */
export function jsonErrorPosition(text: string): number {
  const open: string[] = [];
  // What can come next. A closing bracket is valid after "first" and "next".
  let state: "value" | "first" | "key" | "colon" | "next" = "value";
  let at = 0;
  for (;;) {
    const end = at;
    while (" \t\n\r".includes(text[at] ?? "x")) at++;
    // Text is missing, so this is after the last character that has a meaning.
    if (at === text.length) return end;
    token.lastIndex = at;
    const match = token.exec(text);
    if (!match) return at;
    const [value, mark, string] = match;
    const parent = open[open.length - 1];
    const closes = mark === (parent === "{" ? "}" : "]") && !!parent;
    if (state === "colon") {
      if (mark !== ":") return at;
      state = "value";
    } else if (closes && (state === "first" || state === "next")) {
      open.pop();
      state = "next";
    } else if (state === "next") {
      if (mark !== "," || !parent) return at;
      state = parent === "{" ? "key" : "value";
    } else if (state === "key" || (state === "first" && parent === "{")) {
      if (!string) return at;
      state = "colon";
    } else if (mark === "{" || mark === "[") {
      open.push(mark);
      state = "first";
    } else if (mark) return at;
    else state = "next";
    at += value.length;
  }
}
/** The line and column of a character, both from one. */
export function lineAndColumn(text: string, position: number) {
  const lines = text.slice(0, position).split("\n");
  return { line: lines.length, column: lines[lines.length - 1].length + 1 };
}
