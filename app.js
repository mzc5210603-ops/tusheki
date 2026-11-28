/* ═══ 梗厂 · 表情包制造机 —— 逻辑层 ═══ */
"use strict";

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
window.addEventListener("error", (e) => { $("#errSink").textContent += "ERR:" + e.message + ";"; });
const say = (m) => { $("#stMsg").textContent = m; };

/* ═══ 画布与底图 ═══ */
const canvas = $("#mzCanvas");
const ctx = canvas.getContext("2d");
const state = {
  img: null,          /* 底图（Image 或 null=纯色底版） */
  bg: "grad",
  rot: 0,
  flip: false,
  layers: [],         /* { text, x(0-1), y(0-1), size, stroke, fill, outline, font, upper } */
  sel: -1,
};

/* 底版绘制（无图片时） */
function drawBackground() {
  const W = canvas.width, H = canvas.height;
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  if (state.bg === "none" && state.img) {
    /* 原图：含旋转/翻转 */
    const img = state.img;
    ctx.translate(W / 2, H / 2);
    if (state.flip) ctx.scale(-1, 1);
    ctx.rotate(state.rot * Math.PI / 180);
    const sc = Math.min(W / img.width, H / img.height);
    ctx.drawImage(img, -img.width * sc / 2, -img.height * sc / 2, img.width * sc, img.height * sc);
  } else if (state.bg === "four") {
    ctx.strokeStyle = "#17140f";
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
  } else if (state.bg === "grad") {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#ff9a9e"); g.addColorStop(.5, "#fad0c4"); g.addColorStop(1, "#a18cd1");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    /* 半调圆点 */
    ctx.fillStyle = "rgba(23,20,15,.08)";
    for (let y = 20; y < H; y += 36) for (let x = 20; x < W; x += 36) {
      ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

/* ═══ 文字层渲染 ═══ */
function fontStr(layer) {
  return layer.font.replace("{s}", layer.size);
}
function layerText(l) {
  return l.upper ? l.text.toUpperCase() : l.text;
}
function drawLayers() {
  const W = canvas.width, H = canvas.height;
  state.layers.forEach((l, i) => {
    if (!l.show) return;
    ctx.save();
    ctx.font = fontStr(l);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const x = l.x * W, y = l.y * H;
    const t = layerText(l) || "（空层）";
    ctx.lineJoin = "round";
    if (l.stroke > 0) {
      ctx.strokeStyle = l.outline;
      ctx.lineWidth = l.stroke;
      ctx.strokeText(t, x, y);
    }
    ctx.fillStyle = l.fill;
    ctx.fillText(t, x, y);
    if (i === state.sel) {
      ctx.strokeStyle = "#ff5c8a";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      const w = ctx.measureText(t).width;
      ctx.strokeRect(x - w / 2 - 10, y - l.size * 0.62, w + 20, l.size * 1.24);
      ctx.setLineDash([]);
    }
    ctx.restore();
  });
}

function render() {
  drawBackground();
  drawLayers();
  $("#stSize").textContent = canvas.width + " × " + canvas.height;
  $("#hdCount").textContent = state.layers.length;
}

/* ═══ 文件读入 ═══ */
function loadFile(f) {
  const url = URL.createObjectURL(f);
  const img = new Image();
  img.onload = () => {
    state.img = img;
    state.bg = "none";
    state.rot = 0; state.flip = false;
    canvas.width = 800;
    canvas.height = Math.round(800 * img.height / img.width);
    render();
    say("底图已上机：" + f.name + " · 点画布上的字可以直接拖");
  };
  img.src = url;
}
const dz = $("#mzDrop");
dz.addEventListener("click", () => $("#mzFile").click());
$("#mzFile").addEventListener("change", (e) => { if (e.target.files[0]) loadFile(e.target.files[0]); });
["dragover", "dragenter"].forEach((ev) =>
  document.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add("hot"); $("#dragHint").hidden = false; }));
["dragleave", "drop"].forEach((ev) =>
  document.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove("hot"); $("#dragHint").hidden = true; }));
