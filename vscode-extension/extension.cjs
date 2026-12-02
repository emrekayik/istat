const builtinFunctions = require("./builtins.cjs");


const keywords = [
  ["if", "Start a conditional block"],
  ["elseif", "Add a conditional branch"],
  ["else", "Add a fallback branch"],
  ["for", "Start a for loop"],
  ["while", "Start a while loop"],
  ["function", "Define a function"],
  ["end", "End a block"],
  ["endif", "End an if block"],
  ["endfor", "End a for loop"],
  ["endwhile", "End a while loop"],
  ["endfunction", "End a function"],
  ["break", "Exit the innermost loop"],
  ["continue", "Continue the innermost loop"]
];

function findUserSymbols(text) {
  const source = text
    .replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/%[^\r\n]*|\/\/[^\r\n]*|#[^\r\n]*/g, " ");
  const symbols = new Set();
  const assignment = /^\s*([A-Za-z_]\w*)\s*=/gm;
  const functionDeclaration =
    /^\s*function\s+([A-Za-z_]\w*)\s*=\s*([A-Za-z_]\w*)\s*\(([^)]*)\)/gm;
  const loopVariable = /^\s*for\s+([A-Za-z_]\w*)\s*=/gm;
  let match;

  while ((match = assignment.exec(source))) symbols.add(match[1]);
  while ((match = functionDeclaration.exec(source))) {
    symbols.add(match[1]);
    symbols.add(match[2]);
    for (const parameter of match[3].split(",")) {
      const name = parameter.trim();
      if (/^[A-Za-z_]\w*$/.test(name)) symbols.add(name);
    }
  }
  while ((match = loopVariable.exec(source))) symbols.add(match[1]);

  return [...symbols];
}

function activate(context) {
  const vscode = require("vscode");
  const provider = vscode.languages.registerCompletionItemProvider(
    { language: "istat" },
    createCompletionProvider(vscode)
  );

  context.subscriptions.push(provider);
  const diagnostics = vscode.languages.createDiagnosticCollection("istat");
  const update = (document) => {
    if (document.languageId !== "istat") return;
    diagnostics.set(document.uri, getSyntaxDiagnostics(document.getText()).map((issue) =>
      new vscode.Diagnostic(new vscode.Range(issue.line, issue.column, issue.line, issue.column + 1), issue.message, vscode.DiagnosticSeverity.Error)));
  };
  context.subscriptions.push(diagnostics,
    vscode.workspace.onDidOpenTextDocument(update),
    vscode.workspace.onDidChangeTextDocument((event) => update(event.document)),
    vscode.workspace.onDidCloseTextDocument((document) => diagnostics.delete(document.uri)),
    vscode.languages.registerDefinitionProvider({ language: "istat" }, {
      provideDefinition(document, position) {
        const range = document.getWordRangeAtPosition(position);
        if (!range) return;
        const found = findDefinition(document.getText(), document.getText(range));
        if (found) return new vscode.Location(document.uri, new vscode.Position(found.line, found.column));
      },
    }));
  vscode.workspace.textDocuments.forEach(update);
}

function getSyntaxDiagnostics(text) {
  try { require("./parser.cjs").parse(text); return []; }
  catch (error) {
    if (!error.location) throw error;
    return [{ message: error.message, line: error.location.start.line - 1, column: error.location.start.column - 1 }];
  }
}

function findDefinition(text, name) {
  // String/comment removal preserves columns and line positions.
  const source = text.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|\/\*[\s\S]*?\*\/|%[^\r\n]*|\/\/[^\r\n]*|#[^\r\n]*/g,
    (match) => match.replace(/[^\r\n]/g, " "));
  for (const [line, content] of source.split(/\r?\n/).entries()) {
    const fn = content.match(/^\s*function\s+\w+\s*=\s*([A-Za-z_]\w*)/);
    if (fn?.[1] === name) return { line, column: content.indexOf(name, content.indexOf("=")) };
    const pattern = /(?:^|[;,])\s*([A-Za-z_]\w*)\s*=(?!=)/g;
    for (const match of content.matchAll(pattern)) {
      if (match[1] === name) return { line, column: match.index + match[0].indexOf(name) };
    }
  }
}

function createCompletionProvider(vscode) {
  return {
    provideCompletionItems(document, position) {
      const line = document.lineAt(position.line).text;
      const prefix = line.slice(0, position.character);
      const word = prefix.match(/[A-Za-z_]\w*$/)?.[0] ?? "";
      const range = document.getWordRangeAtPosition(position) ??
        new vscode.Range(position, position);
      const hasOpeningParen = line.slice(position.character).startsWith("(");
      const suggestions = [];

      for (const [name, signature, category] of builtinFunctions) {
        const item = new vscode.CompletionItem(
          name,
          vscode.CompletionItemKind.Function
        );
        item.detail = `${signature} · ${category}`;
        item.documentation = new vscode.MarkdownString(
          `iStat built-in function: \`${signature}\``
        );
        item.range = range;
        item.insertText = new vscode.SnippetString(
          `${name}${hasOpeningParen ? "" : "($0)"}`
        );
        suggestions.push(item);
      }

      for (const [name, description] of keywords) {
        const item = new vscode.CompletionItem(
          name,
          vscode.CompletionItemKind.Keyword
        );
        item.detail = description;
        item.range = range;
        item.insertText = name;
        suggestions.push(item);
      }

      const builtins = new Set(builtinFunctions.map(([name]) => name));
      for (const name of findUserSymbols(document.getText())) {
        if (builtins.has(name) || name === "ans") continue;
        const item = new vscode.CompletionItem(
          name,
          vscode.CompletionItemKind.Variable
        );
        item.detail = "iStat variable or user-defined function";
        item.range = range;
        item.insertText = name;
        suggestions.push(item);
      }

      return suggestions.filter((item) =>
        item.label.toLowerCase().startsWith(word.toLowerCase())
      );
    }
  };
}

function deactivate() {}

module.exports = {
  activate,
  createCompletionProvider,
  deactivate,
  findUserSymbols,
  getSyntaxDiagnostics,
  findDefinition,
};
