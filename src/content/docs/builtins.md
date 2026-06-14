---
title: Funções embutidas
order: 4
---

# Funções embutidas

Dez funções são pré-registradas (aridade e tipo de retorno verificados), sem que a linguagem ganhe um
sistema de módulos.

## Console (alvo host)

| Função | Assinatura | C gerado |
|---|---|---|
| `print(x)` | qualquer tipo → `void` | `rua_print_{int,bool,string}` |
| `println(x)` | qualquer tipo → `void` | `rua_println_{int,bool,string}` |
| `read_line()` | → `string` | `rua_read_line` |

## Embarcadas (alvo ESP32)

| Função | Assinatura | Papel |
|---|---|---|
| `screen_clear()` | → `void` | limpa o display |
| `screen_print(x, y, s)` | `int, int, string` → `void` | texto no OLED |
| `screen_print_int(x, y, n)` | `int, int, int` → `void` | inteiro no OLED |
| `screen_update()` | → `void` | envia o buffer ao display |
| `button_pressed(pin)` | `int` → `bool` | leitura de botão |
| `millis()` | → `int` | relógio em ms |
| `delay_ms(ms)` | `int` → `void` | espera |

Programas Arduino definem `setup()` (uma vez) e `loop()` (a cada quadro), como num sketch. Selecione o
modo **Arduino** no playground para gerar o `.ino`.
