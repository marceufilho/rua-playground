---
title: Começando
order: 1
---

# Começando com Rua

Rua é uma linguagem imperativa mínima transpilada para C. No playground você escreve Rua à esquerda
e vê o resultado à direita.

## Dois modos

- **Compilar** — gera a **AST** (árvore sintática) e o **C** correspondente.
- **Arduino** — além de AST e C, gera um `.ino` autocontido para ESP32 (exige funções `setup()` e
  `loop()` sem parâmetros). Cada saída pode ser **baixada**.

## Primeiro programa

```rua
function main():
    println("Ola, Rua");
end
```

Clique em **Compilar** e veja a AST e o C. Erros (variável não declarada, tipo incompatível, sintaxe)
aparecem sublinhados no editor, com a linha e a coluna exatas — o mesmo analisador usado pelo
compilador e pelo language server.

Veja o [Guia rápido](./quickstart) para a linguagem completa, a [Gramática](./grammar) em EBNF, e as
funções [embutidas](./builtins).