document.addEventListener("drop", (e) => {
  const f = e.dataTransfer.files[0];
  if (f && f.type.startsWith("image/")) loadFile(f);
});

/* 底版切换 */
$$("[data-bg]").forEach((b) => b.addEventListener("click", () => {
  const bg = b.dataset.bg;
  if (bg === "none" && !state.img) { say("还没有底图 —— 先拖一张进来"); return; }
  state.bg = bg;
  if (bg !== "none") { state.rot = 0; state.flip = false; }
  render();
}));

/* 旋转 / 翻转 */
$("#rotBtn").addEventListener("click", () => {
  if (!state.img || state.bg !== "none") { say("先放底图"); return; }
  state.rot = (state.rot + 90) % 360;
  render();
});
$("#flipBtn").addEventListener("click", () => {
  if (!state.img || state.bg !== "none") { say("先放底图"); return; }
  state.flip = !state.flip;
  render();
});

/* ═══ 文字层管理 ═══ */
function newLayer(text, y) {
  return {
    text: text || "敲字", x: .5, y: y == null ? .5 : y,
    size: 56, stroke: 8, fill: "#ffffff", outline: "#000000",
    font: "900 {s}px 'Arial Black','Microsoft YaHei',sans-serif",
    upper: true, show: true,
  };
}
$("#addText").addEventListener("click", () => {
  state.layers.push(newLayer("", state.layers.length === 0 ? .12 : .88));
  state.sel = state.layers.length - 1;
  syncStylePanel();
  render();
  renderLayerList();
  say("已加一层 —— 在「文字」框敲内容");
});

function renderLayerList() {
  const ul = $("#layerList");
  ul.innerHTML = "";
  state.layers.forEach((l, i) => {
    const li = document.createElement("li");
    if (i === state.sel) li.className = "on";
    li.innerHTML = "<span class='l-txt'>" + esc(l.text || "（空层）") + "</span>" +
      "<span class='l-vis'>" + (l.show ? "显示" : "隐藏") + "</span>";
    li.addEventListener("click", (e) => {
      if (e.offsetX > li.clientWidth - 60) { l.show = !l.show; render(); renderLayerList(); return; }
      state.sel = i;
      syncStylePanel();
      renderLayerList();
      render();
    });
    ul.appendChild(li);
  });
}

/* 样式面板双向绑定 */
function curLayer() { return state.layers[state.sel]; }
function syncStylePanel() {
  const l = curLayer();
  if (!l) { $("#styleOpt").style.opacity = .45; return; }
  $("#styleOpt").style.opacity = 1;
  $("#txText").value = l.text;
  $("#txSize").value = l.size; $("#txSizeV").textContent = l.size;
  $("#txStroke").value = l.stroke; $("#txStrokeV").textContent = l.stroke;
  $("#txFill").value = l.fill;
  $("#txOutline").value = l.outline;
  $("#txFont").value = l.font;
  $("#txUpper").checked = l.upper;
}
$("#txText").addEventListener("input", (e) => { if (curLayer()) { curLayer().text = e.target.value; render(); renderLayerList(); } });
$("#txSize").addEventListener("input", (e) => { if (curLayer()) { curLayer().size = +e.target.value; $("#txSizeV").textContent = e.target.value; render(); } });
$("#txStroke").addEventListener("input", (e) => { if (curLayer()) { curLayer().stroke = +e.target.value; $("#txStrokeV").textContent = e.target.value; render(); } });
$("#txFill").addEventListener("input", (e) => { if (curLayer()) { curLayer().fill = e.target.value; render(); } });
$("#txOutline").addEventListener("input", (e) => { if (curLayer()) { curLayer().outline = e.target.value; render(); } });
$("#txFont").addEventListener("change", (e) => { if (curLayer()) { curLayer().font = e.target.value; render(); } });
$("#txUpper").addEventListener("change", (e) => { if (curLayer()) { curLayer().upper = e.target.checked; render(); } });
$("#txCenterX").addEventListener("click", () => { if (curLayer()) { curLayer().x = .5; render(); } });
$("#txTop").addEventListener("click", () => { if (curLayer()) { curLayer().y = .1; render(); } });
$("#txBottom").addEventListener("click", () => { if (curLayer()) { curLayer().y = .9; render(); } });
$("#txDel").addEventListener("click", () => {
  if (state.sel < 0) return;
  state.layers.splice(state.sel, 1);
  state.sel = state.layers.length - 1;
  renderLayerList(); syncStylePanel(); render();
  say("已删一层");
});

