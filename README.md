# CALCE — Calculator

A responsive standard and scientific calculator built with semantic HTML5, CSS variables, and vanilla JavaScript. Expressions are evaluated by a safe recursive-descent parser (no `eval`) supporting operator precedence, parentheses, implicit multiplication, scientific functions, constants, and DEG/RAD angle modes. It includes full keyboard and numpad support, memory controls, clipboard copy, error handling, and a browser-persisted calculation history.

## Files

Keep these files together in the same folder:

- `index.html` — page structure and calculator controls
- `style.css` — dark visual system, layout, responsive behavior, and interaction states
- `script.js` — expression tokenizer/parser, scientific functions, keyboard/numpad support, history, localStorage, and clipboard copy

## Run in VS Code

1. Install and open [Visual Studio Code](https://code.visualstudio.com/).
2. Create a folder named `CALCE`.
3. Create three files inside it named exactly `index.html`, `style.css`, and `script.js`.
4. Paste the matching code into each file. Keep the files side by side; the HTML expects `style.css` and `script.js` in the same folder.
5. Save all three files.
6. Open `index.html` in a browser by right-clicking it in VS Code and choosing **Open with Default Browser**.
7. For the best development experience, install the VS Code **Live Server** extension, right-click `index.html`, and choose **Open with Live Server**. The page will reload as you save changes.

No npm install, build command, or framework is required.

## Modes

- **Scientific** (default): trig (`sin`, `cos`, `tan`), inverse trig, hyperbolic (`sinh`, `cosh`, `tanh`), `ln`, `log`, `10ˣ`, `eˣ`, `x²`, `xʸ`, `√x`, `∛x`, `ⁿ√x`, `1/x`, `|x|`, `n!`, parentheses, `π`, `e`, `ANS`, and memory (`MC`, `MR`, `M+`, `M−`).
- **Standard**: four-function keypad with percent, sign toggle, and backspace.
- **DEG / RAD**: angle unit for trig and inverse trig functions, shown in the display.

## Expressions

- Operator precedence: `+ −` → `× ÷` → `^` and `ⁿ√` (right-associative, `-2^2 = −4`) → unary `+/−` → postfix `!` and `%`.
- Implicit multiplication is supported: `2π`, `2(3+4)`, `3sin(30)`.
- Unclosed parentheses are balanced automatically when pressing `=`.
- `n ⁿ√ x` computes the nth root (example: `3ⁿ√27 = 3`); `n!` accepts integers 0–170.
- Live preview shows the result while you type; `=` commits it to history.

## Controls

- Click the on-screen keys or use the keyboard's top row or numpad (`0`–`9`, `+`, `-`, `*`, `/`, `.`). Numpad keys work with NumLock on or off.
- Type function names and constants directly (`sin(30)`, `pi`, `e`); `^`, `!`, `(`, `)`, and `%` are also available on the keyboard.
- `Enter`, `NumpadEnter`, or `=` calculates.
- `Backspace` or `Delete` deletes the last character or function token.
- `Escape` clears the calculator.
- Browser shortcuts (such as `Ctrl+C` or `Ctrl+R`) are not intercepted.
- Click any history entry to reuse its result.
- History and mode/angle preferences are stored only in the current browser using `localStorage`.

## Live Demo

Visit CALCÉ: https://anushkaa22.github.io/CodeAlpha_Calculator/
