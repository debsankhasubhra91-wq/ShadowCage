// 4 Interactive Forensic Mini-Games + 7 Scene-Specific Plates
(function () {
  function drawForensicScenePlate(ctx, style, w, h) {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, w * 0.75);
    grad.addColorStop(0, "#151926");
    grad.addColorStop(1, "#050609");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(138, 149, 184, 0.08)";
    ctx.lineWidth = 1;
    for (let i = 1; i <= 7; i++) {
      ctx.beginPath();
      ctx.moveTo((w * i) / 8, 0);
      ctx.lineTo((w * i) / 8, h);
      ctx.stroke();
    }
    for (let j = 1; j <= 5; j++) {
      ctx.beginPath();
      ctx.moveTo(0, (h * j) / 6);
      ctx.lineTo(w, (h * j) / 6);
      ctx.stroke();
    }

    if (style === "WATCH") {
      const cx = w * 0.5, cy = h * 0.5, r = h * 0.36;
      ctx.strokeStyle = "rgba(224,169,109,0.28)";
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      for (let t = 0; t < 12; t++) {
        const a = (t * 30 * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r * 0.76, cy + Math.sin(a) * r * 0.76);
        ctx.lineTo(cx + Math.cos(a) * r * 0.90, cy + Math.sin(a) * r * 0.90);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(cx - r * 0.4, cy - r * 0.6); ctx.lineTo(cx + r * 0.5, cy + r * 0.3); ctx.stroke();
    } else if (style === "BLOOD_FLOOR") {
      ctx.strokeStyle = "rgba(85,96,120,0.16)";
      for (let i = 1; i <= 4; i++) {
        ctx.beginPath(); ctx.moveTo((w * i) / 5, 0); ctx.lineTo((w * i) / 5, h); ctx.stroke();
      }
      ctx.strokeStyle = "rgba(217,56,72,0.16)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.5, w * 0.24, h * 0.27, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (style === "DOCUMENT") {
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.fillRect(w * 0.14, h * 0.08, w * 0.72, h * 0.84);
      ctx.strokeStyle = "rgba(138,149,184,0.25)";
      ctx.strokeRect(w * 0.14, h * 0.08, w * 0.72, h * 0.84);
      for (let row = 1; row <= 6; row++) {
        const y = h * (0.16 + row * 0.09);
        ctx.beginPath(); ctx.moveTo(w * 0.20, y); ctx.lineTo(w * 0.78, y); ctx.stroke();
      }
    } else if (style === "POLAROID") {
      ctx.strokeStyle = "rgba(212,216,230,0.22)";
      ctx.lineWidth = 3;
      ctx.strokeRect(w * 0.20, h * 0.08, w * 0.60, h * 0.84);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(w * 0.24, h * 0.13, w * 0.52, h * 0.58);
    } else if (style === "BALCONY_RAIL") {
      ctx.strokeStyle = "rgba(158,166,190,0.28)";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(w * 0.08, h * 0.24); ctx.lineTo(w * 0.92, h * 0.24); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w * 0.08, h * 0.78); ctx.lineTo(w * 0.92, h * 0.78); ctx.stroke();
      for (let b = 1; b <= 6; b++) {
        const x = w * (0.14 + b * 0.12);
        ctx.beginPath(); ctx.moveTo(x, h * 0.24); ctx.lineTo(x, h * 0.78); ctx.stroke();
      }
    } else if (style === "LOCK_BOLT") {
      ctx.strokeStyle = "rgba(224,169,109,0.24)";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(w * 0.18, h * 0.22, w * 0.64, h * 0.56);
      ctx.beginPath(); ctx.arc(w * 0.36, h * 0.50, 30, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "rgba(224,169,109,0.16)";
      ctx.fillRect(w * 0.48, h * 0.42, w * 0.28, h * 0.16);
    } else {
      ctx.strokeStyle = "rgba(224,169,109,0.22)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(w * 0.10, h * 0.12, w * 0.80, h * 0.76);
    }
  }

  function renderForensicMiniGame(container, miniGame, isSolved, onSolved, onHaptic) {
    container.innerHTML = "";
    const panel = document.createElement("div");
    panel.className = "lab-panel" + (isSolved ? " verified" : "");

    let showHint = false;
    const header = document.createElement("div");
    header.style.display = "flex";
    header.style.justifyContent = "space-between";
    header.style.alignItems = "center";
    header.innerHTML = `
      <div>
        <div style="font-size:10px;font-weight:800;letter-spacing:1.1px;color:${isSolved ? "#34d399" : "#ff6b7a"}">
          FORENSIC LAB • ${miniGame.type.replace("_", " ")}
        </div>
        <div style="font-size:15px;font-weight:700;color:#fff">${miniGame.title}</div>
      </div>
      ${
        isSolved
          ? `<span style="color:#6ee7b7;font-size:11px;font-weight:800">✓ VERIFIED</span>`
          : `<button class="close-btn" id="mg-hint-btn" style="color:#e0a96d">? HINT</button>`
      }
    `;
    panel.appendChild(header);

    const instr = document.createElement("div");
    instr.style.fontSize = "12px";
    instr.style.color = "#c2c7d6";
    instr.textContent = miniGame.instruction;
    panel.appendChild(instr);

    const hintBox = document.createElement("div");
    hintBox.style.display = "none";
    hintBox.style.padding = "8px 10px";
    hintBox.style.borderRadius = "8px";
    hintBox.style.background = "#191511";
    hintBox.style.border = "1px solid #4d3b22";
    hintBox.style.color = "#e9c48c";
    hintBox.style.fontSize = "12px";
    hintBox.textContent = "Hint: " + miniGame.hint;
    panel.appendChild(hintBox);

    const hintBtn = header.querySelector("#mg-hint-btn");
    if (hintBtn) {
      hintBtn.onclick = () => {
        showHint = !showHint;
        hintBox.style.display = showHint ? "block" : "none";
      };
    }

    if (miniGame.type === "UV_SCAN") {
      mountUvScanner(panel, miniGame, isSolved, onSolved, onHaptic);
    } else if (miniGame.type === "KEYPAD") {
      mountKeypad(panel, miniGame, isSolved, onSolved, onHaptic);
    } else if (miniGame.type === "PHOTO_ZOOM") {
      mountPhotoZoom(panel, miniGame, isSolved, onSolved, onHaptic);
    } else if (miniGame.type === "CIPHER_DIAL") {
      mountCipherDial(panel, miniGame, isSolved, onSolved, onHaptic);
    }

    container.appendChild(panel);
  }

  function mountUvScanner(panel, mg, isSolved, onSolved, onHaptic) {
    const wrap = document.createElement("div");
    wrap.className = "lab-canvas-wrap";
    const canvas = document.createElement("canvas");
    canvas.className = "lab-canvas";
    wrap.appendChild(canvas);
    const tag = document.createElement("div");
    tag.style.cssText = "position:absolute;top:8px;left:8px;font-size:10px;font-family:monospace;color:#9ea4be;pointer-events:none;";
    wrap.appendChild(tag);
    panel.appendChild(wrap);

    const list = document.createElement("div");
    list.style.cssText = "display:flex;flex-direction:column;gap:4px;font-family:monospace;font-size:11px;";
    panel.appendChild(list);

    let beam = { x: 0.16, y: 0.16 };
    const found = new Set();
    if (isSolved) mg.spots.forEach((_, i) => found.add(i));

    function updateList() {
      tag.textContent = `${mg.surfaceTag} • FOUND ${found.size}/${mg.spots.length}`;
      list.innerHTML = mg.spots
        .map((s, idx) => {
          const ok = found.has(idx);
          return `<div style="color:${ok ? "#6ee7b7" : "#6d738b"}">${
            ok ? `✓ UV TRACE ${idx + 1}: ${s.label}` : `• UV TRACE ${idx + 1}: [Swipe blacklight to expose]`
          }</div>`;
        })
        .join("");
    }

    function draw() {
      const rect = wrap.getBoundingClientRect();
      const w = (canvas.width = Math.max(240, rect.width || 380));
      const h = (canvas.height = Math.max(180, rect.height || 195));
      const ctx = canvas.getContext("2d");
      drawForensicScenePlate(ctx, mg.sceneStyle, w, h);

      const bx = beam.x * w, by = beam.y * h;
      const g = ctx.createRadialGradient(bx, by, 4, bx, by, w * 0.24);
      g.addColorStop(0, "rgba(124,58,237,0.68)");
      g.addColorStop(0.55, "rgba(76,29,149,0.34)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(bx, by, w * 0.24, 0, Math.PI * 2); ctx.fill();

      mg.spots.forEach((spot, idx) => {
        const sx = spot.x * w, sy = spot.y * h;
        const dist = Math.hypot(beam.x - spot.x, beam.y - spot.y);
        const ok = found.has(idx);
        const alpha = ok ? 0.95 : Math.max(0, Math.min(0.85, (0.22 - dist) / 0.22));
        if (alpha > 0.04) {
          ctx.strokeStyle = ok ? `rgba(52,211,153,${alpha})` : `rgba(192,132,252,${alpha})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(sx, sy, 16, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = ok ? `rgba(52,211,153,${alpha * 0.45})` : `rgba(232,121,249,${alpha * 0.45})`;
          ctx.beginPath(); ctx.arc(sx, sy, 8, 0, Math.PI * 2); ctx.fill();
        }
      });
    }

    function handlePtr(e) {
      if (isSolved || found.size >= mg.spots.length) return;
      const rect = wrap.getBoundingClientRect();
      beam.x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      beam.y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      mg.spots.forEach((s, idx) => {
        if (!found.has(idx) && Math.hypot(beam.x - s.x, beam.y - s.y) <= 0.13) {
          found.add(idx);
          onHaptic(false);
          updateList();
          if (found.size >= mg.spots.length) onSolved();
        }
      });
      draw();
    }

    let dragging = false;
    wrap.addEventListener("pointerdown", (e) => { dragging = true; handlePtr(e); });
    wrap.addEventListener("pointermove", (e) => { if (dragging) handlePtr(e); });
    window.addEventListener("pointerup", () => { dragging = false; });

    updateList();
    requestAnimationFrame(draw);
  }

  function mountKeypad(panel, mg, isSolved, onSolved, onHaptic) {
    let input = "";
    let err = false;
    const len = Math.max(2, mg.answer.length);

    const led = document.createElement("div");
    led.className = "keypad-led";
    panel.appendChild(led);

    function renderLed() {
      led.style.borderColor = isSolved ? "#34d399" : err ? "#ff5252" : "#2b3144";
      const val = isSolved
        ? mg.answer
        : err
          ? "ERR • RETRY"
          : input.padEnd(len, "_").split("").join(" ");
      led.innerHTML = `
        <span style="color:#757c94;font-size:10px">${mg.surfaceTag.slice(0, 18)}</span>
        <span style="font-size:18px;font-weight:800;color:${isSolved ? "#34d399" : err ? "#ff5252" : "#f3f5fc"}">${val}</span>
      `;
    }

    const grid = document.createElement("div");
    grid.className = "keypad-grid";
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", "CLR", "0", "OK"].forEach((k) => {
      const btn = document.createElement("button");
      btn.className = "k-key" + (k === "OK" ? " ok" : k === "CLR" ? " clr" : "");
      btn.textContent = k;
      btn.onclick = () => {
        if (isSolved) return;
        if (k === "CLR") {
          onHaptic(false);
          input = "";
          err = false;
        } else if (k === "OK") {
          if (input === mg.answer) {
            onHaptic(false);
            onSolved();
          } else {
            err = true;
            input = "";
            onHaptic(true);
          }
        } else {
          onHaptic(false);
          err = false;
          if (input.length < len) input += k;
        }
        renderLed();
      };
      grid.appendChild(btn);
    });
    panel.appendChild(grid);
    renderLed();
  }

  function mountPhotoZoom(panel, mg, isSolved, onSolved, onHaptic) {
    const wrap = document.createElement("div");
    wrap.className = "lab-canvas-wrap";
    const canvas = document.createElement("canvas");
    canvas.className = "lab-canvas";
    wrap.appendChild(canvas);

    const zoomBadge = document.createElement("div");
    zoomBadge.style.cssText = "position:absolute;top:8px;right:8px;padding:3px 7px;border-radius:6px;background:rgba(6,7,11,0.85);font-family:monospace;font-size:11px;font-weight:700;";
    wrap.appendChild(zoomBadge);
    panel.appendChild(wrap);

    const sliderRow = document.createElement("div");
    sliderRow.style.cssText = "display:flex;align-items:center;gap:8px;";
    sliderRow.innerHTML = `<span style="font-size:10px;font-family:monospace;color:#8c92a8">ZOOM</span>`;
    const zSlider = document.createElement("input");
    zSlider.type = "range";
    zSlider.min = "1";
    zSlider.max = "3.6";
    zSlider.step = "0.05";
    zSlider.value = "1";
    zSlider.className = "seek-slider";
    sliderRow.appendChild(zSlider);
    panel.appendChild(sliderRow);

    const status = document.createElement("div");
    status.style.fontSize = "11px";
    const target = mg.spots[0];
    status.style.color = isSolved ? "#6ee7b7" : "#a8afc4";
    status.textContent = isSolved && target
      ? `✓ VERIFIED: ${target.label}`
      : "Slide zoom >= 1.8x, drag plate to inspect, tap anomaly";
    panel.appendChild(status);

    let scale = 1, panX = 0, panY = 0;

    function clampPan(w, h) {
      const mx = (w * (scale - 1)) / 2;
      const my = (h * (scale - 1)) / 2;
      panX = Math.max(-mx, Math.min(mx, panX));
      panY = Math.max(-my, Math.min(my, panY));
    }

    function draw() {
      const rect = wrap.getBoundingClientRect();
      const w = (canvas.width = Math.max(240, rect.width || 380));
      const h = (canvas.height = Math.max(180, rect.height || 200));
      clampPan(w, h);

      zoomBadge.style.color = scale >= 1.8 ? "#6ee7b7" : "#e0a96d";
      zoomBadge.textContent = `🔍 ${scale.toFixed(1)}x`;

      const ctx = canvas.getContext("2d");
      ctx.save();
      ctx.clearRect(0, 0, w, h);
      ctx.translate(w / 2 + panX, h / 2 + panY);
      ctx.scale(scale, scale);
      ctx.translate(-w / 2, -h / 2);

      drawForensicScenePlate(ctx, mg.sceneStyle, w, h);
      if (target) {
        const tx = target.x * w, ty = target.y * h;
        const alpha = Math.max(0.24, Math.min(1.0, (scale - 1.0) / 1.5));
        if (isSolved) {
          ctx.strokeStyle = "#34d399";
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(tx, ty, 15, 0, Math.PI * 2); ctx.stroke();
        } else {
          ctx.strokeStyle = `rgba(255,107,122,${alpha * 0.55})`;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(tx, ty, 11, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = `rgba(224,169,109,${alpha})`;
          ctx.beginPath(); ctx.moveTo(tx - 9, ty + 5); ctx.lineTo(tx + 9, ty - 6); ctx.stroke();
          ctx.fillStyle = `rgba(255,152,164,${alpha})`;
          ctx.beginPath(); ctx.arc(tx, ty, 3.2, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }

    zSlider.oninput = () => {
      scale = parseFloat(zSlider.value);
      draw();
    };

    let downPos = null, lastPos = null, moved = 0;
    wrap.addEventListener("pointerdown", (e) => {
      downPos = { x: e.clientX, y: e.clientY };
      lastPos = { x: e.clientX, y: e.clientY };
      moved = 0;
    });
    wrap.addEventListener("pointermove", (e) => {
      if (!lastPos) return;
      const dx = e.clientX - lastPos.x;
      const dy = e.clientY - lastPos.y;
      moved += Math.hypot(dx, dy);
      panX += dx;
      panY += dy;
      lastPos = { x: e.clientX, y: e.clientY };
      draw();
    });
    wrap.addEventListener("pointerup", (e) => {
      if (downPos && moved < 10 && !isSolved && target) {
        if (scale < 1.8) {
          onHaptic(true);
          status.textContent = "Too far! Zoom in >= 1.8x before tagging anomaly.";
        } else {
          const rect = wrap.getBoundingClientRect();
          const cx = rect.width / 2, cy = rect.height / 2;
          const origX = ((e.clientX - rect.left - cx - panX) / scale + cx) / rect.width;
          const origY = ((e.clientY - rect.top - cy - panY) / scale + cy) / rect.height;
          if (Math.hypot(origX - target.x, origY - target.y) <= 0.14) {
            onHaptic(false);
            status.style.color = "#6ee7b7";
            status.textContent = `✓ VERIFIED: ${target.label}`;
            onSolved();
          } else {
            onHaptic(true);
            status.textContent = "Nothing irregular there. Pan & inspect closer.";
          }
        }
      }
      downPos = null;
      lastPos = null;
    });

    requestAnimationFrame(draw);
  }

  function mountCipherDial(panel, mg, isSolved, onSolved, onHaptic) {
    const minV = mg.minVal ?? 0;
    const maxV = Math.max(minV + 1, mg.maxVal ?? 59);
    const span = maxV - minV;
    let val = isSolved ? parseInt(mg.answer, 10) || minV : minV;

    const readout = document.createElement("div");
    readout.style.cssText = "text-align:center;font-family:monospace;font-size:22px;font-weight:800;";
    panel.appendChild(readout);

    const row = document.createElement("div");
    row.style.cssText = "display:flex;align-items:center;justify-content:center;gap:14px;";
    const minus = document.createElement("button");
    minus.className = "v-play-btn";
    minus.style.background = "#171a26";
    minus.textContent = "−";

    const canvas = document.createElement("canvas");
    canvas.width = 136;
    canvas.height = 136;
    canvas.style.touchAction = "none";

    const plus = document.createElement("button");
    plus.className = "v-play-btn";
    plus.style.background = "#171a26";
    plus.textContent = "+";

    row.appendChild(minus);
    row.appendChild(canvas);
    row.appendChild(plus);
    panel.appendChild(row);

    const errTxt = document.createElement("div");
    errTxt.style.cssText = "color:#ff6b7a;font-size:11px;text-align:center;";

    function formatUnit(v) {
      return mg.unit.replace("%02d", String(v).padStart(2, "0")).replace("%d", String(v));
    }

    function draw() {
      readout.style.color = isSolved ? "#34d399" : "#e0a96d";
      readout.textContent = formatUnit(val);

      const ctx = canvas.getContext("2d");
      const cx = 68, cy = 68, r = 58;
      ctx.clearRect(0, 0, 136, 136);
      ctx.fillStyle = "#0c0e15";
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = isSolved ? "#34d399" : "#3d4359";
      ctx.lineWidth = 3;
      ctx.stroke();

      for (let t = 0; t < 24; t++) {
        const a = ((t * 15 - 90) * Math.PI) / 180;
        const inner = t % 6 === 0 ? r - 14 : r - 8;
        ctx.strokeStyle = "#5d647e";
        ctx.lineWidth = t % 6 === 0 ? 2.5 : 1.2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
        ctx.stroke();
      }

      const frac = (val - minV) / span;
      const na = ((frac * 360 - 90) * Math.PI) / 180;
      ctx.strokeStyle = isSolved ? "#34d399" : "#d93848";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(na) * (r - 16), cy + Math.sin(na) * (r - 16));
      ctx.stroke();
      ctx.fillStyle = "#e0a96d";
      ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
    }

    minus.onclick = () => {
      if (isSolved) return;
      val = val <= minV ? maxV : val - 1;
      errTxt.textContent = "";
      onHaptic(false);
      draw();
    };
    plus.onclick = () => {
      if (isSolved) return;
      val = val >= maxV ? minV : val + 1;
      errTxt.textContent = "";
      onHaptic(false);
      draw();
    };

    let dragging = false;
    function setFromPointer(e) {
      if (isSolved) return;
      const rect = canvas.getBoundingClientRect();
      const dx = e.clientX - rect.left - 68;
      const dy = e.clientY - rect.top - 68;
      let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
      if (deg < 0) deg += 360;
      const mapped = Math.max(minV, Math.min(maxV, minV + Math.round((deg / 360) * span)));
      if (mapped !== val) {
        val = mapped;
        errTxt.textContent = "";
        onHaptic(false);
        draw();
      }
    }
    canvas.addEventListener("pointerdown", (e) => { dragging = true; setFromPointer(e); });
    canvas.addEventListener("pointermove", (e) => { if (dragging) setFromPointer(e); });
    window.addEventListener("pointerup", () => { dragging = false; });

    if (!isSolved) {
      const lockBtn = document.createElement("button");
      lockBtn.className = "btn btn-primary";
      lockBtn.style.height = "40px";
      lockBtn.style.fontSize = "12px";
      lockBtn.textContent = "LOCK FORENSIC READING";
      lockBtn.onclick = () => {
        if (String(val) === mg.answer) {
          onHaptic(false);
          onSolved();
        } else {
          errTxt.textContent = "Dial reading doesn't match the case evidence.";
          onHaptic(true);
        }
      };
      panel.appendChild(lockBtn);
      panel.appendChild(errTxt);
    }

    draw();
  }

  window.renderForensicMiniGame = renderForensicMiniGame;
})();