/* ═══ 画布拖拽文字 ═══ */
let dragging = false;
function pos(e) {
  const r = canvas.getBoundingClientRect();
  const cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
  const cy = (e.touches ? e.touches[0].clientY : e.clientY) - r.top;
  return { x: cx / r.width, y: cy / r.height };
}
function hitTest(p) {
  const W = canvas.width, H = canvas.height;
  for (let i = state.layers.length - 1; i >= 0; i--) {
    const l = state.layers[i];
    if (!l.show) continue;
    ctx.font = fontStr(l);
    const w = ctx.measureText(layerText(l) || "（空层）").width;
    const x = l.x * W, y = l.y * H;
    if (Math.abs(p.x * W - x) < w / 2 + 14 && Math.abs(p.y * H - y) < l.size * .7) return i;
  }
  return -1;
}
canvas.addEventListener("pointerdown", (e) => {
  const hit = hitTest(pos(e));
  if (hit >= 0) {
    state.sel = hit;
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
    syncStylePanel(); renderLayerList();
  } else {
    state.sel = -1;
    renderLayerList(); syncStylePanel();
  }
  render();
});
canvas.addEventListener("pointermove", (e) => {
  if (!dragging || !curLayer()) return;
  e.preventDefault();
  const p = pos(e);
  curLayer().x = Math.min(1, Math.max(0, p.x));
  curLayer().y = Math.min(1, Math.max(0, p.y));
  render();
});
canvas.addEventListener("pointerup", () => { dragging = false; });

/* ═══ 快捷梗句 ═══ */
const PUNCH = [
  "我不管", "就这？", "真的会谢", "听我说谢谢你", "退退退",
  "栓Q", "家人们谁懂啊", "小丑竟是我自己", "命运的齿轮开始转动", "遥遥领先",
  "你礼貌吗", "格局打开", "CPU 干烧了", "人麻了", "绝绝子",
];
const pl = $("#punchList");
PUNCH.forEach((p) => {
  const b = document.createElement("button");
  b.textContent = p;
  b.addEventListener("click", () => {
    const l = curLayer();
    if (l) { l.text = p; $("#txText").value = p; render(); renderLayerList(); }
    else { state.layers.push(newLayer(p, .5)); state.sel = state.layers.length - 1; syncStylePanel(); render(); renderLayerList(); }
    say("已上梗句：「" + p + "」");
  });
  pl.appendChild(b);
});

/* ═══ 导出 ═══ */
$("#exportBtn").addEventListener("click", () => {
  const selBak = state.sel;
  state.sel = -1;
  render();
  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = "meme-" + Date.now() + ".png";
  document.body.appendChild(a); a.click(); a.remove();
  state.sel = selBak;
  render();
  say("表情包已出炉 —— 去发群里吧");
});

/* ═══ 初始：渐变底版 + 示例两层字 ═══ */
state.bg = "grad";
const l1 = newLayer("家人们谁懂啊", .12);
const l2 = newLayer("在梗厂做完表情包了", .9);
l2.upper = false;
state.layers = [l1, l2];
state.sel = 0;
syncStylePanel();
renderLayerList();
render();
say("示例已摆好 —— 拖动画布上的字试试");
