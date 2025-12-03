// ==UserScript==
// @name         GeoFS Flight Notepad 3+
// @namespace    http://tampermonkey.net/
// @version      3.1
// @description  In-game draggable, rich-text flight notepad for GeoFS (with toolbar + minimize)
// @author       Imagine
// @match        http://*/geofs.php*
// @match        https://*/geofs.php*
// @grant        GM_addStyle
// ==/UserScript==

(function() {
    'use strict';

    // --- STYLES ---
    GM_addStyle(`
      #geofs-notepad {
        position: absolute;
        top: 100px;
        left: 100px;
        width: 350px;
        height: 250px;
        background: #111a29;
        color: #f0f0f0;
        border: 2px solid #3a4a66;
        border-radius: 12px;
        box-shadow: 0 8px 20px rgba(0,0,0,0.5);
        font-family: sans-serif;
        z-index: 999999;
        display: block;
        resize: both;
        overflow: hidden;
      }
      #geofs-header {
        background: #1e2a3d;
        padding: 6px 10px;
        cursor: move;
        font-weight: bold;
        font-size: 14px;
        border-bottom: 1px solid #3a4a66;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      #geofs-toolbar {
        background: #151f2e;
        padding: 4px;
        border-bottom: 1px solid #3a4a66;
        display: flex;
        align-items: center;
      }
      #geofs-toolbar button, #geofs-toolbar select {
        background: #2a3b56;
        border: none;
        color: white;
        padding: 3px 6px;
        cursor: pointer;
        border-radius: 6px;
        margin-right: 4px;
        font-size: 12px;
      }
      #geofs-toolbar button:hover, #geofs-toolbar select:hover {
        background: #3b5277;
      }
      #geofs-toolbar select {
        padding: 2px 4px;
      }
      #geofs-editor {
        padding: 8px;
        font-size: 14px;
        height: calc(100% - 70px);
        overflow-y: auto;
        outline: none;
      }
      #geofs-editor img {
        max-width: 100%;
        border-radius: 4px;
        margin: 4px 0;
      }
      #geofs-minimized {
        height: 30px !important;
        width: 180px !important;
        overflow: hidden !important;
      }
    `);

    // --- PANEL HTML ---
    const panel = document.createElement("div");
    panel.id = "geofs-notepad";
    panel.innerHTML = `
      <div id="geofs-header">
        ✈ Flight Notes
        <button id="geofs-min-btn" style="background:none;border:none;color:white;font-size:16px;cursor:pointer;">–</button>
      </div>
      <div id="geofs-toolbar">
        <button data-cmd="bold"><b>B</b></button>
        <button data-cmd="italic"><i>I</i></button>
        <button data-cmd="underline"><u>U</u></button>
        <button data-cmd="strikeThrough"><s>S</s></button>
        <select id="geofs-fontsize">
          <option value="1">Size 1</option>
          <option value="2">Size 2</option>
          <option value="3" selected>Size 3</option>
          <option value="4">Size 4</option>
          <option value="5">Size 5</option>
          <option value="6">Size 6</option>
          <option value="7">Size 7</option>
        </select>
        <button data-cmd="checklist">☑</button>
      </div>
      <div id="geofs-editor" contenteditable="true"></div>
    `;
    document.body.appendChild(panel);

    const editor = document.getElementById("geofs-editor");

    // --- DRAGGING ---
    (function makeDraggable() {
        const header = document.getElementById("geofs-header");
        let offsetX = 0, offsetY = 0, isDragging = false;
        header.addEventListener("mousedown", (e) => {
            if (e.target.id === "geofs-min-btn") return; // don't drag on minimize button
            isDragging = true;
            offsetX = e.clientX - panel.offsetLeft;
            offsetY = e.clientY - panel.offsetTop;
        });
        document.addEventListener("mousemove", (e) => {
            if (isDragging) {
                panel.style.left = (e.clientX - offsetX) + "px";
                panel.style.top = (e.clientY - offsetY) + "px";
            }
        });
        document.addEventListener("mouseup", () => isDragging = false);
    })();

    // --- TOOLBAR COMMANDS ---
    document.querySelectorAll("#geofs-toolbar button").forEach(btn => {
        btn.addEventListener("click", () => {
            const cmd = btn.dataset.cmd;
            if (cmd === "checklist") {
                document.execCommand("insertHTML", false, `<div><input type='checkbox'> </div>`);
            } else {
                document.execCommand(cmd, false, null);
            }
            saveData();
        });
    });

    // Font size dropdown
    document.getElementById("geofs-fontsize").addEventListener("change", (e) => {
        document.execCommand("fontSize", false, e.target.value);
        saveData();
    });

    // --- MINIMIZE BUTTON ---
    const minBtn = document.getElementById("geofs-min-btn");
    let minimized = false;
    minBtn.addEventListener("click", () => {
        minimized = !minimized;
        if (minimized) {
            panel.classList.add("geofs-minimized");
            panel.style.height = "30px";
            panel.style.width = "180px";
            document.getElementById("geofs-toolbar").style.display = "none";
            editor.style.display = "none";
        } else {
            panel.classList.remove("geofs-minimized");
            panel.style.height = "250px";
            panel.style.width = "350px";
            document.getElementById("geofs-toolbar").style.display = "flex";
            editor.style.display = "block";
        }
    });

    // --- IMAGE PASTING ---
    editor.addEventListener("paste", (e) => {
        const items = e.clipboardData.items;
        for (let item of items) {
            if (item.type.startsWith("image/")) {
                const file = item.getAsFile();
                const reader = new FileReader();
                reader.onload = function(evt) {
                    document.execCommand("insertImage", false, evt.target.result);
                    saveData();
                };
                reader.readAsDataURL(file);
                e.preventDefault();
            }
        }
    });

    // --- DISABLE GAME KEYBINDS WHILE TYPING ---
    editor.addEventListener("keydown", (e) => {
        e.stopPropagation();
    });

    // --- SAVE / LOAD ---
    function saveData() {
        localStorage.setItem("geofs-editor-content", editor.innerHTML);
    }
    function loadData() {
        editor.innerHTML = localStorage.getItem("geofs-editor-content") || "";
    }
    editor.addEventListener("input", saveData);
    loadData();

    // Clicking outside restores game control
    document.addEventListener("click", (e) => {
        if (!panel.contains(e.target)) {
            editor.blur();
        }
    });
})();
