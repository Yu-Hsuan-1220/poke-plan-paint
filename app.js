// Project page logic. Data: window.PAGE from data.js (src/site_build.py).
{
const P = window.PAGE;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const byId = Object.fromEntries(P.examples.map(e => [e.id, e]));
const W = 576, H = 320;
const CATS = {animals: "Animals", vehicles: "Vehicles", people: "People", nature: "Nature", other: "Other"};

// ---------- poke overlay: start ring (green), end ring (red), line between ----------
function pokeSVG(pokes, cls = "") {
  const r = 11, many = pokes.length > 1;
  const g = pokes.map(([x0, y0, x1, y1], i) => {
    const sx = x0 * W, sy = y0 * H, ex = x1 * W, ey = y1 * H, d = Math.hypot(ex - sx, ey - sy);
    let line = "";
    if (d > 2 * r + 2) {
      const ux = (ex - sx) / d, uy = (ey - sy) / d;
      const a = `x1="${sx + ux * r}" y1="${sy + uy * r}" x2="${ex - ux * r}" y2="${ey - uy * r}"`;
      line = `<line ${a} stroke="#000" stroke-opacity=".55" stroke-width="6" stroke-linecap="round"/>` +
             `<line ${a} stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`;
    }
    const ring = (x, y, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="6"/>` +
                              `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="3"/>`;
    const num = many ? `<text x="${sx + r + 3}" y="${sy - r - 1}" font-size="15" font-weight="700" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke" font-family="Inter,sans-serif">${i + 1}</text>` : "";
    return line + ring(sx, sy, "#22c55e") + ring(ex, ey, "#ef4444") + num;
  }).join("");
  return `<svg class="pk ${cls}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${g}</svg>`;
}

// ---------- media cells ----------
function media(src, e, opts = {}) {
  const still = !!src && src.endsWith(".jpg");
  const pk = opts.pokes === false ? "" : pokeSVG(e.pokes, still ? "" : "soft");
  const tag = opts.tag ? `<span class="tag">${esc(opts.tag)}</span>` : "";
  const inner = !src ? `<div class="pending">pending</div>` :
    still ? `<img src="${esc(src)}" alt="First frame: ${esc(e.title)}" loading="lazy">` :
    `<video muted loop playsinline preload="none" poster="${esc(e.img)}" data-src="${esc(src)}"></video>`;
  return `<div class="vid">${inner}${pk}${tag}</div>`;
}
function cell(label, src, e, opts = {}) {
  return `<div class="cell${opts.ours ? " ours" : ""}"><p class="lab${opts.ours ? " ours" : ""}">${esc(label)}</p>${media(src, e, opts)}${opts.cap ? `<p class="cap">${esc(opts.cap)}</p>` : ""}</div>`;
}

// ---------- lazy loading + play when visible ----------
const load = v => { if (!v.src && v.dataset.src) { v.src = v.dataset.src; v.preload = "auto"; } };
const near = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { load(x.target); near.unobserve(x.target); } }), {rootMargin: "400px"});
const solo = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { load(x.target); x.target.play().catch(() => {}); } else x.target.pause(); }), {threshold: .25});
function watch(root, mode) { root.querySelectorAll("video").forEach(v => mode === "solo" ? solo.observe(v) : near.observe(v)); }

// ---------- synced playback for a group of videos ----------
class Sync {
  constructor(root, ctrl) {
    this.vs = [...root.querySelectorAll("video")];
    this.ctrl = ctrl; this.userPaused = false; this.playing = false;
    if (!this.vs.length) { if (ctrl) ctrl.innerHTML = ""; return; }
    if (ctrl) {
      ctrl.innerHTML = `<button class="pp" aria-label="Pause">Pause</button><input type="range" min="0" max="1000" value="0" aria-label="Scrub all videos"><span class="t">0.0 s</span><button class="sp" aria-label="Playback speed">1×</button>`;
      this.btn = ctrl.querySelector(".pp"); this.rng = ctrl.querySelector("input"); this.t = ctrl.querySelector(".t");
      this.btn.onclick = () => { this.userPaused = this.playing; this.playing ? this.pause() : this.play(); };
      this.rng.oninput = () => { this.pause(); this.userPaused = true; const f = this.rng.value / 1000;
        this.vs.forEach(v => { load(v); if (v.duration) v.currentTime = f * v.duration; }); this.show(); };
      ctrl.querySelector(".sp").onclick = ev => { const r = this.vs[0].playbackRate === 1 ? .5 : 1;
        this.vs.forEach(v => v.playbackRate = r); ev.target.textContent = r === 1 ? "1×" : "0.5×"; };
    }
    this.io = new IntersectionObserver(es => { const vis = es.some(x => x.isIntersecting);
      if (vis && !this.userPaused) this.play(); else if (!vis) this.pause(); }, {threshold: .2});
    this.io.observe(root);
  }
  play() { this.vs.forEach(v => { load(v); v.play().catch(() => {}); }); this.playing = true; this.lbl("Pause"); this.loop(); }
  pause() { this.vs.forEach(v => v.pause()); this.playing = false; this.lbl("Play"); }
  lbl(s) { if (this.btn) { this.btn.textContent = s; this.btn.setAttribute("aria-label", s); } }
  loop() {
    if (!this.playing) return;
    const m = this.vs[0];
    for (const v of this.vs.slice(1)) if (v.readyState >= 2 && m.duration && Math.abs(v.currentTime - m.currentTime) > .08) v.currentTime = m.currentTime;
    this.show();
    requestAnimationFrame(() => this.loop());
  }
  show() { const m = this.vs[0]; if (this.rng && m.duration) { this.rng.value = Math.round(m.currentTime / m.duration * 1000); this.t.textContent = m.currentTime.toFixed(1) + " s"; } }
  stop() { this.pause(); this.io && this.io.disconnect(); }
}

