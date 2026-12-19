(() => {
  "use strict";

  const output = document.getElementById("lockOutput");
  const actions = output?.parentElement?.querySelector(".lock-output-actions");
  if (!output || !actions) return;

  const copyButton = document.getElementById("lockCopyButton");
  const downloadButton = document.getElementById("lockDownloadButton");
  if (!copyButton || !downloadButton) return;

  let originalCode = "";
  let displayedCode = "";
  let oneLineMode = false;
  let internalUpdate = false;

  const oneLineButton = document.createElement("button");
  oneLineButton.id = "lockOneLineButton";
  oneLineButton.type = "button";
  oneLineButton.className = "btn secondary";
  oneLineButton.disabled = true;
  oneLineButton.setAttribute("aria-pressed", "false");
  oneLineButton.textContent = "บรรทัดเดียว";
  actions.insertBefore(oneLineButton, actions.firstChild);

  const style = document.createElement("style");
  style.textContent = [
    "#lockOneLineButton.is-active{border-color:#eee;background:linear-gradient(145deg,#fff,#c8c8c8);color:#111}",
    ".lock-output.is-one-line{white-space:pre;overflow-x:auto}"
  ].join("");
  document.head.appendChild(style);

  function longBracketOpen(text, start) {
    const match = /^\[(=*)\[/.exec(text.slice(start));
    if (!match) return null;
    return {contentStart:start + match[0].length, closing:"]" + match[1] + "]"};
  }

  function quoteLuaString(value) {
    let result = '"';
    for (const character of value) {
      const code = character.codePointAt(0);
      if (character === "\\") result += "\\\\";
      else if (character === '"') result += '\\"';
      else if (character === "\n") result += "\\n";
      else if (character === "\r") result += "\\r";
      else if (character === "\t") result += "\\t";
      else if (character === "\b") result += "\\b";
      else if (character === "\f") result += "\\f";
      else if (code < 32 || code === 127) result += "\\" + String(code).padStart(3, "0");
      else result += character;
    }
    return result + '"';
  }

  function minifyLua(source) {
    let result = "";
    let index = 0;
    let needsSpace = false;

    const append = (token) => {
      if (needsSpace && result && !result.endsWith(" ")) result += " ";
      result += token;
      needsSpace = false;
    };

    while (index < source.length) {
      const character = source[index];

      if (/\s/.test(character)) {
        needsSpace = true;
        index += 1;
        continue;
      }

      if (character === "-" && source[index + 1] === "-") {
        index += 2;
        const comment = longBracketOpen(source, index);
        if (comment) {
          const closingAt = source.indexOf(comment.closing, comment.contentStart);
          index = closingAt < 0 ? source.length : closingAt + comment.closing.length;
        } else {
          while (index < source.length && source[index] !== "\n" && source[index] !== "\r") index += 1;
        }
        needsSpace = true;
        continue;
      }

      if (character === "'" || character === '"') {
        const quote = character;
        let token = quote;
        index += 1;

        while (index < source.length) {
          const current = source[index];
          if (current === "\\") {
            const next = source[index + 1];
            if (next === "\r" || next === "\n") {
              token += "\\n";
              index += 2;
              if (next === "\r" && source[index] === "\n") index += 1;
            } else if (next !== undefined) {
              token += current + next;
              index += 2;
            } else {
              token += current;
              index += 1;
            }
            continue;
          }

          token += current;
          index += 1;
          if (current === quote) break;
        }

        append(token);
        continue;
      }

      if (character === "[") {
        const longString = longBracketOpen(source, index);
        if (longString) {
          const closingAt = source.indexOf(longString.closing, longString.contentStart);
          let content = closingAt < 0
            ? source.slice(longString.contentStart)
            : source.slice(longString.contentStart, closingAt);

          if (content.startsWith("\r\n")) content = content.slice(2);
          else if (content.startsWith("\n") || content.startsWith("\r")) content = content.slice(1);

          content = content.replace(/\r\n?/g, "\n");
          append(quoteLuaString(content));
          index = closingAt < 0 ? source.length : closingAt + longString.closing.length;
          continue;
        }
      }

      append(character);
      index += 1;
    }

    return result.trim();
  }

  function updateMeta(value) {
    const meta = document.getElementById("lockOutputMeta");
    if (!meta) return;
    const lineCount = value ? (value.match(/\n/g) || []).length + 1 : 0;
    meta.textContent = value
      ? value.length.toLocaleString() + " ตัวอักษร · " + lineCount.toLocaleString() + " บรรทัด"
      : "ยังไม่มีผลลัพธ์";
  }

  function renderOutput() {
    displayedCode = oneLineMode ? minifyLua(originalCode) : originalCode;
    internalUpdate = true;
    output.textContent = displayedCode;
    output.classList.toggle("is-one-line", oneLineMode);
    internalUpdate = false;

    oneLineButton.disabled = !originalCode;
    oneLineButton.classList.toggle("is-active", oneLineMode);
    oneLineButton.setAttribute("aria-pressed", String(oneLineMode));
    oneLineButton.textContent = oneLineMode ? "บรรทัดเดียว ✓" : "บรรทัดเดียว";
    updateMeta(displayedCode);
  }

  function captureNewOutput() {
    if (internalUpdate) return;
    const value = output.textContent || "";

    if (value === displayedCode) return;

    if (!value || value === "โค้ดที่ล็อคแล้วจะแสดงที่นี่" ||
        value === "กด Lock Code เพื่อสร้างผลลัพธ์" ||
        value === "ไม่สามารถสร้างโค้ดได้") {
      originalCode = "";
      displayedCode = value;
      oneLineMode = false;
      output.classList.remove("is-one-line");
      oneLineButton.disabled = true;
      oneLineButton.classList.remove("is-active");
      oneLineButton.setAttribute("aria-pressed", "false");
      oneLineButton.textContent = "บรรทัดเดียว";
      return;
    }

    originalCode = value;
    displayedCode = value;
    oneLineMode = false;
    output.classList.remove("is-one-line");
    oneLineButton.disabled = false;
    oneLineButton.classList.remove("is-active");
    oneLineButton.setAttribute("aria-pressed", "false");
    oneLineButton.textContent = "บรรทัดเดียว";
    updateMeta(value);
  }

  async function copyDisplayedCode() {
    const value = output.textContent || "";
    if (!value) return;

    try {
      await navigator.clipboard.writeText(value);
    } catch (_error) {
      const area = document.createElement("textarea");
      area.value = value;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand("copy");
      area.remove();

      if (!copied) {
        const status = document.getElementById("lockStatus");
        if (status) status.textContent = "คัดลอกไม่สำเร็จ กรุณาเลือกข้อความในกล่องผลลัพธ์";
        return;
      }
    }

    const status = document.getElementById("lockStatus");
    if (status) {
      status.textContent = oneLineMode
        ? "คัดลอกโค้ดแบบบรรทัดเดียวแล้ว"
        : "คัดลอกโค้ดที่ล็อคแล้ว";
    }
  }

  function downloadDisplayedCode() {
    const value = output.textContent || "";
    if (!value) return;

    const blob = new Blob([value], {type:"text/plain;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = oneLineMode ? "locked-script-one-line.lua" : "locked-script.lua";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  oneLineButton.addEventListener("click", () => {
    if (!originalCode) return;
    oneLineMode = !oneLineMode;
    renderOutput();

    const status = document.getElementById("lockStatus");
    if (status) {
      status.textContent = oneLineMode
        ? "ย่อโค้ดเหลือบรรทัดเดียวแล้ว · คัดลอกหรือดาวน์โหลดได้ทันที"
        : "กลับมาแสดงโค้ดแบบหลายบรรทัดแล้ว";
    }
  });

  const sourceInput = document.getElementById("lockSource");
  sourceInput?.addEventListener("input", () => {
    originalCode = "";
    displayedCode = "";
    oneLineMode = false;
    output.classList.remove("is-one-line");
    oneLineButton.disabled = true;
    oneLineButton.classList.remove("is-active");
    oneLineButton.setAttribute("aria-pressed", "false");
    oneLineButton.textContent = "บรรทัดเดียว";
  });

  copyButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    copyDisplayedCode();
  }, true);

  downloadButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    downloadDisplayedCode();
  }, true);

  const observer = new MutationObserver(captureNewOutput);
  observer.observe(output, {childList:true, characterData:true, subtree:true});
  captureNewOutput();
})();
