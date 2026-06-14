// Monaco Monarch tokenizer for Rua syntax highlighting. Mirrors the keyword/type/operator sets of
// the compiler's TextMate grammar (lsp/client/syntaxes/rua.tmLanguage.json).

export const RUA_LANGUAGE_ID = "rua";

export const ruaLanguage = {
  defaultToken: "",
  keywords: [
    "import", "function", "let", "global", "if", "then", "else", "while", "do",
    "for", "in", "return", "and", "or", "not", "end", "verify", "extern",
  ],
  typeKeywords: ["int", "bool", "string", "void"],
  constants: ["true", "false"],
  operators: ["==", "!=", "<=", ">=", "..", "=", "+", "-", "*", "/", "<", ">"],
  tokenizer: {
    root: [
      [/\/\/.*$/, "comment"],
      [/"[^"\n]*"/, "string"],
      [/\b\d+\b/, "number"],
      [
        /[A-Za-z_][A-Za-z0-9_]*/,
        {
          cases: {
            "@keywords": "keyword",
            "@typeKeywords": "type",
            "@constants": "constant",
            "@default": "identifier",
          },
        },
      ],
      [/==|!=|<=|>=|\.\.|[-+*/=<>]/, "operator"],
      [/[()]/, "@brackets"],
      [/[,;:]/, "delimiter"],
      [/\s+/, "white"],
    ],
  },
};

export const ruaLanguageConfig = {
  comments: { lineComment: "//" },
  brackets: [["(", ")"]] as [string, string][],
  autoClosingPairs: [
    { open: "(", close: ")" },
    { open: '"', close: '"' },
  ],
  surroundingPairs: [
    { open: "(", close: ")" },
    { open: '"', close: '"' },
  ],
};