// ---------- hero teaser ----------
$("#teaser").innerHTML = P.teaser.map(id => byId[id]).filter(Boolean).map(e => media(e.v.ours, e, {tag: e.title})).join("");
watch($("#teaser"), "solo");
$("#showPokes").onchange = ev => document.body.classList.toggle("nopokes", !ev.target.checked);

// ---------- method walk-through ----------
{
  const e = byId[P.method];
  $("#ppp").innerHTML = e ? [
    cell("Poke", e.img, e, {cap: `${e.n} pokes on the first frame: green ring = start, red ring = target position.`}),
    cell("Plan", e.v.plan, e, {pokes: false, cap: "ZipMo turns the pokes into dense tracks for the whole frame (cyan); magenta = the poked points."}),
    cell("Paint", e.v.ours, e, {ours: true, cap: "Wan2.2 renders the video along the planned tracks."})].join("") : "";
  new Sync($("#ppp"), $("#pppCtrl"));
}

// ---------- comparison ----------
{
  let sync = null, cur = 0;
  const ids = P.compare.filter(id => byId[id]);
  const cols = [["Vanilla Wan2.2", "vanilla"], ["B1: straight-line poke", "b1"], ["MiniMax-H3 (ring guide)", "h3"], ["Ours", "ours"]];
  const show = i => {
    cur = i; const e = byId[ids[i]];
    $("#cmp").innerHTML = `<div class="inp">${media(e.img, e)}<div class="prose"><p class="lab">Input: ${esc(e.title)}, ${e.n} poke${e.n > 1 ? "s" : ""} · ${e.src === "pexels" ? "Pexels" : "photo"}</p><p>Caption given to Ours: “${esc(e.caption)}”</p></div></div>` +
      cols.map(([l, k]) => cell(l, e.v[k], e, {ours: k === "ours"})).join("");
    document.querySelectorAll(".thumb").forEach((t, j) => t.setAttribute("aria-selected", j === i));
    if (sync) sync.stop();
    sync = new Sync($("#cmp"), $("#cmpCtrl"));
  };
  $("#cmpThumbs").innerHTML = ids.map((id, i) => `<button class="thumb" role="tab" aria-selected="false" data-i="${i}"><img src="${esc(byId[id].img)}" alt=""><span>${esc(byId[id].title)}</span></button>`).join("");
  $("#cmpThumbs").onclick = ev => { const b = ev.target.closest(".thumb"); if (b) show(+b.dataset.i); };
  $("#cmpThumbs").onkeydown = ev => { if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") {
    const n = (cur + (ev.key === "ArrowRight" ? 1 : ids.length - 1)) % ids.length; show(n);
    const t = document.querySelectorAll(".thumb")[n]; t.focus(); t.scrollIntoView({block: "nearest", inline: "nearest"}); } };
  if (ids.length) show(0);
}

