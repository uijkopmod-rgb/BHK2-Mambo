(() => {
  "use strict";

  const menu = document.getElementById("menuPanel");
  const main = document.querySelector("main");
  if (!menu || !main || document.getElementById("lockCodePage")) return;

  const tab = document.createElement("button");
  tab.className = "menu-tab";
  tab.type = "button";
  tab.dataset.page = "lock-code";
  tab.innerHTML = '<span class="menu-symbol">⌑</span>Lock Code';
  menu.appendChild(tab);

  const page = document.createElement("section");
  page.id = "lockCodePage";
  page.className = "lock-code-page";
  page.hidden = true;
  page.innerHTML = [
    '<div class="lock-page-heading"><div><span class="chess-kicker">LUA TOOLKIT</span><h2>Lock Code</h2><p>ใส่ไฟล์ต้นฉบับหรือวางโค้ด Lua เพื่อสร้างโค้ดที่ถูกแปลงในเครื่อง</p></div><span class="lock-page-tag">LOCAL PROCESSING</span></div>',
    '<div class="lock-workspace">',
    '<section class="lock-card lock-source-card"><div class="lock-card-heading"><div><span class="lock-step">01</span><h3>Source Code</h3></div><span class="lock-muted">ไฟล์ต้นฉบับ</span></div>',
    '<input id="lockFileInput" class="lock-file-input" type="file" accept=".lua,.luau,.txt,text/plain">',
    '<button class="btn secondary lock-upload-button" id="lockUploadButton" type="button">อัปโหลดไฟล์ต้นฉบับ</button>',
    '<div class="lock-file-name" id="lockFileName">ยังไม่ได้เลือกไฟล์</div>',
    '<label class="lock-field-label" for="lockSource">วางโค้ดต้นฉบับ</label><textarea id="lockSource" class="lock-code-area" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="-- Paste your Lua source code here"></textarea>',
    '<div class="lock-source-footer"><span id="lockSourceCount">0 ตัวอักษร</span><button class="lock-text-button" id="lockClearButton" type="button">ล้างโค้ด</button></div></section>',
    '<section class="lock-card lock-options-card"><div class="lock-card-heading"><div><span class="lock-step">02</span><h3>Lock Settings</h3></div><span class="lock-muted">ตั้งค่าเพิ่มเติม</span></div>',
    '<div class="lock-mode-group"><div class="lock-mode-heading"><strong>รูปแบบการล็อค</strong><small>เลือกได้ครั้งละ 1 แบบ · ใช้ร่วมกับ VM</small></div><div class="lock-mode-options">',
    '<label class="lock-option lock-mode-option"><span class="lock-option-copy"><strong>ล็อคแบบตัวเลข</strong><small>แสดงข้อมูลที่เข้ารหัสเป็นชุดตัวเลข</small></span><span class="lock-switch"><input id="lockModeNumeric" type="checkbox" checked><span class="lock-switch-track"></span></span></label>',
    '<label class="lock-option lock-mode-option"><span class="lock-option-copy"><strong>ล็อคแบบตัวอักษร</strong><small>แสดงข้อมูลที่เข้ารหัสเป็นตัวอักษรเท่านั้น</small></span><span class="lock-switch"><input id="lockModeLetters" type="checkbox"><span class="lock-switch-track"></span></span></label>',
    '<label class="lock-option lock-mode-option"><span class="lock-option-copy"><strong>ล็อคแบบผสม</strong><small>ผสมตัวอักษร ตัวเลข และสัญลักษณ์</small></span><span class="lock-switch"><input id="lockModeMixed" type="checkbox"><span class="lock-switch-track"></span></span></label>',
    '</div></div><div class="lock-options-list">',
    '<label class="lock-option"><span class="lock-option-copy"><strong>เพิ่มโค้ดขยะ</strong><small>เพิ่มตัวแปรที่ไม่มีผลต่อการทำงาน</small></span><span class="lock-switch"><input id="lockGarbage" type="checkbox" checked><span class="lock-switch-track"></span></span></label>',
    '<label class="lock-option"><span class="lock-option-copy"><strong>ล็อคโค้ดแบบ VM</strong><small>เข้ารหัสข้อความและสร้างตัวโหลดถอดรหัส</small></span><span class="lock-switch"><input id="lockVm" type="checkbox" checked><span class="lock-switch-track"></span></span></label>',
    '<label class="lock-option"><span class="lock-option-copy"><strong>ล็อคโค้ดซ้ำ 3 ครั้ง</strong><small>ซ้อนตัวโหลด 3 ชั้น เมื่อเปิด VM</small></span><span class="lock-switch"><input id="lockTriple" type="checkbox" checked><span class="lock-switch-track"></span></span></label>',
    '<label class="lock-option"><span class="lock-option-copy"><strong>ล็อคโค้ดแบบ VM + BY</strong><small>ใส่เครดิต BHK2 ในชั้นโค้ดที่สร้าง</small></span><span class="lock-switch"><input id="lockVmBy" type="checkbox" checked><span class="lock-switch-track"></span></span></label>',
    '<label class="lock-option"><span class="lock-option-copy"><strong>เพิ่มตัวเลขเข้าไปให้ซับซ้อน</strong><small>เพิ่มชุดคำนวณตัวเลขเสริม</small></span><span class="lock-switch"><input id="lockNumbers" type="checkbox"><span class="lock-switch-track"></span></span></label>',
    '<label class="lock-option"><span class="lock-option-copy"><strong>สุ่มตัวอักษรหรือเลขในการล็อคทุกครั้ง</strong><small>สุ่มชื่อตัวแปรและค่ารหัสใหม่ทุกรอบ</small></span><span class="lock-switch"><input id="lockRandom" type="checkbox" checked><span class="lock-switch-track"></span></span></label>',
    '</div><button class="btn lock-run-button" id="lockRunButton" type="button">Lock Code</button><p class="lock-status" id="lockStatus" aria-live="polite">พร้อมรับโค้ดต้นฉบับ</p></section>',
    '<section class="lock-card lock-output-card"><div class="lock-card-heading"><div><span class="lock-step">03</span><h3>Locked Output</h3></div><span class="lock-muted" id="lockOutputMeta">ยังไม่มีผลลัพธ์</span></div>',
    '<pre class="lock-output" id="lockOutput">โค้ดที่ล็อคแล้วจะแสดงที่นี่</pre><div class="lock-output-actions"><button class="btn" id="lockCopyButton" type="button" disabled>คัดลอกโค้ด</button><button class="btn secondary" id="lockDownloadButton" type="button" disabled>ดาวน์โหลด .lua</button></div></section>',
    '</div><p class="lock-disclaimer">ข้อควรรู้: ระบบนี้เป็นตัวห่อโค้ดแบบเข้ารหัสหลายชั้น ไม่ใช่ VM bytecode จริง และไม่มีวิธีป้องกันการถอดกลับได้ 100% เพราะตัวถอดรหัสอยู่ในไฟล์เดียวกัน ตัวโหลดใช้ loadstring หรือ load จึงต้องใช้ Lua runtime ที่อนุญาตฟังก์ชันเหล่านี้ ส่วนบางสภาพแวดล้อมของ Luau/Roblox อาจปิด loadstring ไว้</p>'
  ].join("");
  main.appendChild(page);

  const style = document.createElement("style");
  style.textContent = [
    ".lock-code-page[hidden]{display:none!important}",
    ".lock-code-page{padding:5px 0 28px;color:#eee}",
    ".lock-page-heading{display:flex;align-items:center;justify-content:space-between;gap:14px;margin:24px 0 16px;padding:22px 21px;border:1px solid #383838;border-radius:17px;background:linear-gradient(125deg,#222,#101010 78%);box-shadow:inset 0 1px #ffffff0d,0 12px 30px #0005}",
    ".lock-page-heading h2{margin:6px 0 5px;font-size:27px;font-weight:650}",
    ".lock-page-heading p{margin:0;color:#999;font-size:11px;line-height:1.7}",
    ".lock-page-tag{flex:none;padding:7px 10px;border:1px solid #444;border-radius:30px;color:#c9c9c9;font-size:8px;letter-spacing:1.2px}",
    ".lock-workspace{display:grid;grid-template-columns:minmax(0,1.12fr) minmax(280px,.88fr);gap:13px;align-items:start}",
    ".lock-card{min-width:0;padding:17px;border:1px solid #393939;border-radius:16px;background:linear-gradient(150deg,#1d1d1d,#101010);box-shadow:inset 0 1px #ffffff0a,0 9px 25px #0004}",
    ".lock-card-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:15px}",
    ".lock-card-heading>div{display:flex;align-items:center;gap:9px}",
    ".lock-card-heading h3{margin:0;color:#f4f4f4;font-size:15px;font-weight:650}",
    ".lock-step{display:grid;width:25px;height:25px;place-items:center;border:1px solid #555;border-radius:8px;background:#292929;color:#fff;font-size:9px;font-weight:700}",
    ".lock-muted{color:#888;font-size:9px}",
    ".lock-file-input{display:none}",
    ".lock-upload-button{width:100%;min-height:42px;border:1px solid #555;background:linear-gradient(145deg,#292929,#171717);font-size:11px}",
    ".lock-file-name{min-height:22px;margin:8px 0 13px;overflow:hidden;color:#999;font-size:9px;text-overflow:ellipsis;white-space:nowrap}",
    ".lock-field-label{display:block;margin-bottom:7px;color:#c9c9c9;font-size:10px;font-weight:650}",
    ".lock-code-area{display:block;width:100%;min-height:255px;resize:vertical;padding:12px;border:1px solid #393939;border-radius:11px;outline:none;background:#090909;color:#e5e5e5;font:11px/1.65 ui-monospace,SFMono-Regular,Consolas,monospace;tab-size:2}",
    ".lock-code-area:focus{border-color:#888;box-shadow:0 0 0 3px #ffffff0c}",
    ".lock-source-footer{display:flex;align-items:center;justify-content:space-between;margin-top:8px;color:#777;font-size:9px}",
    ".lock-text-button{padding:5px 8px;border:0;background:transparent;color:#c3c3c3;font-size:10px;cursor:pointer}",
    ".lock-options-card{grid-column:2;grid-row:1}",
    ".lock-mode-group{margin:0 0 10px;padding:10px 12px 7px;border:1px solid #343434;border-radius:11px;background:#111}",
    ".lock-mode-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 3px}",
    ".lock-mode-heading strong{color:#eee;font-size:10px;font-weight:700}",
    ".lock-mode-heading small{color:#888;font-size:8px;text-align:right}",
    ".lock-mode-options{display:flex;flex-direction:column;gap:0}",
    ".lock-mode-option{min-height:49px;padding:7px 0}",
    ".lock-options-list{display:flex;flex-direction:column;gap:0}",
    ".lock-option{display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:57px;padding:9px 1px;border-bottom:1px solid #ffffff12;cursor:pointer}",
    ".lock-option:last-child{border-bottom:0}",
    ".lock-option-copy{display:flex;min-width:0;flex-direction:column;gap:4px}",
    ".lock-option-copy strong{color:#e5e5e5;font-size:10px;font-weight:650;line-height:1.4}",
    ".lock-option-copy small{color:#858585;font-size:8px;line-height:1.5}",
    ".lock-switch{position:relative;display:block;flex:none;width:43px;height:24px}",
    ".lock-switch input{position:absolute;width:1px;height:1px;opacity:0}",
    ".lock-switch-track{position:absolute;inset:0;border:1px solid #4a4a4a;border-radius:30px;background:#292929;transition:background .2s,border-color .2s;pointer-events:none}",
    ".lock-switch-track:after{content:'';position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#aaa;box-shadow:0 1px 4px #0008;transition:transform .2s,background .2s}",
    ".lock-switch input:checked+.lock-switch-track{border-color:#ddd;background:#e5e5e5}",
    ".lock-switch input:checked+.lock-switch-track:after{transform:translateX(19px);background:#111}",
    ".lock-switch input:focus-visible+.lock-switch-track{outline:2px solid #fff;outline-offset:3px}",
    ".lock-run-button{width:100%;min-height:45px;margin-top:15px;border:1px solid #fff;background:linear-gradient(145deg,#fff,#c8c8c8);color:#111;font-size:12px;font-weight:750;box-shadow:0 5px 17px #0007}",
    ".lock-run-button:disabled{opacity:.5;cursor:wait}",
    ".lock-status{min-height:18px;margin:9px 0 0;color:#929292;font-size:9px;line-height:1.6;text-align:center}",
    ".lock-output-card{grid-column:1/-1}",
    ".lock-output{min-height:135px;max-height:430px;overflow:auto;margin:0;padding:13px;border:1px solid #373737;border-radius:11px;background:#080808;color:#d8d8d8;font:10px/1.6 ui-monospace,SFMono-Regular,Consolas,monospace;white-space:pre;tab-size:2}",
    ".lock-output-actions{display:flex;gap:9px;margin-top:12px}",
    ".lock-output-actions .btn{flex:1;min-height:42px;font-size:10px}",
    ".lock-output-actions .btn:disabled{opacity:.4;cursor:not-allowed}",
    ".lock-disclaimer{margin:12px 2px 0;color:#818181;font-size:9px;line-height:1.8}",
    "@media(max-width:760px){.lock-workspace{grid-template-columns:1fr}.lock-options-card{grid-column:1;grid-row:auto}.lock-output-card{grid-column:1}}",
    "@media(max-width:520px){.lock-page-heading{align-items:flex-start;flex-direction:column;margin-top:19px;padding:17px 15px;border-radius:14px}.lock-page-heading h2{font-size:23px}.lock-page-heading p{font-size:10px}.lock-card{padding:14px;border-radius:13px}.lock-card-heading h3{font-size:13px}.lock-code-area{min-height:220px;font-size:10px}.lock-option{min-height:60px}.lock-output{font-size:9px;max-height:360px}.lock-output-actions{gap:7px}.lock-output-actions .btn{padding:9px 8px;font-size:9px}}",
    "@media(prefers-reduced-motion:reduce){.lock-switch-track,.lock-switch-track:after{transition:none}}"
  ].join("");
  document.head.appendChild(style);

  const $ = (id) => document.getElementById(id);
  const source = $("lockSource");
  const output = $("lockOutput");
  const status = $("lockStatus");
  const runButton = $("lockRunButton");
  const copyButton = $("lockCopyButton");
  const downloadButton = $("lockDownloadButton");
  const fileInput = $("lockFileInput");
  let lockedCode = "";
  const lockModeInputs = {
    numeric: $("lockModeNumeric"),
    letters: $("lockModeLetters"),
    mixed: $("lockModeMixed")
  };
  let lockMode = "numeric";

  function selectLockMode(nextMode) {
    if (!lockModeInputs[nextMode]) return;
    lockMode = nextMode;
    Object.entries(lockModeInputs).forEach(([mode, input]) => {
      input.checked = mode === lockMode;
    });
  }

  Object.entries(lockModeInputs).forEach(([mode, input]) => {
    input.addEventListener("change", () => {
      selectLockMode(input.checked ? mode : lockMode);
    });
  });

  function randomInt(max) {
    const values = new Uint32Array(1);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(values);
      return values[0] % max;
    }
    return Math.floor(Math.random() * max);
  }

  function identifier(options, base, index) {
    if (!options.random) return "_" + base + index;
    const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    let result = "_";
    for (let i = 0; i < 9; i += 1) result += chars[randomInt(chars.length)];
    return result;
  }

  function noiseBlock(options, layer) {
    const lines = ["do"];
    const count = options.random ? 4 + randomInt(5) : 5;
    for (let i = 0; i < count; i += 1) {
      const a = options.random ? 13 + randomInt(900) : 37 + i * 17;
      const b = options.random ? 7 + randomInt(200) : 19 + i * 11;
      const c = options.random ? 5 + randomInt(700) : 23 + i * 13;
      const mod = options.random ? 101 + randomInt(800) : 251 + i * 2;
      lines.push("  local " + identifier(options, "junk", layer * 20 + i) + " = (" + a + " * " + b + " + " + c + ") % " + mod);
    }
    lines.push("end");
    return lines.join("\n");
  }

  function numberNoise(options, layer) {
    const lines = [];
    const count = options.random ? 5 + randomInt(5) : 6;
    for (let i = 0; i < count; i += 1) {
      const a = options.random ? 100 + randomInt(90000) : 1301 + i * 103;
      const b = options.random ? 10 + randomInt(999) : 71 + i * 29;
      const c = options.random ? 2 + randomInt(9000) : 17 + i * 31;
      const mod = options.random ? 997 + randomInt(9000) : 7919 + i * 2;
      lines.push("local " + identifier(options, "number", layer * 30 + i) + " = (" + a + " * " + b + " + " + c + ") % " + mod);
    }
    return lines;
  }

  function buildVmLayer(luaSource, options, layer) {
    const bytes = new TextEncoder().encode(luaSource);
    const key = options.random ? 11 + randomInt(220) : 37 + layer * 23;
    const step = options.random ? 1 + randomInt(17) : 7 + layer * 2;
    const encoded = Array.from(bytes, (value, index) => (value + key + ((index + 1) * step)) % 256);

    const data = identifier(options, "data", layer);
    const buffer = identifier(options, "buffer", layer);
    const keyVar = identifier(options, "key", layer);
    const stepVar = identifier(options, "step", layer);
    const index = identifier(options, "index", layer);
    const decoded = identifier(options, "source", layer);
    const compiler = identifier(options, "compiler", layer);
    const chunk = identifier(options, "chunk", layer);
    const error = identifier(options, "error", layer);
    const alphabet = identifier(options, "alphabet", layer);
    const position = identifier(options, "position", layer);
    const byteIndex = identifier(options, "byteindex", layer);
    const high = identifier(options, "high", layer);
    const low = identifier(options, "low", layer);
    const lines = [];

    if (options.vmBy) lines.push("-- Protected by BHK2 Mambo");
    lines.push("-- Lua 5.1-5.4 compatible loader layer " + (layer + 1));

    if (options.mode === "numeric") {
      const rows = [];
      for (let i = 0; i < encoded.length; i += 16) {
        const values = encoded.slice(i, i + 16).map((value, offset) => value + (i + offset + 1) * 256);
        rows.push("  " + values.join(", "));
      }
      lines.push("local " + data + " = {");
      lines.push(rows.join(",\n"));
      lines.push("}");
    } else {
      const charset = options.mode === "letters" ? "qwertyuiopasdfgh" : "aB3dE6gH9jK2mN5!";
      const stream = encoded.map((value) => charset.charAt(value >> 4) + charset.charAt(value & 15)).join("");
      const chunks = [];
      for (let i = 0; i < stream.length; i += 96) {
        chunks.push("  \"" + stream.slice(i, i + 96) + "\"");
      }
      lines.push("local " + data + " =");
      lines.push(chunks.join(" ..\n"));
      lines.push("local " + alphabet + " = \"" + charset + "\"");
    }

    if (options.garbage) lines.push(noiseBlock(options, layer));
    if (options.numbers) lines.push(numberNoise(options, layer).join("\n"));
    lines.push("local " + buffer + " = {}");
    lines.push("local " + keyVar + " = " + key);
    lines.push("local " + stepVar + " = " + step);

    if (options.mode === "numeric") {
      lines.push("for " + index + " = 1, #" + data + " do");
      lines.push("  " + buffer + "[" + index + "] = string.char((" + data + "[" + index + "] - " + index + " * 256 - " + keyVar + " - " + index + " * " + stepVar + ") % 256)");
      lines.push("end");
    } else {
      lines.push("for " + position + " = 1, #" + data + ", 2 do");
      lines.push("  local " + byteIndex + " = math.floor((" + position + " + 1) / 2)");
      lines.push("  local " + high + " = string.find(" + alphabet + ", string.sub(" + data + ", " + position + ", " + position + "), 1, true) - 1");
      lines.push("  local " + low + " = string.find(" + alphabet + ", string.sub(" + data + ", " + position + " + 1, " + position + " + 1), 1, true) - 1");
      lines.push("  " + buffer + "[" + byteIndex + "] = string.char((" + high + " * 16 + " + low + " - " + keyVar + " - " + byteIndex + " * " + stepVar + ") % 256)");
      lines.push("end");
    }

    lines.push("local " + decoded + " = table.concat(" + buffer + ")");
    lines.push("local " + compiler + " = loadstring or load");
    lines.push("if type(" + compiler + ") ~= \"function\" then error(\"This Lua runtime does not allow loadstring/load\", 0) end");
    lines.push("local " + chunk + ", " + error + " = " + compiler + "(" + decoded + ")");
    lines.push("if not " + chunk + " then error(" + error + ", 0) end");
    lines.push("return " + chunk + "(...)");
    return lines.join("\n");
  }

  function prefixSource(text, prefix) {
    if (!prefix) return text;
    if (text.startsWith("#!")) {
      const end = text.indexOf("\n");
      if (end >= 0) return text.slice(0, end + 1) + prefix + "\n" + text.slice(end + 1);
    }
    return prefix + "\n" + text;
  }

  function runLock() {
    const original = source.value.replace(/\r\n?/g, "\n");
    if (!original.trim()) {
      status.textContent = "กรุณาวางโค้ด Lua หรืออัปโหลดไฟล์ต้นฉบับก่อน";
      source.focus();
      return;
    }
    if (original.includes("\u0000")) {
      status.textContent = "ไฟล์นี้มีข้อมูลไบนารี ไม่ใช่ไฟล์ข้อความ Lua";
      return;
    }

    runButton.disabled = true;
    runButton.textContent = "กำลังล็อค...";
    status.textContent = "กำลังแปลงโค้ดในเบราว์เซอร์...";
    try {
      const options = {
        garbage: $("lockGarbage").checked,
        vm: $("lockVm").checked,
        triple: $("lockTriple").checked,
        vmBy: $("lockVmBy").checked,
        numbers: $("lockNumbers").checked,
        random: $("lockRandom").checked,
        mode: lockMode
      };
      let result = original;
      let layers = 0;
      if (options.vm) {
        layers = options.triple ? 3 : 1;
        for (let i = 0; i < layers; i += 1) result = buildVmLayer(result, options, i);
      } else {
        const prefix = [];
        if (options.vmBy) prefix.push("-- Protected by BHK2 Mambo");
        if (options.garbage) prefix.push(noiseBlock(options, 0));
        if (options.numbers) prefix.push(numberNoise(options, 0).join("\n"));
        result = prefixSource(result, prefix.join("\n"));
      }
      lockedCode = result;
      output.textContent = result;
      copyButton.disabled = false;
      downloadButton.disabled = false;
      $("lockOutputMeta").textContent = result.length.toLocaleString() + " ตัวอักษร";
      const modeLabel = options.mode === "numeric" ? "ตัวเลข" : options.mode === "letters" ? "ตัวอักษร" : "ผสม";
      status.textContent = options.vm
        ? "ล็อคสำเร็จ · แบบ" + modeLabel + " · VM-style " + layers + " ชั้น" + (options.random ? " · สุ่มชุดใหม่แล้ว" : "")
        : "สร้างผลลัพธ์แล้ว · ปิด VM จึงไม่ใช้รูปแบบตัวเลข/ตัวอักษร/ผสม";
    } catch (error) {
      lockedCode = "";
      output.textContent = "ไม่สามารถสร้างโค้ดได้";
      copyButton.disabled = true;
      downloadButton.disabled = true;
      $("lockOutputMeta").textContent = "เกิดข้อผิดพลาด";
      status.textContent = "ล็อคโค้ดไม่สำเร็จ: " + (error && error.message ? error.message : "เกิดข้อผิดพลาด");
    } finally {
      runButton.disabled = false;
      runButton.textContent = "Lock Code";
    }
  }

  async function copyResult() {
    if (!lockedCode) return;
    try {
      await navigator.clipboard.writeText(lockedCode);
    } catch (_error) {
      const area = document.createElement("textarea");
      area.value = lockedCode;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      if (!ok) {
        status.textContent = "คัดลอกไม่สำเร็จ กรุณาเลือกข้อความในกล่องผลลัพธ์";
        return;
      }
    }
    status.textContent = "คัดลอกโค้ดที่ล็อคแล้ว";
  }

  function downloadResult() {
    if (!lockedCode) return;
    const blob = new Blob([lockedCode], {type: "text/plain;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "locked-script.lua";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  $("lockUploadButton").addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      status.textContent = "ไฟล์มีขนาดเกิน 2 MB";
      fileInput.value = "";
      return;
    }
    try {
      const text = await file.text();
      if (text.includes("\u0000")) throw new Error("ไฟล์นี้ไม่ใช่ไฟล์ข้อความ");
      source.value = text;
      $("lockFileName").textContent = file.name;
      $("lockSourceCount").textContent = source.value.length.toLocaleString() + " ตัวอักษร";
      lockedCode = "";
      output.textContent = "กด Lock Code เพื่อสร้างผลลัพธ์";
      copyButton.disabled = true;
      downloadButton.disabled = true;
      status.textContent = "อ่านไฟล์ต้นฉบับแล้ว";
    } catch (error) {
      status.textContent = error.message || "อ่านไฟล์ไม่สำเร็จ";
    }
  });

  source.addEventListener("input", () => {
    $("lockSourceCount").textContent = source.value.length.toLocaleString() + " ตัวอักษร";
    lockedCode = "";
    copyButton.disabled = true;
    downloadButton.disabled = true;
    $("lockOutputMeta").textContent = "มีการแก้ไขต้นฉบับ";
  });
  $("lockClearButton").addEventListener("click", () => {
    source.value = "";
    fileInput.value = "";
    $("lockFileName").textContent = "ยังไม่ได้เลือกไฟล์";
    $("lockSourceCount").textContent = "0 ตัวอักษร";
    lockedCode = "";
    output.textContent = "โค้ดที่ล็อคแล้วจะแสดงที่นี่";
    copyButton.disabled = true;
    downloadButton.disabled = true;
    $("lockOutputMeta").textContent = "ยังไม่มีผลลัพธ์";
    status.textContent = "ล้างโค้ดแล้ว";
  });
  runButton.addEventListener("click", runLock);
  copyButton.addEventListener("click", copyResult);
  downloadButton.addEventListener("click", downloadResult);

  function closeMenu() {
    menu.classList.remove("show");
    const backdrop = document.getElementById("menuBackdrop");
    if (backdrop) backdrop.classList.remove("show");
    const menuButton = document.getElementById("menuButton");
    if (menuButton) menuButton.setAttribute("aria-expanded", "false");
  }

  function openPage() {
    document.querySelectorAll(".menu-tab").forEach((item) => item.classList.toggle("active", item === tab));
    const hero = document.querySelector(".hero");
    if (hero) hero.style.display = "none";
    const library = document.getElementById("library");
    if (library) library.hidden = true;
    const detail = document.getElementById("detail");
    if (detail) detail.style.display = "none";
    const icons = document.getElementById("iconPage");
    if (icons) icons.style.display = "none";
    ["chessPage", "checkersPage", "accountPage"].forEach((id) => {
      const node = document.getElementById(id);
      if (node) node.hidden = true;
    });
    page.hidden = false;
    const topStatus = document.getElementById("topStatus");
    if (topStatus) topStatus.textContent = "LOCK CODE";
    closeMenu();
    window.scrollTo({top: 0, behavior: "smooth"});
  }

  menu.addEventListener("click", (event) => {
    const clicked = event.target.closest(".menu-tab");
    if (!clicked) return;
    if (clicked.dataset.page === "lock-code") openPage();
    else page.hidden = true;
  });
})();
