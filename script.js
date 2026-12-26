(() => {
  "use strict";

  const STORAGE_KEY = "calce-history-v1";
  const SETTINGS_KEY = "calce-settings-v2";
  const resultDisplay = document.querySelector("#resultDisplay");
  const expressionDisplay = document.querySelector("#expressionDisplay");
  const memoryLabel = document.querySelector("#memoryLabel");
  const memoryBadge = document.querySelector("#memoryBadge");
  const keypad = document.querySelector("#keypad");
  const scientificDeck = document.querySelector("#scientificDeck");
  const modeSwitch = document.querySelector("#modeSwitch");
  const angleToggle = document.querySelector("#angleToggle");
  const calculatorTitle = document.querySelector("#calculator-title");
  const historyList = document.querySelector("#historyList");
  const emptyState = document.querySelector("#emptyState");
  const historyCount = document.querySelector("#historyCount");
  const clearHistoryButton = document.querySelector("#clearHistory");
  const copyButton = document.querySelector("#copyButton");
  const toast = document.querySelector("#toast");

  class CalcError extends Error {}

  let expression = "";
  let lastResult = "0";
  let committedExpression = "";
  let angleMode = "DEG";
  let mode = "scientific";
  let memory = 0;
  let errorState = false;
  let errorMessage = "";
  let justCalculated = false;
  let history = readHistory();
  let toastTimer;

  const numpadKeys = {
    Numpad0: "0", Numpad1: "1", Numpad2: "2", Numpad3: "3", Numpad4: "4",
    Numpad5: "5", Numpad6: "6", Numpad7: "7", Numpad8: "8", Numpad9: "9",
    NumpadDecimal: ".", NumpadAdd: "+", NumpadSubtract: "-",
    NumpadMultiply: "*", NumpadDivide: "/"
  };

  function readHistory() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(0, 20)));
    } catch {}
  }

  function readSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY));
      if (saved && typeof saved === "object") {
        if (saved.mode === "standard" || saved.mode === "scientific") mode = saved.mode;
        if (saved.angleMode === "DEG" || saved.angleMode === "RAD") angleMode = saved.angleMode;
      }
    } catch {}
  }

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ mode, angleMode }));
    } catch {}
  }

  function formatNumber(value) {
    if (!Number.isFinite(value)) return "Error";
    if (Math.abs(value) < 1e-12) return "0";
    if (Math.abs(value) >= 1e15) return String(Number(value.toPrecision(12)));
    const rounded = Math.round((value + Number.EPSILON) * 1e10) / 1e10;
    return String(rounded === 0 ? 0 : rounded);
  }

  function displayNumber(value) {
    if (value === "Error") return value;
    if (value.includes("e")) return value.replace("e+", "e").replace("e-", "e−");
    const [integer, decimal] = value.split(".");
    const sign = integer.startsWith("-") ? "-" : "";
    const unsigned = sign ? integer.slice(1) : integer;
    const grouped = Number(unsigned || 0).toLocaleString("en-US", { useGrouping: true });
    return `${sign}${grouped}${decimal !== undefined ? `.${decimal}` : ""}`;
  }

  function prettyExpression(value) {
    return value
      .replace(/sqrt\(/g, "√(")
      .replace(/cbrt\(/g, "∛(")
      .replace(/asin\(/g, "sin⁻¹(")
      .replace(/acos\(/g, "cos⁻¹(")
      .replace(/atan\(/g, "tan⁻¹(")
      .replace(/\*/g, " × ")
      .replace(/\//g, " ÷ ")
      .replace(/\+/g, " + ")
      .replace(/-/g, " − ")
      .replace(/\^/g, "^")
      .replace(/ⁿ√/g, " ⁿ√ ");
  }

  function toRadians(value) {
    return angleMode === "DEG" ? (value * Math.PI) / 180 : value;
  }

  function fromRadians(value) {
    return angleMode === "DEG" ? (value * 180) / Math.PI : value;
  }

  function factorial(value) {
    if (!Number.isInteger(value) || value < 0 || value > 170) {
      throw new CalcError("Factorial needs an integer 0–170");
    }
    let result = 1;
    for (let i = 2; i <= value; i++) result *= i;
    return result;
  }

  function power(base, exponent) {
    if (base === 0 && exponent < 0) throw new CalcError("Cannot divide by zero");
    const result = Math.pow(base, exponent);
    if (Number.isNaN(result) || !Number.isFinite(result)) throw new CalcError("Input outside domain");
    return result;
  }

  function nthRoot(degree, value) {
    if (degree === 0) throw new CalcError("Root degree cannot be zero");
    if (value < 0) {
      if (Number.isInteger(degree) && Math.abs(degree % 2) === 1) {
        return -Math.pow(-value, 1 / degree);
      }
      throw new CalcError("Input outside domain");
    }
    const result = Math.pow(value, 1 / degree);
    if (!Number.isFinite(result)) throw new CalcError("Result is too large");
    return result;
  }

  const functions = {
    sin: (x) => Math.sin(toRadians(x)),
    cos: (x) => Math.cos(toRadians(x)),
    tan: (x) => {
      const radians = toRadians(x);
      if (Math.abs(Math.cos(radians)) < 1e-12) throw new CalcError("Undefined for this angle");
      return Math.tan(radians);
    },
    asin: (x) => {
      if (Math.abs(x) > 1) throw new CalcError("Input outside domain");
      return fromRadians(Math.asin(x));
    },
    acos: (x) => {
      if (Math.abs(x) > 1) throw new CalcError("Input outside domain");
      return fromRadians(Math.acos(x));
    },
    atan: (x) => fromRadians(Math.atan(x)),
    sinh: Math.sinh,
    cosh: Math.cosh,
    tanh: Math.tanh,
    ln: (x) => {
      if (x <= 0) throw new CalcError("Input outside domain");
      return Math.log(x);
    },
    log: (x) => {
      if (x <= 0) throw new CalcError("Input outside domain");
      return Math.log10(x);
    },
    sqrt: (x) => {
      if (x < 0) throw new CalcError("Input outside domain");
      return Math.sqrt(x);
    },
    cbrt: Math.cbrt,
    abs: Math.abs
  };

  function tokenize(input) {
    const tokens = [];
    let i = 0;
    while (i < input.length) {
      const char = input[i];
      if (/\s/.test(char)) { i++; continue; }
      if (/[0-9.]/.test(char)) {
        const start = i;
        let dots = 0;
        while (i < input.length && (/[0-9]/.test(input[i]) || input[i] === ".")) {
          if (input[i] === ".") dots++;
          i++;
        }
        const raw = input.slice(start, i);
        if (dots > 1 || raw === ".") throw new CalcError("Invalid number");
        tokens.push({ type: "number", value: Number(raw) });
        continue;
      }
      if (/[a-zπ]/i.test(char)) {
        const start = i;
        while (i < input.length && /[a-zπ]/i.test(input[i])) i++;
        const word = input.slice(start, i).toLowerCase();
        if (functions[word]) tokens.push({ type: "func", value: word });
        else if (word === "pi" || word === "π") tokens.push({ type: "constant", value: Math.PI });
        else if (word === "e") tokens.push({ type: "constant", value: Math.E });
        else throw new CalcError(`Unknown identifier "${input.slice(start, i)}"`);
        continue;
      }
      if (input.startsWith("ⁿ√", i)) {
        tokens.push({ type: "op", value: "nroot" });
        i += 2;
        continue;
      }
      const symbols = {
        "+": "+", "-": "-", "−": "-", "*": "*", "×": "*",
        "/": "/", "÷": "/", "^": "^", "(": "(", ")": ")", "!": "!", "%": "%"
      };
      const value = symbols[char];
      if (value) {
        const type = value === "(" ? "lparen"
          : value === ")" ? "rparen"
          : value === "!" || value === "%" ? "postfix" : "op";
        tokens.push({ type, value });
        i++;
        continue;
      }
      throw new CalcError(`Unexpected character "${char}"`);
    }
    return tokens;
  }

  function startsPrimary(token) {
    return Boolean(token && (token.type === "number" || token.type === "constant" || token.type === "func" || token.type === "lparen"));
  }

  class Parser {
    constructor(tokens) {
      this.tokens = tokens;
      this.pos = 0;
    }

    peek() {
      return this.tokens[this.pos];
    }

    take() {
      return this.tokens[this.pos++];
    }

    parse() {
      if (!this.tokens.length) throw new CalcError("Empty expression");
      const value = this.parseAddSub();
      if (this.pos < this.tokens.length) throw new CalcError("Invalid syntax");
      return value;
    }

    parseAddSub() {
      let left = this.parseMulDiv();
      while (this.peek() && this.peek().type === "op" && (this.peek().value === "+" || this.peek().value === "-")) {
        const operator = this.take().value;
        const right = this.parseMulDiv();
        left = operator === "+" ? left + right : left - right;
      }
      return left;
    }

    parseMulDiv() {
      let left = this.parseUnary();
      while (true) {
        const token = this.peek();
        if (token && token.type === "op" && (token.value === "*" || token.value === "/")) {
          this.take();
          const right = this.parseUnary();
          if (token.value === "/" && right === 0) throw new CalcError("Cannot divide by zero");
          left = token.value === "*" ? left * right : left / right;
        } else if (startsPrimary(token)) {
          left *= this.parseUnary();
        } else {
          break;
        }
      }
      return left;
    }

    parseUnary() {
      const token = this.peek();
      if (token && token.type === "op" && (token.value === "+" || token.value === "-")) {
        this.take();
        const value = this.parseUnary();
        return token.value === "-" ? -value : value;
      }
      return this.parsePower();
    }

    parsePower() {
      const base = this.parsePostfix();
      const token = this.peek();
      if (token && token.type === "op" && (token.value === "^" || token.value === "nroot")) {
        this.take();
        const right = this.parsePower();
        return token.value === "^" ? power(base, right) : nthRoot(base, right);
      }
      return base;
    }

    parsePostfix() {
      let value = this.parsePrimary();
      while (this.peek() && this.peek().type === "postfix") {
        const operator = this.take().value;
        if (operator === "!") value = factorial(value);
        else value /= 100;
      }
      return value;
    }

    parsePrimary() {
      const token = this.take();
      if (!token) throw new CalcError("Invalid syntax");
      if (token.type === "number" || token.type === "constant") return token.value;
      if (token.type === "lparen") {
        const value = this.parseAddSub();
        if (!this.peek() || this.peek().type !== "rparen") throw new CalcError("Missing closing parenthesis");
        this.take();
        return value;
      }
      if (token.type === "func") {
        if (!this.peek() || this.peek().type !== "lparen") throw new CalcError(`Missing ( after ${token.value}`);
        this.take();
        const value = this.parseAddSub();
        if (!this.peek() || this.peek().type !== "rparen") throw new CalcError("Missing closing parenthesis");
        this.take();
        return functions[token.value](value);
      }
      throw new CalcError("Invalid syntax");
    }
  }

  function evaluate(raw) {
    try {
      let open = 0;
      for (const char of raw) {
        if (char === "(") open++;
        else if (char === ")") open--;
      }
      const balanced = open > 0 ? raw + ")".repeat(open) : raw;
      const value = new Parser(tokenize(balanced)).parse();
      if (!Number.isFinite(value)) throw new CalcError("Result is too large");
      return { ok: true, value };
    } catch (error) {
      return { ok: false, error: error instanceof CalcError ? error.message : "Invalid expression" };
    }
  }

  function render() {
    if (errorState) {
      resultDisplay.textContent = "Error";
      expressionDisplay.textContent = errorMessage;
      memoryLabel.textContent = "Check input";
    } else {
      const preview = expression ? evaluate(expression) : null;
      resultDisplay.textContent = displayNumber(preview && preview.ok ? formatNumber(preview.value) : lastResult);
      expressionDisplay.textContent = justCalculated
        ? committedExpression || "\u00a0"
        : expression ? prettyExpression(expression) : "\u00a0";
      memoryLabel.textContent = justCalculated ? "Saved to history" : "Ready";
    }
    memoryBadge.hidden = memory === 0;
  }

  function setError(message) {
    errorState = true;
    errorMessage = message;
    expression = "";
    committedExpression = "";
    lastResult = "0";
    justCalculated = false;
    render();
    showToast(message);
  }

  function isContinuation(text) {
    return /^[+−\-*×/÷^ⁿ√)]/.test(text);
  }

  function endsWithValue() {
    return /[\d)πe%!]$/.test(expression);
  }

  function insertText(text) {
    if (errorState) {
      errorState = false;
      errorMessage = "";
      expression = "";
    }
    if (justCalculated && !isContinuation(text)) expression = "";
    justCalculated = false;
    expression += text;
    render();
  }

  function appendPostfix(text) {
    insertText(endsWithValue() ? text : `${lastResult}${text}`);
  }

  function calculateResult() {
    const source = expression || lastResult;
    const result = evaluate(source);
    if (!result.ok) return setError(result.error);
    const formatted = formatNumber(result.value);
    addHistory(prettyExpression(source), formatted);
    committedExpression = prettyExpression(source);
    lastResult = formatted;
    expression = formatted;
    justCalculated = true;
    errorState = false;
    errorMessage = "";
    render();
  }

  function clearAll() {
    expression = "";
    lastResult = "0";
    committedExpression = "";
    errorState = false;
    errorMessage = "";
    justCalculated = false;
    render();
  }

  function deleteLast() {
    if (errorState) return clearAll();
    if (justCalculated) {
      expression = "";
      justCalculated = false;
      return render();
    }
    const functionMatch = expression.match(/(?:asin|acos|atan|sinh|cosh|tanh|sqrt|cbrt|sin|cos|tan|ln|log|abs)\($/i);
    if (functionMatch) expression = expression.slice(0, -functionMatch[0].length);
    else if (expression.endsWith("ⁿ√")) expression = expression.slice(0, -2);
    else expression = expression.slice(0, -1);
    render();
  }

  function toggleSign() {
    if (errorState) return clearAll();
    if (justCalculated) {
      expression = "";
      justCalculated = false;
    }
    const match = expression.match(/^(-?)((?:\d+(?:\.\d*)?|\.\d+|π|e))$/);
    if (match) {
      const prefix = expression.slice(0, match.index);
      const prefixEndsWithOp = prefix === "" || /[+\-−*×/÷^(ⁿ]$/.test(prefix);
      if (!prefixEndsWithOp) return;
      expression = match[1] === "-" && prefixEndsWithOp
        ? prefix + match[2]
        : prefix + "-" + match[2];
    } else if (expression === "" || /[+\-−*×/÷^(ⁿ]$/.test(expression)) {
      expression = expression.endsWith("-") ? expression.slice(0, -1) : expression + "-";
    }
    render();
  }

  function appendPercent() {
    if (errorState) return;
    if (justCalculated) {
      expression = lastResult;
      justCalculated = false;
    }
    if (endsWithValue()) insertText("%");
  }

  function handleMemoryAction(action) {
    if (action === "memory-clear") {
      memory = 0;
      showToast("Memory cleared");
    } else if (action === "memory-recall") {
      const value = formatNumber(memory);
      insertText(value.startsWith("-") ? `(${value})` : value);
    } else if (action === "memory-add" || action === "memory-subtract") {
      const result = evaluate(justCalculated || !expression ? lastResult : expression);
      if (!result.ok) return showToast(result.error);
      memory = action === "memory-add" ? memory + result.value : memory - result.value;
      showToast("Memory updated");
    }
    render();
  }

  function handleButton(button, fromPointer) {
    if (fromPointer) button.blur();
    const { value, action, insert } = button.dataset;
    if (insert !== undefined) insertText(insert);
    else if (value && /^\d$/.test(value)) insertText(value);
    else if (value && ["+", "-", "*", "/"].includes(value)) insertText(value);
    else if (action === "decimal") insertText(".");
    else if (action === "equals") calculateResult();
    else if (action === "clear") clearAll();
    else if (action === "delete") deleteLast();
    else if (action === "toggle-sign") toggleSign();
    else if (action === "percent") appendPercent();
    else if (action === "square") appendPostfix("^2");
    else if (action === "reciprocal") appendPostfix("^-1");
    else if (action === "factorial") appendPostfix("!");
    else if (action === "power") appendPostfix("^");
    else if (action === "nroot") insertText(endsWithValue() ? "ⁿ√" : "2ⁿ√");
    else if (action === "ans") insertText(lastResult.startsWith("-") ? `(${lastResult})` : lastResult);
    else if (action && action.startsWith("memory-")) handleMemoryAction(action);
  }

  function addHistory(expressionText, result) {
    history.unshift({ expression: expressionText, result, date: new Date().toISOString() });
    history = history.slice(0, 20);
    saveHistory();
    renderHistory();
  }

  function renderHistory() {
    historyCount.textContent = `${history.length} ${history.length === 1 ? "calculation" : "calculations"}`;
    historyList.querySelectorAll(".history-entry").forEach((entry) => entry.remove());
    emptyState.hidden = history.length > 0;
    history.forEach((item) => {
      const entry = document.createElement("button");
      entry.className = "history-entry";
      entry.type = "button";
      entry.innerHTML = `<span class="history-expression">${escapeHTML(item.expression)}</span><strong class="history-result">${escapeHTML(displayNumber(item.result))}</strong><span class="history-date">${formatDate(item.date)} · Click to reuse result</span>`;
      entry.addEventListener("click", () => {
        expression = item.result;
        lastResult = item.result;
        committedExpression = "";
        errorState = false;
        errorMessage = "";
        justCalculated = false;
        render();
        showToast("Result loaded into the calculator");
      });
      historyList.appendChild(entry);
    });
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[character]));
  }

  function formatDate(date) {
    const parsed = new Date(date);
    return Number.isNaN(parsed.getTime()) ? "Just now" : parsed.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
  }

  async function copyResult() {
    if (errorState) return showToast("There is no result to copy");
    try {
      await navigator.clipboard.writeText(lastResult);
      showToast("Result copied to clipboard");
    } catch {
      showToast("Copy is unavailable in this browser");
    }
  }

  function applyMode(nextMode) {
    mode = nextMode;
    modeSwitch.querySelectorAll("[data-mode]").forEach((button) => {
      const active = button.dataset.mode === mode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    scientificDeck.hidden = mode !== "scientific";
    calculatorTitle.textContent = mode === "scientific" ? "Scientific Calculator" : "Standard Calculator";
    saveSettings();
  }

  function applyAngleMode(nextAngle) {
    angleMode = nextAngle;
    angleToggle.querySelectorAll("[data-angle]").forEach((button) => {
      const active = button.dataset.angle === angleMode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    saveSettings();
    render();
  }

  [keypad, scientificDeck].forEach((deck) => {
    deck.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (button) handleButton(button, event.detail > 0);
    });
  });

  function handleKeyboardInput(key, code) {
    const numpadValue = numpadKeys[code];
    if (numpadValue && /^\d$/.test(numpadValue)) insertText(numpadValue);
    else if (numpadValue === ".") insertText(".");
    else if (numpadValue) insertText(numpadValue);
    else if (/^\d$/.test(key)) insertText(key);
    else if (key === "." || key === ",") insertText(".");
    else if (["+", "-", "*", "/", "^", "!", "(", ")", "%", "π"].includes(key)) {
      if (key === "%") appendPercent();
      else insertText(key);
    } else if (/^[a-z]$/i.test(key)) insertText(key.toLowerCase());
    else if (key === "Enter" || key === "=" || code === "NumpadEnter") calculateResult();
    else if (key === "Backspace" || key === "Delete") deleteLast();
    else if (key === "Escape") clearAll();
    else return false;
    return true;
  }

  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const active = document.activeElement;
    const isControlButton = active && active.tagName === "BUTTON" && !active.closest("#keypad, #scientificDeck");
    if (isControlButton && (event.key === "Enter" || event.key === " ")) return;
    if (!handleKeyboardInput(event.key, event.code)) return;
    if (active && active.closest && active.closest("#keypad, #scientificDeck")) active.blur();
    event.preventDefault();
  });

  modeSwitch.addEventListener("click", (event) => {
    const button = event.target.closest("[data-mode]");
    if (button) applyMode(button.dataset.mode);
  });

  angleToggle.addEventListener("click", (event) => {
    const button = event.target.closest("[data-angle]");
    if (button) applyAngleMode(button.dataset.angle);
  });

  clearHistoryButton.addEventListener("click", () => {
    if (!history.length) return showToast("History is already empty");
    history = [];
    saveHistory();
    renderHistory();
    showToast("History cleared");
  });

  copyButton.addEventListener("click", copyResult);
  readSettings();
  applyMode(mode);
  applyAngleMode(angleMode);
  renderHistory();
  render();
})();