// ---------- gallery with tabs + pages ----------
{
  const PER = 6; let cat = "all", page = 0;
  const cats = ["all", ...Object.keys(CATS).filter(c => P.examples.some(e => e.cat === c))];
  const list = () => P.examples.filter(e => cat === "all" || e.cat === cat);
  const render = () => {
    const L = list(), pages = Math.ceil(L.length / PER);
    page = Math.min(page, pages - 1);
    $("#tabs").innerHTML = cats.map(c => `<button role="tab" aria-selected="${c === cat}" data-c="${c}">${c === "all" ? "All" : CATS[c]} <small>${c === "all" ? P.examples.length : P.examples.filter(e => e.cat === c).length}</small></button>`).join("");
    $("#gallery").innerHTML = L.slice(page * PER, page * PER + PER).map(e => `<article class="card" tabindex="0" data-id="${esc(e.id)}" aria-label="Enlarge ${esc(e.title)}">
      <div class="pair">${media(e.img, e)}<div class="still">${media(e.v.ours, e)}<svg class="pz" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30"/><rect x="22" y="19" width="7" height="26" rx="2"/><rect x="35" y="19" width="7" height="26" rx="2"/></svg></div></div>
      <h4>${esc(e.title)} <small>${e.n} poke${e.n > 1 ? "s" : ""}</small></h4><p>${esc(e.caption)}</p></article>`).join("");
    $("#pager").innerHTML = pages > 1 ? Array.from({length: pages}, (_, i) => `<button data-p="${i}" aria-current="${i === page}" aria-label="Page ${i + 1}">${i + 1}</button>`).join("") : "";
    const touch = matchMedia("(hover: none)").matches;
    document.querySelectorAll("#gallery .card").forEach(c => {
      const v = c.querySelector("video"); if (!v) return;
      v.onplay = () => c.classList.add("playing"); v.onpause = () => c.classList.remove("playing");
      if (touch) solo.observe(v);
      else { c.onpointerenter = () => { load(v); v.play().catch(() => {}); }; c.onpointerleave = () => v.pause(); }
    });
  };
  $("#tabs").onclick = ev => { const b = ev.target.closest("button"); if (b) { cat = b.dataset.c; page = 0; render(); } };
  $("#pager").onclick = ev => { const b = ev.target.closest("button"); if (b) { page = +b.dataset.p; render(); $("#results").scrollIntoView(); } };
  const open = ev => { const c = ev.target.closest(".card"); if (c && (ev.type === "click" || ev.key === "Enter")) lightbox(byId[c.dataset.id]); };
  $("#gallery").onclick = open; $("#gallery").onkeydown = open;
  render();
}

// ---------- lightbox ----------
let lbSync = null, lbFrom = null;
function lightbox(e) {
  lbFrom = document.activeElement;
  $("#lbTitle").textContent = e.title;
  $("#lbPair").innerHTML = cell("Input + pokes", e.img, e) + cell("Ours", e.v.ours, e, {ours: true});
  $("#lbCap").textContent = "Caption: " + e.caption;
  const c = e.credit;
  $("#lbCredit").innerHTML = e.src === "pexels" ? "Video: Pexels (ZipMo benchmark)" :
    `Image: “${esc(c.title)}”${c.author ? " by " + esc(c.author) : ""}, <a href="${esc(c.license_url)}">${esc(c.license)}</a>, via <a href="${esc(c.source)}">Wikimedia Commons</a>`;
  $("#lb").hidden = false;
  lbSync = new Sync($("#lbPair"), $("#lbCtrl"));
  $("#lbClose").focus();
}
function closeLb() { if (lbSync) lbSync.stop(); $("#lbPair").innerHTML = ""; $("#lb").hidden = true; if (lbFrom) lbFrom.focus(); }
$("#lbClose").onclick = closeLb;
$("#lb").onclick = ev => { if (ev.target.id === "lb") closeLb(); };
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && !$("#lb").hidden) closeLb(); });

// ---------- controllability ----------
{
  let sync = null;
  const showMulti = i => {
    const sets = P.multi[i];
    $("#multi").innerHTML = sets.map((e, j) => cell(`Poke set ${j + 1}`, e.v.ours, e, {ours: true, cap: e.caption})).join("");
    document.querySelectorAll("#multiChips button").forEach((b, j) => b.setAttribute("aria-pressed", j === i));
    if (sync) sync.stop(); sync = new Sync($("#multi"));
  };
  $("#multiChips").innerHTML = P.multi.map((s, i) => `<button aria-pressed="false" data-i="${i}">${esc(s[0].title === "Scene" ? "Photo " + (i + 1) : s[0].title)}</button>`).join("");
  $("#multiChips").onclick = ev => { const b = ev.target.closest("button"); if (b) showMulti(+b.dataset.i); };
  if (P.multi.length) showMulti(0);

  $("#multiChips").hidden = P.multi.length < 2;
}

// ---------- numbers ----------
{
  const draw = n => {
    const k = "p" + n, rows = P.epe.filter(r => r[k]);
    const max = Math.max(...rows.map(r => r[k].ci[1])) * 1.04;
    const ours = rows.find(r => r.kind === "ours"), base = rows.filter(r => r.kind === "base");
    const best = base.reduce((a, b) => a[k].mean < b[k].mean ? a : b);
    const ratio = ours[k].mean / best[k].mean;
    $("#epeTitle").textContent = `Ours moves the poked points to within ${ours[k].mean.toFixed(1)} px, ${ratio < .5 ? "less than half" : Math.round(ratio * 100) + "%"} of the best baseline's error`;
    $("#bars").innerHTML = rows.map(r => { const m = r[k].mean, [lo, hi] = r[k].ci;
      return `<div class="bar ${r.kind}" title="${esc(r.name)}: ${m} px, 95% CI ${lo}–${hi}${r.note ? " (" + esc(r.note) + ")" : ""}">
        <span class="nm">${esc(r.name)}${r.note ? "*" : ""}</span>
        <span class="track"><span class="fill" style="width:${m / max * 100}%"></span><span class="ci" style="left:${lo / max * 100}%;width:${(hi - lo) / max * 100}%"></span></span>
        <span class="val">${m.toFixed(1)} <small>px</small></span></div>`; }).join("") +
      (rows.some(r => r.note) ? `<p class="note">* ${esc(rows.find(r => r.note).note)}; showing the arrow-guide numbers for now. Italic hatched rows are references, not methods.</p>` : `<p class="note">Italic hatched rows are references, not methods.</p>`);
    const M = P.mse, mm = Math.max(...M.rows.map(r => r[k].ci[1])) * 1.04, df = M.diff[k];
    $("#mse").innerHTML = M.rows.map(r => { const m = r[k].mean, [lo, hi] = r[k].ci;
      return `<div class="bar ${r.kind}" title="${esc(r.name)}: MSE ${m}, 95% CI ${lo}–${hi}">
        <span class="nm">${esc(r.name)}</span>
        <span class="track"><span class="fill" style="width:${m / mm * 100}%"></span><span class="ci" style="left:${lo / mm * 100}%;width:${(hi - lo) / mm * 100}%"></span></span>
        <span class="val">${m.toFixed(1)}</span></div>`; }).join("");
    $("#mseNote").textContent = `${n} poke${n > 1 ? "s" : ""}: the oracle motion lowers MSE by ${df.mean} (paired bootstrap 95% CI ${df.ci[0]}–${df.ci[1]}) and improves ${Math.round(df.better * 100)}% of the ${df.n} clips. The video model follows the motion code it is given; the remaining gap comes from the planner having to guess the motion the pokes leave open.`;
    ["p1", "p4"].forEach(id => $("#" + id).setAttribute("aria-pressed", id === k));
  };
  $("#p1").onclick = () => draw(1); $("#p4").onclick = () => draw(4);
  draw(4);

  const V = P.vbench, names = {dynamic_degree: "Dynamic", subject_consistency: "Subject", background_consistency: "Background",
    i2v_subject: "I2V subject", i2v_background: "I2V background", aesthetic_quality: "Aesthetic", imaging_quality: "Imaging"};
  $("#vbench").innerHTML = `<thead><tr><th>Method</th>${V.dims.map(d => `<th>${names[d] || esc(d)}</th>`).join("")}</tr></thead><tbody>` +
    V.rows.map(r => `<tr class="${r.name === "Ours" ? "ours" : r.diff ? "diff" : r.name === "Real video" ? "ref" : ""}"><td>${esc(r.name)}</td>${r.pending ? `<td colspan="${V.dims.length}" style="text-align:left">running</td>` :
      V.dims.map(d => { const x = r[d], f = d === "imaging_quality" ? 2 : 3;
        return `<td>${x == null ? "–" : r.diff ? (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(f) + (r.sig.includes(d) ? "*" : "") : x.toFixed(f)}</td>`; }).join("")}</tr>`).join("") + "</tbody>";
}

// ---------- analysis: MiniMax-H3 copies the guide marks ----------
{
  const e = P.h3leak;
  $("#leak").innerHTML = cell("H3 with an arrow guide", e.v.h3_arrows, e, {pokes: false}) + cell("H3 with a ring guide", e.v.h3, e, {pokes: false});
  new Sync($("#leak"));
}

// ---------- citation + credits ----------
$("#copyBib").onclick = ev => navigator.clipboard.writeText($("#bib").textContent)
  .then(() => ev.target.textContent = "Copied").catch(() => ev.target.textContent = "Select the text to copy");
{
  const seen = new Set(), items = [];
  [...P.examples, ...P.multi.flat()].forEach(e => { if (e.src !== "photo" || seen.has(e.credit.source)) return; seen.add(e.credit.source);
    const c = e.credit; items.push(`<li>${esc(e.title)}: “${esc(c.title)}”${c.author ? " by " + esc(c.author) : ""}, <a href="${esc(c.license_url)}">${esc(c.license)}</a>, <a href="${esc(c.source)}">Wikimedia Commons</a></li>`); });
  $("#credits").innerHTML = items.join("") + "<li>Video clips marked Pexels: Pexels License, via the ZipMo benchmark.</li>";
}
}
