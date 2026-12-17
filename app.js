(function () {
const D = window.DATA, M = D.months, CUR = 11, PREV = 10;
// ДНК: сделки без/со Свободой Мысли (СМ); по умолчанию – без СМ
const DNK_V = { nosm: D.locs.dnk.deals, sm: D.locs.dnk.deals_sm || D.locs.dnk.deals };
// выбор запоминается в браузере (localStorage); если хранилище недоступно – по умолчанию без СМ
let DNK_SM = false;
try { DNK_SM = localStorage.getItem("ezh_dnk_sm") === "1"; } catch (e) { /* хранилище недоступно */ }
D.locs.dnk.deals = DNK_SM ? DNK_V.sm : DNK_V.nosm;
const OCT = {
  alisa: { comp: [11, 12], adj: [18, 30], cond: [31, 32, 33, 34, 35, 36, 37, 38, 39, 40] },
  md: { comp: [42, 43], adj: [49, 59], cond: [62, 63, 64, 65, 66, 67, 68, 69, 70, 71] },
  dnk: { comp: [74, 75], adj: [], cond: [92, 93, 94, 95, 96, 97, 98, 99] },
  pulman: { comp: [], adj: [], cond: [] },
  ekb: []  // слайды октября заменены HTML: ekbSummary() + ekbObjective() (отчёт Объектив.РФ за ноябрь)
};
// «Конкуренты. Общая информация» – из отчёта за ноябрь 2026 (site/nov)
const NOVCOMP = { alisa: [12], md: [43], dnk: [75], pulman: [] };
// архивная копия отчёта: site/archive/<ГГГГ-ММ>/ (tools/archive.py)
const ARCH_M = location.pathname.match(/\/archive\/(\d{4}-\d{2})\/(?:index\.html)?$/), ROOT = ARCH_M ? "../../" : "./";
const TABS = [["sum", "Основные выводы"], ["alisa", "Алиса"], ["md", "Милый дом"], ["dnk", "ДНК"], ["pulman", "Пульман"], ["ekb", "Екатеринбург"]];
const ROOMS = ["Студия", "1-комн", "2-комн", "3-комн", "4-комн+"];

// ---------- формат ----------
const nf = (x, d = 1) => x == null || isNaN(x) ? "—" : Number(x).toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });
const n0 = x => nf(x, 0);
const sg = (x, d = 1, suf = "%") => x == null ? "—" : (x > 0 ? "+" : x < 0 ? "–" : "") + nf(Math.abs(x), d) + suf;
const sgi = x => x == null ? "—" : (x > 0 ? "+" : x < 0 ? "–" : "") + Math.abs(x);
const cls = x => x == null || Math.abs(x) < 0.05 ? "" : x > 0 ? "up" : "dn";
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const pc = (a, b) => (!a || !b) ? null : Math.round(1000 * (a / b - 1)) / 10;
function verb(x, up, dn, same, unit = "%") {
  if (x == null) return same;
  if (Math.abs(x) < 0.5) return `${same} (${sg(x, 1, unit)})`;
  return `${x > 0 ? up : dn} на ${nf(Math.abs(x), 1)}${unit}`;
}
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

// ---------- графики (SVG) ----------
function vbar(o) {
  const W = o.w || 1000, H = o.h || 260, pt = 26, pb = o.under ? 46 : 28, n = o.values.length;
  const max = Math.max(...o.values.map(v => v || 0)) * 1.12 || 1, bw = W / n;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || "")}">`;
  s += `<line class="gl" x1="0" x2="${W}" y1="${H - pb}" y2="${H - pb}"/>`;
  o.values.forEach((v, i) => {
    const h = (v || 0) / max * (H - pt - pb), x = i * bw + bw * 0.18, w = bw * 0.64, y = H - pb - h;
    const c = o.color ? o.color(i) : "var(--blue)";
    s += `<rect data-tip="${esc(o.tip ? o.tip(i) : M[i] + ": " + nf(v, o.d || 0))}" x="${x}" y="${y}" width="${w}" height="${Math.max(h, 0)}" rx="4" fill="${c}"/>`;
    s += `<rect data-tip="${esc(o.tip ? o.tip(i) : "")}" x="${i * bw}" y="${pt}" width="${bw}" height="${H - pt - pb}" fill="transparent"/>`;
    if (v != null) s += `<text class="v" x="${x + w / 2}" y="${y - 6}" text-anchor="middle">${nf(v, o.d || 0)}</text>`;
    const mt = o.mid && o.mid(i);
    if (mt && h >= 30) s += `<text x="${x + w / 2}" y="${y + h / 2 + 4}" text-anchor="middle" style="fill:${o.midInk && o.midInk(i) ? "var(--ink)" : "var(--card)"};font-weight:600;font-size:${W < 800 ? 10 : 12}px" pointer-events="none">${mt}</text>`;
    s += `<text x="${x + w / 2}" y="${H - pb + 17}" text-anchor="middle">${esc(o.labels[i])}</text>`;
    if (o.under && o.under(i)) s += `<text x="${x + w / 2}" y="${H - pb + 35}" text-anchor="middle" style="fill:var(--red);font-weight:600">${o.under(i)}</text>`;
  });
  return s + "</svg>";
}
const tw = (s, px = 12) => String(s).length * px * 0.62; // оценка ширины текста
// подписи категорий под столбцами: перенос по ширине столбца, при длинном слове – меньше шрифт
function catLabels(labels, bw, fs0) {
  return labels.map(l => {
    const maxc = Math.max(5, Math.floor((bw - 6) / (fs0 * 0.62)));
    const lines = wrapLabel(l, maxc, 4), longest = Math.max(...lines.map(t => t.length));
    return { lines, fs: Math.min(fs0, (bw - 6) / (longest * 0.62)) };
  });
}
const hbarLab = (items, L) => items.map(it => tw(it.label) > L - 14 ? wrapLabel(it.label, Math.floor((L - 14) / (12 * 0.62)), 2) : [String(it.label)]);
const hbarRh = (items, L) => hbarLab(items, L).some(l => l.length > 1) ? 40 : 30;  // высота строки – чтобы соседний график шёл строка в строку
function hbar(items, o = {}) {  // o.rh – высота строки, o.nolab – без подписей слева (подписи – у соседнего графика)
  const W = o.w || 1000, L = o.lw || Math.round(W * 0.3);
  const lab = o.nolab ? items.map(() => []) : hbarLab(items, L);
  const rh = o.rh || (lab.some(l => l.length > 1) ? 40 : 30), H = items.length * rh + 6;
  const R = Math.max(...items.map(it => tw(nf(it.value, o.d ?? 1), 12.5) + (it.note ? tw(" " + it.note) : 0) + (it.note2 ? tw("  (" + it.note2 + ")", 12) : 0))) + 14;
  const max = Math.max(...items.map(i => i.value || 0)) || 1;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || "")}">`;
  items.forEach((it, k) => {
    const y = k * rh + 4, w = (it.value || 0) / max * (W - L - R), cy = y + rh / 2;
    lab[k].forEach((t, j) => s += `<text x="${L - 10}" y="${cy + 4 + (j - (lab[k].length - 1) / 2) * 15}" text-anchor="end" ${it.our ? 'style="fill:var(--red);font-weight:600"' : ""}>${esc(t)}</text>`);
    s += `<rect data-tip="${esc(it.tip || it.label + ": " + nf(it.value, o.d ?? 1))}" x="${L}" y="${cy - 10}" width="${Math.max(w, 1)}" height="20" rx="4" fill="${it.our ? "var(--red)" : "var(--blue)"}"/>`;
    const inFit = it.inner && tw(it.inner, 12) + 16 <= w;
    if (inFit) s += `<text x="${L + w - 8}" y="${cy + 4}" text-anchor="end" pointer-events="none" style="fill:#fff;font-weight:600">${esc(it.inner)}</text>`;
    s += `<text class="v" x="${L + w + 8}" y="${cy + 4}">${nf(it.value, o.d ?? 1)}${it.note ? ` <tspan style="fill:${it.note2 ? "var(--ink2);font-weight:600" : "var(--ink3);font-weight:400"}">${esc(it.note)}</tspan>` : ""}${it.note2 ? `<tspan dx="8" style="fill:var(--ink3);font-weight:400;font-size:12px;opacity:.8">(${esc(it.note2)})</tspan>` : ""}${it.inner && !inFit ? ` <tspan style="fill:var(--ink2);font-weight:400">(${esc(it.inner)})</tspan>` : ""}</text>`;
  });
  return s + "</svg>";
}
function gbar(labels, a, b, o = {}) {
  const W = 1000, n = labels.length, bw = W / n, fs = n > 12 ? 10 : 11.5, CL = catLabels(labels, bw, fs);
  const ex = o.pct ? 24 : 0, pt = 26 + ex, pb = 22 + Math.max(...CL.map(c => c.lines.length)) * 14, H = 236 + ex + pb;
  const all = a.concat(b).filter(v => v != null), mn = Math.min(...all) * 0.85, mx = Math.max(...all) * 1.04;
  const Y = v => H - pb - (v - mn) / (mx - mn) * (H - pt - pb);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || "")}"><line class="gl" x1="0" x2="${W}" y1="${H - pb}" y2="${H - pb}"/>`;
  labels.forEach((l, i) => {
    const x0 = i * bw + bw * 0.12, w = bw * 0.36;
    [[a[i], "var(--blue2)", "октябрь"], [b[i], o.our && o.our(i) ? "var(--red)" : "var(--blue)", "ноябрь"]].forEach(([v, c, nm], j) => {
      if (v == null) return;
      const x = x0 + j * (w + 2), y = Y(v);
      s += `<rect data-tip="${esc(l + ", " + nm + ": " + nf(v) + " тыс. ₽/м²")}" x="${x}" y="${y}" width="${w}" height="${H - pb - y}" rx="3" fill="${c}"/>`;
      s += `<text class="v" x="${x + w / 2}" y="${y - 5}" text-anchor="middle" style="font-size:${n > 12 ? 10 : 11.5}px">${n0(v)}</text>`;
    });
    const pv = o.pct && o.pct[i], tops = [a[i], b[i]].filter(v => v != null);
    if (pv != null && tops.length) s += `<text x="${x0 + w + 1}" y="${Y(Math.max(...tops)) - 24}" text-anchor="middle" style="font-size:${n > 12 ? 10.5 : 12}px;font-weight:700;fill:${pv >= 0.05 ? "var(--up)" : pv <= -0.05 ? "var(--down)" : "var(--ink2)"}">${sg(pv)}</text>`;
    CL[i].lines.forEach((t, k) => s += `<text x="${i * bw + bw / 2}" y="${H - pb + 16 + k * 14}" text-anchor="middle" style="font-size:${CL[i].fs}px;${o.our && o.our(i) ? "fill:var(--red);font-weight:600" : ""}">${esc(t)}</text>`);
  });
  return s + "</svg>";
}
function line(labels, series, o = {}) {
  const W = o.w || 1000, H = o.h || 240, pt = 28, pb = 28, pl = 20, pr = 20, n = labels.length;
  const all = series.flatMap(s => s.values).filter(v => v != null);
  const mn = Math.min(...all), mx = Math.max(...all), pad = (mx - mn) * 0.25 || 5;
  const X = i => pl + i * (W - pl - pr) / (n - 1), Y = v => pt + (mx + pad - v) / (mx - mn + 2 * pad) * (H - pt - pb);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || "")}">`;
  labels.forEach((l, i) => s += `<text x="${X(i)}" y="${H - 6}" text-anchor="middle">${esc(l)}</text>`);
  series.forEach(se => {
    let d = "", prevOk = false;
    se.values.forEach((v, i) => { if (v == null) { prevOk = false; return; } d += (prevOk ? "L" : "M") + X(i) + " " + Y(v); prevOk = true; });
    s += `<path d="${d}" fill="none" stroke="${se.color}" stroke-width="2.5"/>`;
    const vs = se.values.map((v, i) => [v, i]).filter(p => p[0] != null);
    const lab = new Set(o.all ? vs.map(p => p[1]) : [vs[0]?.[1], vs[vs.length - 1]?.[1], vs.reduce((a, b) => b[0] > a[0] ? b : a, vs[0])?.[1], vs.reduce((a, b) => b[0] < a[0] ? b : a, vs[0])?.[1]]);
    vs.forEach(([v, i]) => {
      s += `<circle cx="${X(i)}" cy="${Y(v)}" r="4.5" fill="${se.color}" stroke="var(--card)" stroke-width="2"/>`;
      const ot = series.length === 2 && o.all ? series.find(x => x !== se).values[i] : null, below = ot != null && (v < ot || (v === ot && se === series[1]));  // две линии: подпись нижней – под точкой
      if (lab.has(i)) s += `<text class="v" x="${X(i)}" y="${below ? Y(v) + 20 : Y(v) - 10}" text-anchor="middle">${nf(v, o.d ?? 1)}</text>`;
    });
  });
  if (o.unit && series.length === 1) {  // одна линия: изменение за последний месяц – в правом верхнем углу
    const v = series[0].values, i = v.length - 1, ch = pc(v[i], v[i - 1]);
    if (ch != null) s += `<text x="${W - 4}" y="14" text-anchor="end" style="font-weight:600;fill:${ch > 0 ? "var(--up)" : ch < 0 ? "var(--down)" : "var(--ink2)"}">${esc(mlab(labels[i]))} к ${esc(mlab(labels[i - 1]))}: ${sg(ch)}</text>`;
  }
  labels.forEach((l, i) => {
    let t;
    if (o.unit && series.length === 1) {
      const v = series[0].values, ch = i ? pc(v[i], v[i - 1]) : null;
      t = `${mlab(l)}: ${nf(v[i], o.td ?? 1)} ${o.unit}` + (ch != null ? `\n${sg(ch)} к ${mlab(labels[i - 1])}` : "");
    } else t = l + ": " + series.map(se => se.name + " " + nf(se.values[i], o.d ?? 1)).join(" · ");
    s += `<rect data-tip="${esc(t)}" x="${X(i) - (W - pl - pr) / (n - 1) / 2}" y="0" width="${(W - pl - pr) / (n - 1)}" height="${H - pb}" fill="transparent"/>`;
  });
  return s + "</svg>";
}
// цена (линия, верхняя полоса) и площадь (столбцы, нижняя полоса) по месяцам – у каждой полосы свой масштаб, значения подписаны
function combo(labels, price, area, darea, o = {}) {
  const W = o.w || 1000, n = labels.length, bw = W / n, pt = 34, H = o.h || 420, lineB = Math.round(H * 0.357), barT = Math.round(H * 0.467), pb = 28, BH = H - pb - barT;
  const pv = price.filter(v => v != null), mn = Math.min(...pv), mx = Math.max(...pv), pad = (mx - mn) * 0.12 || 5;
  const X = i => i * bw + bw / 2, Y = v => pt + (mx + pad - v) / (mx - mn + 2 * pad) * (lineB - pt);
  const amax = Math.max(...area.map(v => v || 0)) || 1;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || "Средняя цена м² и средняя площадь экспозиции по месяцам")}">`;
  s += `<line class="gl" x1="0" x2="${W}" y1="${H - pb}" y2="${H - pb}"/>`;
  area.forEach((v, i) => {
    if (v == null) return;
    const h = v / amax * BH, w = bw * 0.56, x = X(i) - w / 2, y = H - pb - h;
    s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="var(--blue2)"/>`;
    s += `<text class="v" x="${X(i)}" y="${y - 6}" text-anchor="middle">${nf(v, 1)}</text>`;
    if (darea[i] != null && h >= 30) s += `<text x="${X(i)}" y="${y + h / 2 + 4}" text-anchor="middle" pointer-events="none" style="fill:var(--ink);font-weight:600;font-size:12px">${sg(darea[i])}</text>`;
  });
  let d = "", ok = false;
  price.forEach((v, i) => { if (v == null) { ok = false; return; } d += (ok ? "L" : "M") + X(i) + " " + Y(v); ok = true; });
  s += `<path d="${d}" fill="none" stroke="var(--blue)" stroke-width="2.5"/>`;
  price.forEach((v, i) => {
    if (v == null) return;
    s += `<circle cx="${X(i)}" cy="${Y(v)}" r="4.5" fill="var(--blue)" stroke="var(--card)" stroke-width="2"/>`;
    s += `<text class="v" x="${X(i)}" y="${Y(v) - 10}" text-anchor="middle">${nf(v, o.pd ?? 1)}</text>`;
  });
  const i1 = price.length - 1, ch = pc(price[i1], price[i1 - 1]);
  if (ch != null) s += `<text x="${W - 4}" y="14" text-anchor="end" style="font-weight:600;fill:${ch > 0 ? "var(--up)" : ch < 0 ? "var(--down)" : "var(--ink2)"}">Цена м²: ${esc(mlab(labels[i1]))} к ${esc(mlab(labels[i1 - 1]))}: ${sg(ch)}</text>`;
  labels.forEach((l, i) => {
    s += `<text x="${X(i)}" y="${H - pb + 17}" text-anchor="middle">${esc(l)}</text>`;
    const cp = i ? pc(price[i], price[i - 1]) : null;
    const t = `${mlab(l)}\nСредняя цена м²: ${nf(price[i], 1)} тыс. ₽${cp != null ? " (" + sg(cp) + ")" : ""}\nСредняя площадь: ${nf(area[i], 1)} м²${darea[i] != null ? " (" + sg(darea[i]) + ")" : ""}`;
    s += `<rect data-tip="${esc(t)}" x="${i * bw}" y="0" width="${bw}" height="${H - pb}" fill="transparent"/>`;
  });
  return s + "</svg>";
}
// средняя цена м² по проектам (линия на проект, свой цвет у каждого; наш – красный), подписи справа;
// наведение подсвечивает линию (значения по месяцам), клик закрепляет (остальные приглушаются)
const MLCOL = ["#1f6fd1", "#f08c00", "#2b9a3e", "#8a4fd1", "#00a3b4", "#a0642d", "#d6409f", "#7a8a1e", "#1d3a8a", "#d9a400", "#0f766e", "#6b7280", "#9d7be6", "#5b3a1a"];
const isOur = (k, p) => p === D.locs[k].our || (k === "md" && p === "Милый дом (BAZA)") || !!(D.locs[k].expo.projects.find(x => x.p === p) || {}).our;
function projColors(k) {  // проект → цвет: порядок экспозиции, затем проекты только со сделками; одинаков на обоих графиках
  const names = [...D.locs[k].expo.projects.map(p => p.p), ...Object.keys(D.locs[k].deals.pmp || {})];
  const C = {}; let i = 0;
  names.forEach(p => { if (p in C) return; C[p] = isOur(k, p) ? "var(--red)" : MLCOL[i++ % MLCOL.length]; });
  return C;
}
function projLines(S, o = {}) {  // S: [{p, our, c, v:[12], n?:[12]}]
  const W = 1000, H = 460, pt = 16, pb = 30, pl = 44, pr = 210, n = M.length;
  const all = S.flatMap(p => p.v).filter(v => v != null);
  let mn = Math.min(...all), mx = Math.max(...all);
  const step = [0.5, 1, 2, 5, 10, 20, 25, 50].find(s => (mx - mn) / s <= 7) || 100;
  mn = Math.floor(mn / step) * step; mx = Math.ceil(mx / step) * step; if (mx === mn) mx += step;
  const cw = (W - pl - pr - 16) / (n - 1), X = i => pl + 8 + i * cw, Y = v => pt + (mx - v) / (mx - mn) * (H - pt - pb);
  const cnt = (p, i) => p.n ? ` (${p.n[i]} ${plural(p.n[i], "сделка", "сделки", "сделок")})` : p.lst && p.lst[i] != null && Math.abs(p.lst[i] - p.v[i]) >= 0.05 ? ` (по прайсу ${nf(p.lst[i])})` : "";
  let s = `<svg class="chart mlc" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || "")}">`;
  for (let v = mn; v <= mx + 1e-9; v += step) s += `<line class="gl" x1="${pl}" x2="${W - pr + 4}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end">${step < 1 ? nf(v) : n0(v)}</text>`;
  M.forEach((l, i) => {
    const rows = S.filter(p => p.v[i] != null).sort((a, b) => b.v[i] - a.v[i]);
    const t = `${mlab(l)}, ${o.what || "средняя цена м²"}, ${o.unit || "тыс. ₽"}\n` + rows.map(p => `${p.our ? "● " : ""}${p.p} – ${nf(p.v[i])}${cnt(p, i)}`).join("\n");
    s += `<text x="${X(i)}" y="${H - 8}" text-anchor="middle">${esc(l)}</text><rect data-tip="${esc(t)}" x="${X(i) - cw / 2}" y="0" width="${cw}" height="${H - pb}" fill="transparent"/>`;
  });
  // подписи справа у последней точки, раздвинутые по вертикали
  const last = S.map(p => { const v = p.v; let i = v.length - 1; while (v[i] == null) i--; return { i, v: v[i], y: Y(v[i]) }; });
  const ord = [...last].sort((a, b) => a.y - b.y), gap = 15;
  ord.forEach((q, j) => { q.ly = Math.max(q.y, j ? ord[j - 1].ly + gap : pt); });
  if (ord.length && ord[ord.length - 1].ly > H - pb) for (let j = ord.length - 1; j >= 0; j--) ord[j].ly = Math.min(ord[j].ly, j === ord.length - 1 ? H - pb : ord[j + 1].ly - gap);
  const short = (t, m = 24) => t.length > m ? t.slice(0, m - 1).trim() + "…" : t;  // с пометкой месяца – короче
  const lines = S.map((p, j) => {
    const v = p.v, L0 = last[j];
    let d = "", ok = false;
    v.forEach((x, i) => { if (x == null) { ok = false; return; } d += (ok ? "L" : "M") + X(i).toFixed(1) + " " + Y(x).toFixed(1); ok = true; });
    let g = `<g class="mlp${p.our ? " our" : ""}" data-mlp="${j}" style="--c:${p.c}" data-tip="${esc(p.p + (p.our ? " (наш проект)" : "") + (L0.i < n - 1 ? `\nпоследнее значение – ${mlab(M[L0.i])}` : "") + "\nНаведите – значения по месяцам, клик – закрепить")}">`;
    g += `<path class="hit" d="${d}"/><path class="ln" d="${d}"/>`;
    v.forEach((x, i) => {
      if (x == null) return;
      const iso = (i === 0 || v[i - 1] == null) && (i === n - 1 || v[i + 1] == null);  // одиночная точка (без соседей) видна всегда
      g += `<circle${iso ? ' class="iso"' : ""} cx="${X(i).toFixed(1)}" cy="${Y(x).toFixed(1)}" r="${p.our ? 4 : 3.5}"><title>${esc(p.p + ", " + mlab(M[i]) + ": " + nf(x) + cnt(p, i))}</title></circle><text class="pv" x="${X(i).toFixed(1)}" y="${(Y(x) - 9).toFixed(1)}" text-anchor="middle">${nf(x)}</text>`;
    });
    const lx = X(L0.i) + 8, ex = W - pr + 10;
    g += `<path class="lead" d="M${lx} ${L0.y.toFixed(1)}L${ex - 4} ${L0.ly.toFixed(1)}"/><text class="lb" x="${ex}" y="${(L0.ly + 4).toFixed(1)}">${esc(short(p.p, L0.i < n - 1 ? 20 : 24))} <tspan>${nf(L0.v)}${L0.i < n - 1 ? " (" + MSH[(L0.i + 11) % 12] + ")" : ""}</tspan></text>`;
    return { our: p.our, g: g + "</g>" };
  });
  s += lines.filter(x => !x.our).map(x => x.g).join("") + lines.filter(x => x.our).map(x => x.g).join("");  // наш – поверх
  return s + "</svg>";
}
function projDiscHist(k, ish, what) {  // проект → цена м² (тыс. ₽) или бюджет лота (what="budget", млн ₽) экспозиции по месяцам с доп. скидками «Исх» (по корпусам)
  const L = D.locs[k], items = ish.lst.map(i => [i, resolveItem(i, L.projects)]).filter(x => x[1]), out = {};
  L.expo.projects.forEach(p => {
    const ks = p.hist && p.hist.ks;
    if (!ks) return;
    const dk = {};
    Object.keys(ks).forEach(kk => {
      const it = items.find(([, g]) => g[0] === p.p && (!g[1] || g[1].includes(kk)));
      dk[kk] = plookup(ish.disc, it ? it[0] : p.p, p.p)[1] || 0;
    });
    out[p.p] = M.map((_, i) => {
      let a = 0, c = 0, n = 0;
      Object.entries(ks).forEach(([kk, v]) => { if (v[i]) { a += v[i][0]; c += v[i][1] * (1 - dk[kk]); n += v[i][2] || 0; } });
      if (what === "budget") return n ? Math.round(100 * c / n / 1000) / 100 : null;
      return a ? Math.round(10 * c / a) / 10 : null;
    });
  });
  return out;
}
const MLMODE = (() => { try { return JSON.parse(localStorage.getItem("ezh_mlmode")) || {}; } catch (e) { return {}; } })();  // «expo»/«deals» → "price" | "budget" (выбор переключателя, общий для локаций, хранится в браузере)
function projLinesCard(k, kind) {
  const L = D.locs[k], C = projColors(k), bud = MLMODE[kind] === "budget";
  let S, title, note;
  if (kind === "deals") {
    const pmp = L.deals.pmp || {}, pm = L.deals.pm || {}, pmb = L.deals.pmb || {};
    S = Object.keys(pmp).filter(p => pmp[p].some(v => v != null)).map(p => ({ p, our: isOur(k, p), c: C[p], v: bud ? pmb[p] || M.map(() => null) : pmp[p], n: pm[p] }));
    title = bud ? "Сделки: средний бюджет лота по проектам, млн ₽" : "Сделки: средняя цена м² по проектам, тыс. ₽";
    note = (bud ? "Средний бюджет сделки проекта за месяц (сумма бюджетов / число сделок), млн руб." : "Средняя цена м² сделок проекта за месяц (бюджет / площадь).") +
      ` Месяцы без сделок – разрыв линии; ${bud ? "бюджет" : "цена"} по 1–2 сделкам случаен${bud ? "" : "а"} – число сделок в подсказке. Доп. скидки к сделкам не применяются.`;
  } else {
    const ish = curIsh(), DH = projDiscHist(k, ish, bud ? "budget" : "price");
    const lstB = p => M.map((_, i) => { let c = 0, n = 0; Object.values(p.hist.ks || {}).forEach(v => { if (v[i]) { c += v[i][1]; n += v[i][2] || 0; } }); return n ? Math.round(100 * c / n / 1000) / 100 : null; });
    S = L.expo.projects.filter(p => p.hist && p.hist.price.some(v => v != null)).map(p => {
      const lst = bud ? lstB(p) : p.hist.price;
      return { p: p.p, our: p.our, c: C[p.p], v: DH[p.p] || lst, lst };
    });
    title = bud ? "Экспозиция: средний бюджет лота по проектам с учётом доп. скидок, млн ₽" : "Экспозиция: средняя цена м² по проектам с учётом доп. скидок, тыс. ₽";
    note = (bud ? "Средний бюджет лота в экспозиции проекта на последний день месяца (сумма стоимостей / число лотов), млн руб.," : "Средняя цена м² экспозиции проекта на последний день месяца (взвешенная по площади)") +
      " с учётом доп. скидок из листа «Исх» «Ежемес. отчета» – по очередям и корпусам, как в плашке «Средняя цена м²». Скидки в «Исх» – текущие, они применены к составу экспозиции каждого месяца. " +
      (bud ? "Бюджет по прайсу" : "Цена по прайсу") + " – в подсказке при наведении на месяц." + (k === "pulman" ? " Пульман – только ноябрь." : "");
  }
  S = S.filter(p => p.v.some(v => v != null));
  if (!S.length) return "";
  if (kind !== "deals") note = "";
  else note += " Наш проект – красный. Наведите на линию или название – значения по месяцам; клик закрепляет проекты (остальные приглушаются), повторный клик – снимает. Наведите на месяц – значения всех проектов.";
  const seg = `<div class="seg mlmode" role="group" aria-label="Показатель">${[["price", "Цена м², тыс. руб."], ["budget", "Бюджет лота, млн руб."]].map(([m, t]) => `<button type="button" data-mlmode="${m}" class="${(bud ? "budget" : "price") === m ? "on" : ""}">${t}</button>`).join("")}</div>`;
  return `<div class="card mlcard" data-k="${k}" data-kind="${kind}"><div class="mlhead"><h3>${title}</h3>${seg}</div><div class="mlwrap"><div class="mlchips"><span class="mlhint">Проекты:</span>${S.map((p, j) => `<button type="button" class="mlchip${p.our ? " our" : ""}" data-mlp="${j}" style="--c:${p.c}"><i></i>${esc(p.p)}</button>`).join("")}<button type="button" class="mlclr" hidden>Сбросить</button></div>` +
    projLines(S, { title, unit: bud ? "млн ₽" : "тыс. ₽", what: (bud ? "средний бюджет лота " : "средняя цена м² ") + (kind === "deals" ? "сделок" : "экспозиции") }) + `</div>${note ? `<div class="note">${note}</div>` : ""}</div>`;
}
document.addEventListener("click", e => {  // переключатель «Цена м² / Бюджет лота» на графиках по проектам
  const b = e.target.closest && e.target.closest("[data-mlmode]");
  if (!b) return;
  const c = b.closest(".mlcard"), kind = c.dataset.kind;
  if (MLMODE[kind] === b.dataset.mlmode || (!MLMODE[kind] && b.dataset.mlmode === "price")) return;
  MLMODE[kind] = b.dataset.mlmode;
  try { localStorage.setItem("ezh_mlmode", JSON.stringify(MLMODE)); } catch (e) {}
  const pins = c.querySelector(".mlwrap").dataset.pins || "", box = c.parentNode, idx = [...box.children].indexOf(c);
  c.outerHTML = projLinesCard(c.dataset.k, kind);
  const w = box.children[idx] && box.children[idx].querySelector(".mlwrap");  // закреплённые проекты сохраняются
  if (w && pins) { w.dataset.pins = pins; mlSync(w); }
});
function mlSync(w) {  // закреплённые проекты → классы
  const pins = new Set((w.dataset.pins || "").split(",").filter(Boolean));
  w.querySelectorAll("[data-mlp]").forEach(el => el.classList.toggle("pin", pins.has(el.dataset.mlp)));
  w.querySelector("svg").classList.toggle("haspin", pins.size > 0);
  w.querySelector(".mlclr").hidden = !pins.size;
}
document.addEventListener("mouseover", e => {
  const w = e.target.closest && e.target.closest(".mlwrap");
  if (!w) return;
  const el = e.target.closest("[data-mlp]"), j = el ? el.dataset.mlp : null;
  w.querySelector("svg").classList.toggle("hasf", j != null);
  w.querySelectorAll("[data-mlp]").forEach(x => x.classList.toggle("hl", x.dataset.mlp === j));
});
document.addEventListener("mouseout", e => {
  const w = e.target.closest && e.target.closest(".mlwrap");
  if (w && !(e.relatedTarget && w.contains(e.relatedTarget) && e.relatedTarget.closest("[data-mlp]"))) {
    w.querySelector("svg").classList.remove("hasf"); w.querySelectorAll(".hl").forEach(x => x.classList.remove("hl"));
  }
});
document.addEventListener("click", e => {
  const w = e.target.closest && e.target.closest(".mlwrap");
  if (!w) return;
  if (e.target.closest(".mlclr")) { w.dataset.pins = ""; mlSync(w); return; }
  const el = e.target.closest("[data-mlp]");
  if (!el) return;
  const pins = new Set((w.dataset.pins || "").split(",").filter(Boolean)), j = el.dataset.mlp;
  pins.has(j) ? pins.delete(j) : pins.add(j);
  w.dataset.pins = [...pins].join(",");
  mlSync(w);
});
// пузырьковая: x – число сделок, y – приведённая цена, площадь круга – объём экспозиции, штриховка – чистовая отделка
function bubble(items, o = {}) {
  const W = 1000, H = o.h || 600, pl = 64, pr = 20, pt = 30, pb = 50, id = "hatch-" + (o.id || "b");
  const xmax = Math.max(...items.map(it => it.x)) + 1, ys = items.map(it => it.y);
  const y0 = Math.floor((Math.min(...ys) - 4) / 5) * 5, y1 = Math.ceil((Math.max(...ys) + 4) / 5) * 5;
  // одна-две точки с очень большим числом сделок сжимают остальные к нулю – тогда шкала X корневая
  const xs = items.map(it => it.x).sort((a, b) => a - b), p75 = xs[Math.floor(xs.length * 0.75)] || 1, sq = xs[xs.length - 1] > 2.5 * p75;
  const tx_ = x => sq ? Math.sqrt(x) : x;
  const X = x => pl + 14 + tx_(x) / tx_(xmax) * (W - pl - pr - 14), Y = y => pt + (y1 - y) / (y1 - y0) * (H - pt - pb);
  const emax = Math.max(1, ...items.map(it => it.size || 0)), RMAX = 40, RMIN = 7;
  const rad = it => Math.max(RMIN, Math.sqrt((it.size || 0) / emax) * RMAX);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || "")}">`;
  s += `<defs><pattern id="${id}" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--card)"/><line x1="0" y1="0" x2="0" y2="7" stroke="var(--blue)" stroke-width="2.6"/></pattern>` +
    `<pattern id="${id}-our" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--card)"/><line x1="0" y1="0" x2="0" y2="7" stroke="var(--red)" stroke-width="2.6"/></pattern></defs>`;
  const ystep = (y1 - y0) / 5 >= 10 ? 10 : 5;
  for (let y = y0; y <= y1; y += ystep) s += `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${Y(y)}" y2="${Y(y)}"/><text x="${pl - 8}" y="${Y(y) + 4}" text-anchor="end">${nf(y, 0)}</text>`;
  const xt = sq ? [0, 1, 2, 3, 5, 10, 15, 20, 30, 40, 50, 75, 100].filter(x => x <= xmax) : (() => { const st = xmax > 24 ? 5 : xmax > 12 ? 2 : 1, a = []; for (let x = 0; x <= xmax; x += st) a.push(x); return a; })();
  xt.forEach(x => s += `<text x="${X(x)}" y="${H - pb + 18}" text-anchor="middle">${x}</text>`);
  s += `<text x="${(pl + W - pr) / 2}" y="${H - 8}" text-anchor="middle" style="fill:var(--ink2)">${esc((o.xlab || "") + (sq ? " (шкала сжата к большим значениям)" : ""))}</text>`;
  if (o.ylab) s += `<text x="${pl - 40}" y="${pt - 14}" style="fill:var(--ink2)">${esc(o.ylab)}</text>`;
  if (o.ref != null) s += `<line x1="${pl}" x2="${W - pr}" y1="${Y(o.ref)}" y2="${Y(o.ref)}" stroke="var(--ink3)" stroke-width="1" stroke-dasharray="5 4"/>`;
  // круги: большие – снизу, маленькие – поверх
  const B = items.map(it => ({ it, cx: X(it.x), cy: Y(it.y), r: rad(it) })).sort((a, b) => b.r - a.r || a.it.y - b.it.y);
  B.forEach(b => {
    const c = b.it.our ? "var(--red)" : "var(--blue)", fill = b.it.hatch ? `url(#${id}${b.it.our ? "-our" : ""})` : b.it.our ? "var(--red)" : "var(--blue2)";
    s += `<circle data-tip="${esc(b.it.tip || "")}" cx="${b.cx}" cy="${b.cy}" r="${b.r}" fill="${fill}" fill-opacity="${b.it.hatch || b.it.our ? 1 : 0.9}" stroke="${c}" stroke-width="1.5"${b.it.size ? "" : ' stroke-dasharray="3 2"'}/>`;
  });
  // % внутри круга – если центр не закрыт меньшим кругом (они рисуются поверх) и рядом нет другого % внутри
  const inside = new Set();
  B.slice().sort((p, q) => q.r - p.r).forEach(b => {
    if (!b.it.pct || b.r < 17) return;
    if (B.some(q => q !== b && q.r < b.r && Math.hypot(q.cx - b.cx, q.cy - b.cy) < q.r + 14)) return;
    if ([...inside].some(q => Math.abs(q.cx - b.cx) < 44 && Math.abs(q.cy - b.cy) < 20)) return;
    inside.add(b);
  });
  // подписи: имя (до 2 строк) + значение; место подбирается вокруг круга (8 направлений, 4 расстояния), дальняя – с выноской
  const boxes = [], fs = 12.5, lh = 15, ANG = [-90, 90, 0, 180, -45, -135, 45, 135], DST = [3, 16, 34, 60, 90, 125];
  const over = (a, c) => Math.max(0, Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0)) * Math.max(0, Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0));
  const circOver = (bx, q) => {  // площадь пересечения прямоугольника с кругом (оценка по сетке 4×4)
    let n = 0; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = bx.x0 + (i + .5) * (bx.x1 - bx.x0) / 4, y = bx.y0 + (j + .5) * (bx.y1 - bx.y0) / 4; if (Math.hypot(x - q.cx, y - q.cy) < q.r + 2) n++; }
    return n / 16 * (bx.x1 - bx.x0) * (bx.y1 - bx.y0);
  };
  let lead = "", txt = "";
  B.slice().sort((p, q) => q.it.our - p.it.our || q.r - p.r).forEach(b => {
    const lines = wrapLabel(b.it.label, 26, 3), val = nf(b.it.y) + (b.it.pct && !inside.has(b) ? ` (${b.it.pct})` : "");
    const w = Math.max(...lines.map(t => tw(t, fs)), tw(val, fs)) + 6, h = (lines.length + 1) * lh;
    let best = null;
    DST.forEach((d, di) => ANG.forEach((ang, ai) => {
      const c = Math.cos(ang * Math.PI / 180), sn = Math.sin(ang * Math.PI / 180);
      const mx = b.cx + c * (b.r + d + w / 2 * Math.abs(c)), my = b.cy + sn * (b.r + d + h / 2 * Math.abs(sn));
      const bx = { x0: mx - w / 2, y0: my - h / 2, x1: mx + w / 2, y1: my + h / 2 };
      let pen = di * 260 + ai * 25;
      if (bx.x0 < pl || bx.x1 > W - pr || bx.y0 < 0 || bx.y1 > H - pb) pen += 1e7;
      boxes.forEach(q => pen += over(bx, q) * 60);
      B.forEach(q => pen += circOver(bx, q) * (q === b ? 60 : 4));
      if (!best || pen < best.pen) best = { pen, bx, c, sn, d };
    }));
    const { bx, c, sn, d } = best; boxes.push(bx);
    if (d > 10) {  // выноска от края круга к подписи
      const ex = b.cx + c * b.r, ey = b.cy + sn * b.r, tx = Math.min(Math.max(ex, bx.x0), bx.x1), ty = Math.min(Math.max(ey, bx.y0), bx.y1);
      lead += `<line x1="${ex}" y1="${ey}" x2="${tx}" y2="${ty}" stroke="var(--ink3)" stroke-width="1"/>`;
    }
    const tx = (bx.x0 + bx.x1) / 2, col = b.it.our ? "fill:var(--red);" : "fill:var(--ink);", halo = "paint-order:stroke;stroke:var(--card);stroke-width:3px;";
    lines.forEach((t, i) => txt += `<text x="${tx}" y="${bx.y0 + lh * (i + 1) - 3}" text-anchor="middle" pointer-events="none" style="${col}${halo}font-weight:600;font-size:${fs}px">${esc(t)}</text>`);
    txt += `<text x="${tx}" y="${bx.y0 + lh * (lines.length + 1) - 3}" text-anchor="middle" pointer-events="none" style="${col}${halo}font-size:${fs}px">${val}</text>`;
  });
  inside.forEach(b => txt += `<text x="${b.cx}" y="${b.cy + 5}" text-anchor="middle" pointer-events="none" style="fill:${b.it.our ? "#fff" : "#14213d"};font-weight:700;font-size:13px;${b.it.hatch ? "paint-order:stroke;stroke:var(--card);stroke-width:4px;fill:var(--ink)" : ""}">${b.it.pct}</text>`);
  s += lead + txt;
  return s + "</svg>";
}
const mlab = l => String(l).replace(/^([а-яё]+)\s/i, (m, a) => a.toLowerCase() === "май" ? a + " " : a + ". ");
// круговая (кольцевая) диаграмма: доли по комнатности; цвета – от светлого (студии) к тёмному (4-комн+)
function pie(items, o = {}) {
  const W = o.w || 600, H = o.h || 260, cx = 130, cy = H / 2, R = 108, r0 = 62, tot = items.reduce((a, it) => a + it.value, 0) || 1;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || "")}">`, a = -Math.PI / 2;
  const pt = (ang, rr) => [cx + rr * Math.cos(ang), cy + rr * Math.sin(ang)].map(v => v.toFixed(2)).join(" ");
  items.forEach(it => {
    const da = it.value / tot * 2 * Math.PI, b = a + da, big = da > Math.PI ? 1 : 0, tip = `${it.label}: ${n0(it.value)} шт. (${n0(100 * it.value / tot)}%)`;
    const d = da >= 2 * Math.PI - 1e-6
      ? `M${pt(a, R)}A${R} ${R} 0 1 1 ${pt(a + Math.PI, R)}A${R} ${R} 0 1 1 ${pt(a, R)}M${pt(a, r0)}A${r0} ${r0} 0 1 0 ${pt(a + Math.PI, r0)}A${r0} ${r0} 0 1 0 ${pt(a, r0)}Z`
      : `M${pt(a, R)}A${R} ${R} 0 ${big} 1 ${pt(b, R)}L${pt(b, r0)}A${r0} ${r0} 0 ${big} 0 ${pt(a, r0)}Z`;
    s += `<path data-tip="${esc(tip)}" d="${d}" fill="${it.color}" stroke="var(--card)" stroke-width="2" fill-rule="evenodd"/>`;
    const m = (a + b) / 2, share = it.value / tot;
    if (share >= 0.07) s += `<text x="${cx + (R + r0) / 2 * Math.cos(m)}" y="${cy + (R + r0) / 2 * Math.sin(m) + 4}" text-anchor="middle" pointer-events="none" style="font-weight:600;font-size:11.5px;fill:${it.ink}">${n0(100 * share)}%</text>`;
    a = b;
  });
  s += `<text class="v" x="${cx}" y="${cy + 2}" text-anchor="middle" style="font-size:22px">${n0(tot)}</text><text x="${cx}" y="${cy + 20}" text-anchor="middle">${esc(o.center || "")}</text>`;
  const lx = 280, ly = cy - (items.length - 1) * 17;
  items.forEach((it, k) => {
    const y = ly + k * 34;
    s += `<g data-tip="${esc(`${it.label}: ${n0(it.value)} шт. (${n0(100 * it.value / tot)}%)`)}"><rect x="${lx}" y="${y - 9}" width="14" height="14" rx="3" fill="${it.color}"/>`;
    s += `<text x="${lx + 24}" y="${y + 3}" style="fill:var(--ink)">${esc(it.label)}</text><text class="v" x="${W - 8}" y="${y + 3}" text-anchor="end">${n0(it.value)} шт. <tspan style="fill:var(--ink3);font-weight:400">(${n0(100 * it.value / tot)}%)</tspan></text>`;
    s += `<rect x="${lx}" y="${y - 16}" width="${W - lx}" height="32" fill="transparent"/></g>`;
  });
  return s + "</svg>";
}
const ROOMC = ["var(--r0)", "var(--r1)", "var(--r2)", "var(--r3)", "var(--r4)"], ROOMINK = ["#14213d", "#14213d", "#fff", "#fff", "#fff"];
function wrapLabel(s, n, maxLines = 3) {
  // длинные слова с дефисом можно переносить после дефиса («(Синара-» / «Девелопмент)»)
  const w = String(s).split(" ").flatMap(t => t.length > n && t.includes("-") ? t.split(/(?<=-)/).map((p, i) => i ? "\u0001" + p : p) : [t]), out = [];
  let cur = "";
  w.forEach(t => {
    const glue = t[0] === "\u0001", tt = glue ? t.slice(1) : t, next = cur ? cur + (glue ? "" : " ") + tt : tt;
    if (next.length > n && cur) { out.push(cur); cur = tt; } else cur = next;
  });
  if (cur) out.push(cur);
  return out.slice(0, maxLines);
}
function table(head, rows, o = {}) {
  let s = `<div class="tw"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>`;
  rows.forEach(r => s += `<tr class="${r.cls || ""}">${r.cells.map(c => typeof c === "object" && c ? `<td class="${c.c || ""}"${c.t ? ` title="${esc(c.t)}"` : ""}>${c.v}</td>` : `<td>${c ?? ""}</td>`).join("")}</tr>`);
  return s + "</tbody></table></div>";
}
const card = (t, body, note) => `<div class="card">${t ? `<h3>${t}</h3>` : ""}${body}${note ? `<div class="note">${note}</div>` : ""}</div>`;
const legend = items => `<div class="legend">${items.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join("")}</div>`;
const kpi = (l, s, v, d, our) => `<div class="kpi"><div class="l">${l}</div><div class="s">${s}</div><div class="v ${our ? "our" : ""}">${v}</div><div class="d">${d || ""}</div></div>`;
const slides = (pages, cap, dir = "oct", mon = "октябрь") => pages.length ? `<div class="slides">${cap ? `<div class="warn">${cap}</div>` : ""}${pages.map(p => `<img loading="lazy" src="${dir}/p${String(p).padStart(3, "0")}.jpg" alt="Слайд ${p} отчёта за ${mon} 2026">`).join("")}</div>` : "";
const OCTCAP = "Слайды перенесены из отчёта за октябрь 2026 без изменений: в выгрузках Объектива этих данных нет. Условия продаж на них — на ноябрь 2026 (собраны в конце октября).";

// ---------- условия продаж (Power BI BAZA, стр. «Акции»; cond.js – tools/conditions.py) ----------
const CTYPES = [["Скидка", "Скидки"], ["Ипотека", "Ипотека"], ["Рассрочка", "Рассрочки"], ["Бонус", "Бонусы"]];
const MSH = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
const cdate = s => { if (!s) return ""; const [y, m, d] = s.split("-"); return `${+d} ${MSH[+m - 1]} ${y.slice(2)}`; };
const ctext = s => esc(s).replace(/\n/g, "<br>");
function condSection(k) {
  const C = window.COND, L = C && C.locs[k];
  if (!L) return OCT[k].cond.length ? `<h2>Условия продаж</h2>` + slides(OCT[k].cond, OCTCAP) : "";
  // только условия текущего месяца; выделяются новые – которых не было в прошлом месяце (в т.ч. с изменённым текстом)
  const our = D.locs[k].our, F = C.f, isNew = x => x.st === "new" || x.st === "changed";
  let h = `<h2>Условия продаж</h2><div class="asof">Действующие акции за ${C.month_name.toLowerCase()} по Power BI BAZA (выгрузка ${C.updated})</div>`;
  h += `<div class="legend cleg"><span><i class="c-new"></i>новое условие – не было в ${F.prev_prep}</span></div>`;
  CTYPES.forEach(([t, title]) => {
    const rows = L.items.filter(x => x.t === t && x.st !== "prev");
    if (!rows.length) return;
    const pj = [...new Set(rows.map(x => x.p))].sort((a, b) => a.localeCompare(b, "ru")), nn = rows.filter(isNew).length;
    let body = "";
    pj.forEach(p => rows.filter(x => x.p === p).sort((a, b) => (a.s || "").localeCompare(b.s || "")).forEach((x, i) => {
      body += `<tr class="${isNew(x) ? "c-new" : ""}${i === 0 ? " c-first" : ""}"><td class="cp${p === our ? " our" : ""}">${i === 0 ? pjl(k, p) : ""}</td><td>${cdate(x.s)}</td><td>${cdate(x.f)}</td><td class="cd">${ctext(x.d)}</td></tr>`;
    }));
    h += card(`Действующие акции: ${title.toLowerCase()} <span class="note" style="font-weight:400">· ${rows.length}${nn ? "; новых – " + nn : ""}</span>`,
      `<div class="tw"><table class="cond"><thead><tr><th>Проект</th><th>Дата начала</th><th>Дата окончания</th><th>Описание</th></tr></thead><tbody>${body}</tbody></table></div>`);
  });
  return h;
}

// ---------- конкуренты: общая информация (compinfo.js – tools/compinfo.py из pptx отчёта) ----------
const CI_ALIAS = { "компаунд пр т мира": "Проспект Мира. Компаунд", "дом милый дом": "Милый дом (BAZA)" };
function ciProj(k, name) {  // название из таблицы отчёта → проект сайта (для карточки проекта)
  const P = D.locs[k].map.map(m => m.p), n = pnorm(name);
  if (CI_ALIAS[n] && P.includes(CI_ALIAS[n])) return CI_ALIAS[n];
  return P.find(p => pnorm(p) === n) || P.find(p => pnorm(p.replace(/\s*\(.*\)/, "")) === n) || P.find(p => pnorm(p).includes(n)) || null;
}
function compTable(k) {
  const C = window.COMPINFO, R = C && C.locs[k];
  if (!R || !R.length) return NOVCOMP[k].length ? slides(NOVCOMP[k], "Общая информация о конкурентах – из отчёта за ноябрь 2026.", "nov", "ноябрь") : "";
  const L = D.locs[k], cols = C.cols, cell = (c, v) => `<td class="ci-${c}">${esc(v || "—").replace(/\n/g, "<br>")}</td>`;
  const body = R.map(r => {
    if (r.sec) return `<tr class="ci-sec"><td colspan="${cols.length}">${esc(r.sec)}</td></tr>`;
    const p = ciProj(k, r.p), our = p === L.our || (p && D.locs[k].map.find(m => m.p === p && m.our));
    return `<tr class="${our ? "our" : ""}"><td class="ci-p">${p ? pjl(k, p, esc(r.p)) : esc(r.p)}</td>${cols.slice(1).map(([c]) => cell(c, r[c])).join("")}</tr>`;
  }).join("");
  return card("Конкуренты. Общая информация", `<div class="tw"><table class="ci"><thead><tr>${cols.map(([, t]) => `<th>${t}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table></div>`);
}

// ---------- агентское вознаграждение (тарифная карта Нмаркет.ПРО; av.js – tools/agent_fee.py) ----------
function avSection(k) {
  const A = window.AV, R = A && A.locs[k];
  if (!R || !R.length) return "";
  const lines = (v, c) => v.map(l => /^\(.*\)$/.test(l) ? `<div class="q">${esc(l)}</div>` : `<div${c ? ` class="${c}"` : ""}>${esc(l)}</div>`).join("");
  const was = v => v.length > 3 ? `<details class="was"><summary>ранее</summary>${lines(v)}</details>` : `<div class="was">ранее: ${esc(v.join("; "))}</div>`;
  const arr = r => r.dir === "up" ? `<td class="ar up" title="АВ повысилось">▲</td>` : r.dir === "down" ? `<td class="ar dn" title="АВ снизилось">▼</td>` : `<td class="ar"></td>`;
  const body = R.map(r => {
    let v;
    if (r.st === "na") v = "Не работают с АН"; // нет в тарифной карте Нмаркет.ПРО
    else v = lines(r.v, r.st === "changed" ? "ch" : "") + (r.st === "changed" && r.prev ? was(r.prev) : "");
    return `<tr><td class="ap${r.our ? " our" : ""}">${pjl(k, r.p)}</td><td class="ad">${esc(r.dev || "")}</td>${arr(r)}<td class="av">${v}</td></tr>`;
  }).join("");
  const nch = R.filter(r => r.st === "changed").length, cmp = R.some(r => r.st === "same" || r.st === "changed");
  let h = `<h2>Агентское вознаграждение</h2><div class="asof">Тарифная карта Нмаркет.ПРО на ${A.date}, только квартиры; условия по коммерции, паркингу и кладовым не показаны.` +
    (cmp ? ` <span style="color:var(--red);font-weight:600">Красным</span> – изменились ставки (%) по сравнению с ${esc(A.prev_src)}${nch ? ` (${nch} ${plural(nch, "проект", "проекта", "проектов")})` : " (изменений нет)"}.` : " Сравнения с прошлым месяцем нет: в прошлом отчёте этой локации не было.") + `</div>`;
  h += card("Размер агентского вознаграждения", `<div class="tw"><table class="av"><thead><tr><th>Проект</th><th>Застройщик</th><th></th><th>Размер АВ (только на квартиры)</th></tr></thead><tbody>${body}</tbody></table></div>`);
  return h;
}

// ---------- тексты выводов ----------
function list(arr, f) { return arr.map(f).join(", "); }
function plural(n, a, b, c) { const m = n % 100, k = n % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; }
const lots = n => plural(n, "лот", "лота", "лотов");
const uniq = a => [...new Set(a)];
// список проектов с отклонением; длинный – укорачивается до n самых сильных
const capList = (a, f, n = 5) => a.length > n ? `${a.length} ${plural(a.length, "проект", "проекта", "проектов")}, сильнее всего – ${list(a.slice(0, n), f)}` : list(a, f);
const RLOC = { "Студия": "студии" };
const med = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
// выводы по экспозиции: объём, комнатность, цены (по прайсу и со скидками), позиция нашего проекта, изменения цен, приведённые цены
function expoText(k) {
  const L = D.locs[k], E = L.expo, t = E.rooms[E.rooms.length - 1], our = L.our, P = E.projects, pul = k === "pulman";
  const comp = P.filter(p => p.n_prev != null && !(pul && p.our));
  const ch = comp.filter(p => !p.our).map(p => ({ p: p.p, d: p.n - p.n_prev })).filter(x => x.d);
  const dec = ch.filter(x => x.d < 0).sort((a, b) => a.d - b.d).slice(0, 5), inc = ch.filter(x => x.d > 0).sort((a, b) => b.d - a.d).slice(0, 3);
  const op = P.find(p => p.our), ish = curIsh(), F = projDisc(k, ish), o = {};
  // объём
  let b = `По итогам ноября 2026 объём предложения квартир в локации${pul ? " (конкуренты)" : ""} ${verb(t.dn, "вырос", "снизился", "практически не изменился")} и составил ${n0(t.n)} кв. (в октябре – ${n0(t.n_prev)} в текущем составе проектов).`;
  if (dec.length) b += ` Наибольшее сокращение – ${list(dec, x => `${x.p} (${sgi(x.d)})`)}`;
  if (inc.length) b += `${dec.length ? "; рост" : " Рост"} – ${list(inc, x => `${x.p} (${sgi(x.d)})`)}`;
  b += ".";
  if (op) {
    const st = ((E.series[CUR].why || {}).main || []).find(x => x.p === our && x.corp);
    b += pul ? ` Наш проект Пульман – ${op.n} ${lots(op.n)} в продаже (статус «Свободно»), ${nf(op.share)}% экспозиции локации.`
      : ` Наш проект ${our} – ${op.n} ${lots(op.n)} (${op.n_prev != null ? sgi(op.n - op.n_prev) + " за месяц" : "—"}${st ? `: старт продаж – ${st.corp.join(", ")}` : ""}), ${nf(op.share)}% экспозиции локации.`;
  }
  o.vol = b;
  // комнатность: структура и самые заметные изменения (то же правило, что выделение в таблице)
  const rs = E.rooms.filter(r => r.room !== "Всего").map(r => ({ r: r.room, s: 100 * r.n / t.n })).sort((a, b) => b.s - a.s);
  let r = `Наибольший объём экспозиции приходится на ${RLOC[rs[0].r] || rs[0].r} и ${RLOC[rs[1].r] || rs[1].r} – ${n0(rs[0].s)}% и ${n0(rs[1].s)}% предложения (${n0(rs[0].s + rs[1].s)}% вместе).`;
  const rc = E.rooms.filter(x => x.room !== "Всего" && x.n_prev != null && x.n >= 10 && x.n_prev >= 10).map(x => ({ r: x.room, d: x.n - x.n_prev, dn: x.dn }));
  const mx = Math.max(0, ...rc.map(x => Math.abs(x.d))), big = rc.filter(x => Math.abs(x.d) >= 10 && Math.abs(x.d) >= mx / 2).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
  if (big.length) r += ` Сильнее всего за месяц изменилось предложение: ${list(big, x => `${x.r} ${sgi(x.d)} шт. (${sg(x.dn)})`)}.`;
  o.rooms = r;
  // цена по прайсу и с учётом доп. скидок; изменение по комнатностям
  const T = locDisc(k, ish, pul ? our : null);
  let pr = `Ср. стоимость кв. м в локации${pul ? " (конкуренты)" : ""} по прайсам ${verb(t.dprice, "выросла", "снизилась", "практически не изменилась")} – ${nf(t.price)} тыс. руб./кв. м при средней площади ${nf(t.area)} кв. м (в октябре – ${nf(t.price_prev)} тыс. руб./кв. м, ${nf(t.area_prev)} кв. м).`;
  if (T && T.d > 1e-6) pr += ` С учётом доп. скидок застройщиков (лист «Исх») – ${nf(T.price)} тыс. руб./кв. м: скидки в среднем ${nf(100 * T.d)}% от стоимости предложения.`;
  const rp = E.rooms.filter(x => x.room !== "Всего" && x.n >= 10 && x.n_prev >= 10 && x.dprice != null), rpm = rp.filter(x => Math.abs(x.dprice) >= 0.5);
  if (rp.length >= 3 && rpm.length) {
    const dn = rp.filter(x => x.dprice <= -0.5).length, up = rp.filter(x => x.dprice >= 0.5).length;
    pr += (dn === rp.length ? " Цены снизились по всем комнатностям: " : up === rp.length ? " Цены выросли по всем комнатностям: " : " По комнатности: ") + list(rpm, x => `${x.room} ${sg(x.dprice)}`) + ".";
  }
  o.price = pr;
  // самые дорогие / дешёвые, место нашего проекта по прайсу и с учётом скидок
  const bp = P.filter(p => p.n >= 5 && !p.our).sort((a, b) => b.price - a.price);
  if (bp.length > 1) {
    let s = `Самые дорогие квартиры в экспозиции – в проектах «${bp[0].p}» (${nf(bp[0].price)} тыс. руб./кв. м) и «${bp[1].p}» (${nf(bp[1].price)}), самые дешёвые – в проекте «${bp[bp.length - 1].p}» (${nf(bp[bp.length - 1].price)}).`;
    if (op) {
      const pool = P.filter(p => p.n >= 5), dpr = p => F[p.p] ? F[p.p].price : p.price;
      const r1 = pool.slice().sort((a, b) => b.price - a.price).findIndex(p => p.our) + 1, r2 = pool.slice().sort((a, b) => dpr(b) - dpr(a)).findIndex(p => p.our) + 1;
      s += ` Наш проект ${our}: ${nf(op.price)} тыс. руб./кв. м${pul ? "" : op.dprice != null ? ` (${sg(op.dprice)} за месяц)` : ""}${F[our] ? `, со скидкой ${nf(100 * F[our].d)}% – ${nf(F[our].price)}` : ""}; ${r1}-е место из ${pool.length} по цене` + (r2 !== r1 ? ` (с учётом доп. скидок – ${r2}-е)` : "") + ".";
    }
    o.rank = s;
  }
  // изменения цен по проектам и причина изменения цены нашего проекта
  const up = comp.filter(p => p.dprice >= 0.5).sort((a, b) => b.dprice - a.dprice), dn = comp.filter(p => p.dprice <= -0.5).sort((a, b) => a.dprice - b.dprice);
  let s = "";
  if (up.length) s += `Рост средней цены экспозиции: ${list(up, p => `${p.p} ${sg(p.dprice)} (${nf(p.price)})`)}. `;
  if (dn.length) s += `Снижение: ${list(dn, p => `${p.p} ${sg(p.dprice)} (${nf(p.price)})`)}. `;
  s += "В остальных проектах средние цены изменились менее чем на 0,5%; изменение средней цены отражает и переоценку, и смену состава лотов в продаже.";
  if (op && op.why && !pul) { const w = whyText(op.why); if (w) s += ` ${our} ${sg(op.dprice)}: ${w}.`; }
  o.chg = s;
  // приведённые цены экспозиции
  const PR = L.prived_raw ? computePrived(k, ish) : null;
  if (PR) {
    const b0 = PR.rows.find(x => x.our), oth = PR.rows.filter(x => !x.our), f = x => `${x.name} (${sg0(100 * x.vs)})`;
    const lo = oth.filter(x => x.vs <= -0.005).sort((a, b) => a.vs - b.vs), eq = oth.filter(x => Math.abs(x.vs) < 0.005), hi = oth.filter(x => x.vs >= 0.005).sort((a, b) => a.vs - b.vs);
    let q = `Приведённая цена м² (доп. скидки, отделка white box, площадь ${nf(PR.base_area)} кв. м) у нашего проекта ${PR.base} – ${nf(b0.adj)} тыс. руб.: `;
    q += lo.length ? `дешевле – ${capList(lo, f)}` : "это самая низкая приведённая цена в локации";
    if (eq.length) q += `; на уровне нашего – ${eq.map(x => x.name).join(", ")}`;
    q += hi.length ? `; дороже – ${hi.length} из ${oth.length} (медиана ${sg0(100 * med(hi.map(x => x.vs)))}), ближайшие – ${list(hi.slice(0, 3), f)}.` : "; конкурентов дороже нет.";
    // сравнение с отчётом за прошлый месяц (D.prived_prev – отклонения от нашего проекта, целые %)
    const PV = D.prived_prev && D.prived_prev[k];
    if (PV) {
      const pv = {}; PV.rows.forEach(([n, d, p]) => pv[n] = { d, p });
      const sgi = d => (d > 0 ? "+" : d < 0 ? "–" : "") + Math.abs(d) + "%";
      const cmp = oth.filter(x => pv[x.name]).map(x => ({ x, a: pv[x.name].d, b: Math.round(100 * x.vs) })).map(c => ({ ...c, d: c.b - c.a }));
      const big = cmp.filter(c => Math.abs(c.d) >= 3), u = big.filter(c => c.d > 0).sort((a, b) => b.d - a.d), dn = big.filter(c => c.d < 0).sort((a, b) => a.d - b.d);
      const fc = c => `${c.x.name} (${sgi(c.a)} → ${sgi(c.b)})`;
      const ob = pv[PV.base], cross = cmp.filter(c => c.a > 0 && c.b < 0 || c.a < 0 && c.b > 0);
      q += ` К отчёту за октябрь 2026: приведённая цена нашего проекта – ${ob ? `${nf(ob.p)} → ${nf(b0.adj)} тыс. руб. (${sg(pc(b0.adj, ob.p))}${PV.area && Math.abs(PV.area - PR.base_area) >= 0.05 ? `; площадь приведения в октябре – ${nf(PV.area)} кв. м` : ""})` : nf(b0.adj) + " тыс. руб."}. Относительно нас ` +
        (u.length ? `подорожали – ${list(u, fc)}` : "заметно не подорожал никто") + "; " + (dn.length ? `подешевели – ${list(dn, fc)}` : "заметно не подешевел никто") +
        `; у остальных ${cmp.length - big.length} проектов отклонение изменилось не более чем на 2 п.п.` +
        (cross.length ? ` Поменялись местами с нашим проектом: ${list(cross, fc)}.` : "");
      const gone = PV.rows.filter(([n]) => n !== PV.base && !PR.rows.some(r => r.name === n)), nw = oth.filter(x => !pv[x.name]);
      if (gone.length) q += ` Выбыли из сравнения: ${gone.map(([n, d]) => `${n} (${sgi(d)})`).join(", ")}.`;
      if (nw.length) q += ` Новые в сравнении: ${list(nw, f)}.`;
      if (!q.endsWith(".")) q += ".";
    }
    o.prived = q;
  }
  return o;
}
// наши сделки за месяц: тип оплаты и средняя скидка (взвешенная по цене по прайсу) – «Воронка продаж_Екб»
function ourDealsInfo(k) {
  const L = D.locs[k], P = L.deals.prived, O = P ? P.rows.filter(r => r.proj === L.our) : [];
  if (!O.length) return null;
  const n = O.reduce((a, r) => a + r.n, 0), pay = {}, dn = O.reduce((a, r) => a + (r.disc_n || 0), 0), dw = O.reduce((a, r) => a + (r.disc_w || 0), 0), dl = O.reduce((a, r) => a + (r.disc_l || 0), 0);
  O.forEach(r => Object.entries(r.pay || {}).forEach(([t, c]) => pay[t] = (pay[t] || 0) + c));
  const pn = Object.values(pay).reduce((a, c) => a + c, 0), ORD = ["Ипотека", "100% оплата", "Рассрочка"];
  const pays = Object.entries(pay).sort((a, b) => (ORD.indexOf(a[0]) + 1 || 9) - (ORD.indexOf(b[0]) + 1 || 9) || b[1] - a[1]).map(([t, c]) => `${t === "100% оплата" ? t : t.toLowerCase()} – ${c}`).join(", ");
  return { O, n, pn, pays, dn, dm: dl ? dw / dl : null, cov: m => m < n ? ` (по ${m} из ${n} сделок)` : "" };
}
function dealsText(k) {
  const L = D.locs[k], K = L.deals.kpi, our = L.our, pm = L.deals.pm, R = L.deals.rooms, o = {};
  const ch = Object.entries(pm).filter(([p]) => p !== our).map(([p, v]) => ({ p, a: v[PREV], b: v[CUR], d: v[CUR] - v[PREV] })).filter(x => x.d);
  const dec = ch.filter(x => x.d < 0).sort((a, b) => a.d - b.d).slice(0, 4), inc = ch.filter(x => x.d > 0).sort((a, b) => b.d - a.d).slice(0, 4);
  let b = `В ноябре количество сделок в локации ${verb(K.dn, "выросло", "снизилось", "практически не изменилось")} – ${K.n} шт. (в октябре – ${K.n_prev} шт.).`;
  if (dec.length) b += ` Наибольшее снижение – ${list(dec, x => `${x.p} (${sgi(x.d)}, ${x.a} → ${x.b})`)}`;
  if (inc.length) b += `${dec.length ? "; рост" : " Рост"} – ${list(inc, x => `${x.p} (${sgi(x.d)}, ${x.a} → ${x.b})`)}`;
  o.cnt = b + ".";
  const N = L.deals.nov.filter(p => !p.our);
  if (N.length) {
    let s = `Лидер продаж в ноябре – ${N[0].p} (${N[0].n} ${plural(N[0].n, "сделка", "сделки", "сделок")}, ${N[0].share}% локации)`;
    if (N[1]) s += `, на втором месте – ${N[1].p} (${N[1].n})`;
    if (N[2]) s += `, на третьем – ${N[2].p} (${N[2].n})`;
    s += ".";
    if (k === "pulman") s += " Сделок по Пульману в данных пока нет.";
    else if (K.our_n) {
      const I = ourDealsInfo(k);
      s += ` Наш проект ${our} – ${K.our_n} ${plural(K.our_n, "сделка", "сделки", "сделок")} (в октябре – ${K.our_n_prev})${k === "dnk" ? (DNK_SM ? ", со сделками «Свободы Мысли»" : ", без сделок «Свободы Мысли»") : ""}, ср. цена – ${nf(K.our_price)} тыс. руб./кв. м`;
      s += I && I.pn ? `; тип оплаты: ${I.pays}${I.cov(I.pn)}` : `, доля ипотеки – ${K.our_mort}%`;
      s += I && I.dm != null ? `; средняя скидка – ${nf(Math.abs(I.dm))}%${I.cov(I.dn)}.` : ".";
    } else s += ` По нашему проекту ${our} сделок в ноябре нет (в октябре – ${K.our_n_prev}).`;
    o.lead = s;
  }
  o.price = `Средняя цена сделок за кв. м ${verb(K.dprice, "выросла", "снизилась", "практически не изменилась")} – ${nf(K.price)} тыс. руб. при средней площади ${nf(K.area)} кв. м (в октябре – ${nf(K.price_prev)} тыс. руб. при ${nf(K.area_prev)} кв. м; площадь ${sg(pc(K.area, K.area_prev))}). Ср. бюджет лота – ${nf(K.budget)} млн руб. (в октябре – ${nf(K.budget_prev)} млн руб.).`;
  const sh = ROOMS.map(r => ({ r, a: R[r].cnt[CUR] || 0, b: R[r].cnt[PREV] || 0 })).filter(x => x.a || x.b).sort((a, b) => b.a - a.a);
  o.struct = `Структура спроса: ${list(sh, x => `${x.r} – ${n0(x.a)}% (в октябре – ${n0(x.b)}%)`)}.`;
  o.mort = `Доля ипотечных сделок ${verb(K.mort - K.mort_prev, "выросла", "снизилась", "практически не изменилась", " п.п.")} – ${K.mort}% (в октябре – ${K.mort_prev}%).`;
  // приведённые цены сделок: наш проект и конкуренты с 3 и более сделками
  const P = L.deals.prived;
  if (P && P.rows.some(r => r.our)) {
    const b0 = P.rows.find(r => r.our), oth = P.rows.filter(r => !r.our && r.proj !== our && r.n >= 3);
    const lo = oth.filter(r => r.vs <= -0.005).sort((a, b) => a.vs - b.vs), hi = oth.filter(r => r.vs > -0.005).sort((a, b) => b.vs - a.vs), f = r => `${r.name} (${sg0(100 * r.vs)})`;
    let q = `Приведённая цена сделок (отделка white box, площадь ${nf(P.base_area)} кв. м) у нашего проекта ${esc(P.base)} – ${nf(b0.adj)} тыс. руб./кв. м (${b0.n} ${plural(b0.n, "сделка", "сделки", "сделок")}). Среди конкурентов с 3 и более сделками `;
    q += oth.length ? (hi.length ? `дороже или на уровне нашего – ${capList(hi, f, 4)}` : "дороже нашего нет") + (lo.length ? `; дешевле – ${capList(lo, f, 4)}.` : "; дешевле нашего нет.") : "таких проектов нет.";
    o.prived = q;
  }
  return o;
}
// условия продаж (Power BI) и агентское вознаграждение (Нмаркет.ПРО)
const avRates = a => uniq(((a || []).join(" ").replace(/\d+,\d+\s?%\s*\+\s*\d+,\d+\s?%/g, "").match(/\d+,\d+\s?%/g) || []).map(x => parseFloat(x.replace(",", ".")))).sort((x, y) => y - x);
const avF = x => nf(x, 1) + "%";
const avName = (k, p) => (D.locs[k].projects || []).find(x => x.toLowerCase() === String(p).toLowerCase()) || p;  // «Разум на Малышева» → как на сайте
// свежие изменения АВ с прошлого снимка тарифной карты (rprev/rdir в av.js)
function avRecent(rows, nm) {
  const R = window.AV, rc = rows.filter(r => r.rprev);
  if (!R || !R.recent_date) return "";
  if (!rc.length) return ` С прошлого обновления (${R.recent_date}) ставки не менялись.`;
  const f = r => { const a = avRates(r.rprev), b = avRates(r.v); return `${nm(r)} (${(a[0] === b[0] ? a : a.slice(0, 1)).map(avF).join(" / ")} → ${(a[0] === b[0] ? b : b.slice(0, 1)).map(avF).join(" / ")})`; };
  const up = rc.filter(r => r.rdir === "up"), dn = rc.filter(r => r.rdir === "down"), st = rc.filter(r => !r.rdir);
  return ` С прошлого обновления (${R.recent_date}) ` + [up.length ? `повысили – ${list(up, f)}` : "", dn.length ? `снизили – ${list(dn, f)}` : "", st.length ? `изменили структуру выплаты – ${list(st, f)}` : ""].filter(Boolean).join("; ") + ".";
}
function marketText(k) {
  const o = {}, C = window.COND, CL = C && C.locs[k], A = window.AV && window.AV.locs[k], our = D.locs[k].our;
  if (CL) {
    // выводы по условиям: сколько действует / новых / изменённых / завершилось; скидки – было → стало; ипотека, рассрочки, бонусы; наш проект
    const cur = CL.items.filter(x => x.st !== "prev"), isN = x => x.st === "new" || x.st === "changed", noStore = x => !/кладов|паркинг|машино|парковоч/i.test(x.d || "");
    const pcts = d => [...String(d || "").matchAll(/(?:скидк|дисконт|выгод)[а-яё]*(?:\s+[а-яё]+){0,3}?\s+(?:до\s+)?(\d+(?:[.,]\d+)?)(?:\s*[–-]\s*(\d+(?:[.,]\d+)?))?\s*%/gi)]
      .map(m => parseFloat((m[2] || m[1]).replace(",", "."))).filter(v => v > 0 && v < 50);
    const mx = d => { const v = pcts(d); return v.length ? Math.max(...v) : null; }, pf = v => nf(v, v % 1 ? 1 : 0) + "%";
    const nm = p => p === our ? `<b>${esc(p)}</b>` : esc(p), byP = arr => { const m = new Map(); arr.forEach(([p, t]) => m.set(p, (m.get(p) || []).concat(t ? [t] : []))); return [...m].sort((x, y) => x[0].localeCompare(y[0], "ru")).map(([p, t]) => nm(p) + (t.length ? ` (${uniq(t).join("; ")})` : "")).join(", "); };
    const nNew = cur.filter(x => x.st === "new").length, nCh = cur.filter(x => x.st === "changed").length, nEnd = (CL.ended || []).length;
    const L1 = `Условия продаж за ${C.month_name.toLowerCase()} (Power BI, выгрузка ${C.updated.slice(0, 10)}): действуют ${cur.length} ${plural(cur.length, "акция", "акции", "акций")} в ${uniq(cur.map(x => x.p)).length} проектах. По сравнению с ${C.f.prev_ins} новых – ${nNew}, с изменёнными условиями – ${nCh}, завершились – ${nEnd}${nNew + nCh ? " (новые и изменённые выделены в таблицах ниже зелёным)" : ""}.`;
    const D0 = cur.filter(x => x.t === "Скидка" && isN(x) && noStore(x)), up = [], dn = [], nw = [], ch = [];
    D0.forEach(x => {
      const b = mx(x.d), a = x.st === "changed" ? mx(x.old) : null;
      if (x.st === "new") nw.push([x.p, b != null ? "до " + pf(b) : null]);
      else if (a != null && b != null && a !== b) (b > a ? up : dn).push([x.p, `${pf(a)} → ${pf(b)}`]);
      else ch.push([x.p, null]);
    });
    const sk = [up.length ? `увеличили – ${byP(up)}` : "", dn.length ? `уменьшили – ${byP(dn)}` : "", nw.length ? `новые скидки – ${byP(nw)}` : "", ch.length ? `изменили условия без смены размера скидки – ${byP(ch)}` : ""].filter(Boolean);
    const L2 = sk.length ? `Скидки: ${sk.join("; ")}.` : "Скидки на квартиры по сравнению с прошлым месяцем не менялись.";
    const oth = CTYPES.filter(([t]) => t !== "Скидка").map(([t, title]) => { const ps = cur.filter(x => x.t === t && isN(x)), a = byP(ps.filter(x => x.st === "new").map(x => [x.p])), c = byP(ps.filter(x => x.st !== "new" && !ps.some(y => y.p === x.p && y.st === "new")).map(x => [x.p]));
      return ps.length ? `${title[0].toUpperCase() + title.slice(1).toLowerCase()}: ${[a ? "новые – " + a : "", c ? "изменены – " + c : ""].filter(Boolean).join("; ")}.` : ""; }).filter(Boolean);
    const L3 = oth.join(" ");
    const O = cur.filter(x => x.p === our), On = O.filter(isN);
    const L4 = !CL.projects || !O.length ? (k === "pulman" ? `По проекту «${our}» акций в Power BI нет; в таблицах ниже – условия конкурентов.` : "")
      : `${our}: ${O.length} ${plural(O.length, "акция", "акции", "акций")}, ${On.length ? `из них новых и изменённых – ${On.length} (${uniq(On.map(x => x.t.toLowerCase())).join(", ")})` : "все – без изменений к " + C.f.prev}` +
        (() => { const v = O.filter(x => x.t === "Скидка" && noStore(x)).map(x => mx(x.d)).filter(v => v != null); return v.length ? `; максимальная скидка на квартиры – ${pf(Math.max(...v))}` : ""; })() + ".";
    o.cond = [L1, L2, L3, L4].filter(Boolean);
    o.condDisc = sk.length ? L2 : ""; o.condOur = L4; o.condD = { up, dn, nw };
    if (CL.pending && CL.pending.length) o.cond.push(`За ${C.f.cur} ещё не заполнены: ${CL.pending.join(", ")}.`);
  }
  if (A) {
    const nm = r => r.our ? our : avName(k, r.p);
    const chg = A.filter(r => r.st === "changed"), f = r => `${nm(r)} (${avRates(r.prev).map(avF).join(" / ")} → ${avRates(r.v).map(avF).join(" / ")})`;
    const f1 = r => { const a = avRates(r.prev)[0], b = avRates(r.v)[0]; return a === b ? f(r) : `${nm(r)} (${a != null ? avF(a) : "?"} → ${b != null ? avF(b) : "?"})`; };
    const cc = chg.filter(r => !r.our), up = cc.filter(r => r.dir === "up"), dn = cc.filter(r => r.dir === "down"), st = cc.filter(r => !r.dir);
    const cmp = A.some(r => r.st === "same" || r.st === "changed");
    let s = !cmp ? `Агентское вознаграждение (Нмаркет.ПРО на ${window.AV.date}): сравнения с ${window.AV.prev_src} нет – локации в нём не было; ставки конкурентов – от ${avF(Math.min(...A.flatMap(r => avRates(r.v))))} до ${avF(Math.max(...A.flatMap(r => avRates(r.v))))}.`
      : cc.length ? `Агентское вознаграждение (Нмаркет.ПРО на ${window.AV.date}) по сравнению с ${window.AV.prev_src} изменилось у ${cc.length} ${plural(cc.length, "конкурента", "конкурентов", "конкурентов")}` + [up.length ? `: повысили – ${list(up, f1)}` : "", dn.length ? `${up.length ? "; " : ": "}снизили – ${list(dn, f1)}` : "", st.length ? `${up.length || dn.length ? "; " : ": "}изменили структуру выплаты – ${list(st, f)}` : ""].join("") + "."
      : `Агентское вознаграждение конкурентов (Нмаркет.ПРО на ${window.AV.date}) за месяц не изменилось.`;
    const ro = A.find(r => r.our);
    if (ro && ro.st !== "na") s += ` Наш проект ${our} – ${avRates(ro.v).map(avF).join(" / ")}${ro.st === "changed" ? ` (ранее – ${avRates(ro.prev).map(avF).join(" / ")})` : ro.st === "same" ? " (без изменений)" : ""}.`;
    s += avRecent(A, nm);
    o.av = s;
  }
  return o;
}
// конкуренты по классу, срокам сдачи и стадии (таблица «Конкуренты. Общая информация» со структурой по корпусам – compinfo_objective.py)
function compText(k) {
  const C = window.COMPINFO, R = C && C.locs[k], L = D.locs[k], S = L.prived_raw && L.prived_raw.stats;
  if (!R || !S || !R.some(r => r.units)) return {};
  const our = L.our, o = {}, orow = R.find(r => r.p === our), comp = R.filter(r => r.p !== our && r.units);
  const U = R.filter(r => r.units).flatMap(r => r.units.map(u => { const s = (S[r.p] || {})[u.c]; return { ...u, p: r.p, multi: r.units.length > 1, n: s ? s.n : 0, sc: s ? s.sc : 0, sa: s ? s.sa : 0 }; }));
  const nm = u => u.multi ? `${u.p}, ${u.lab}` : u.p, pr = a => { const sa = a.reduce((x, u) => x + u.sa, 0); return sa ? a.reduce((x, u) => x + u.sc, 0) / sa / 1000 : null; };
  const ou = U.find(u => u.p === our);
  // класс
  if (orow) {
    const cls = {}; comp.forEach(r => uniq(r.cls.split(" / ")).forEach(c => (cls[c] = cls[c] || []).push(r.p)));
    o.cls = `${our} – ${orow.cls.toLowerCase()}-класс; у конкурентов – ` + Object.entries(cls).sort((a, b) => b[1].length - a[1].length)
      .map(([c, ps]) => `${c.toLowerCase()} у ${ps.length} из ${comp.length}${ps.length <= 4 ? ` (${ps.join(", ")})` : ""}`).join(", ") + ".";
  }
  // сроки сдачи: доли лотов конкурентов в экспозиции на 30.11
  const CU = U.filter(u => u.p !== our && u.n > 0), tot = CU.reduce((a, u) => a + u.n, 0);
  const grp = u => u.st === "done" || (u.y && u.y <= 2026) ? 2026 : u.y || 0, G = {};
  CU.forEach(u => (G[grp(u)] = G[grp(u)] || []).push(u));
  const gl = g => g === 2026 ? "в сданных домах или со сдачей в 2026 г." : g ? `со сдачей в ${g} г.` : "срок не указан";
  o.due = `Сроки сдачи: из ${n0(tot)} лотов конкурентов в экспозиции на 30.11 ` + Object.keys(G).map(Number).sort((a, b) => a - b).map(g => {
    const a = G[g], n = a.reduce((x, u) => x + u.n, 0);
    return `${n0(100 * n / tot)}% – ${gl(g)} (${uniq(a.map(u => u.p)).join(", ")})`;
  }).join("; ") + "." + (ou ? ` ${our} – сдача ${ou.due}, ${ou.stage}.` : "");
  // прямые конкуренты по сроку – корпуса со сдачей в тот же год, что у нашего проекта, и позже
  if (ou && ou.y) {
    const near = CU.filter(u => u.st === "build" && u.y >= ou.y).sort((a, b) => a.y - b.y || a.q - b.q), np = pr(near), op = ou.sa ? ou.sc / ou.sa / 1000 : null;
    if (near.length) o.near = `Ближе всего к ${our === "Пульман" ? "Пульману" : our} по сроку – корпуса со сдачей в ${ou.y} г.: ${near.map(u => `${nm(u)} – ${u.due}, ${u.stage}, ${u.n} ${lots(u.n)}, ${nf(pr([u]))} тыс. ₽/м²`).join("; ")}. ` +
      `Их средневзвешенная цена по прайсам – ${nf(np)} тыс. ₽/м²` + (op ? `; ${our} (${nf(op)} тыс. ₽/м²) ${op < np ? "дешевле" : "дороже"} их на ${nf(Math.abs(100 * (op / np - 1)))}%.` : ".");
    const early = CU.filter(u => u.st === "build" && /котлован|нулев/i.test(u.stage || ""));
    if (early.length) o.early = `На той же ранней стадии (котлован / нулевой цикл)${ou && /котлован|нулев/i.test(ou.stage) ? `, что и ${our},` : ""} – ${early.map(u => `${nm(u)} (сдача ${u.due}, ${u.n} ${lots(u.n)}, ${nf(pr([u]))} тыс. ₽/м²)`).join(", ")}; остальные конкуренты уже возводят каркас или сданы.`;
  }
  return o;
}
function conclHtml(k) {
  const e = expoText(k), d = dealsText(k), m = marketText(k), c = compText(k), ul = a => `<ul class="concl">${a.filter(Boolean).map(x => `<li>${x}</li>`).join("")}</ul>`;
  return `<h3 style="font-size:14px;margin-top:4px">ЭКСПОЗИЦИЯ</h3>${ul([e.vol, e.rooms, e.price, e.rank, e.chg, e.prived])}` +
    (c.due ? `<h3 style="font-size:14px;margin-top:14px">КОНКУРЕНТЫ: КЛАСС, СРОКИ СДАЧИ, СТАДИЯ СТРОИТЕЛЬСТВА</h3>${ul([c.cls, c.due, c.near, c.early])}` : "") +
    `<h3 style="font-size:14px;margin-top:14px">СДЕЛКИ</h3>${ul([d.cnt, d.lead, d.price, d.struct, d.mort, d.prived])}` +
    (m.cond || m.av ? `<h3 style="font-size:14px;margin-top:14px">УСЛОВИЯ ПРОДАЖ И АГЕНТСКОЕ ВОЗНАГРАЖДЕНИЕ</h3>${ul([...(m.cond || []), m.av])}` : "");
}

// ---------- страницы ----------
// за счёт чего изменилась средняя цена проекта
const lotG = n => n % 10 === 1 && n % 100 !== 11 ? "лота" : "лотов";
function whyText(w, mark) {  // mark – выделить цветом переоценку (реальное изменение цен лотов)
  const T = 0.3, parts = [];
  if (Math.abs(w.pe) >= T) {
    const [n, r, n2, r2] = w.pe < 0 ? [w.dn, w.dn_rng, w.up, w.up_rng] : [w.up, w.up_rng, w.dn, w.dn_rng];
    let t = `${w.pe < 0 ? "снижение" : "повышение"} цен у ${n} из ${w.com} ${lotG(w.com)} на ${r}%`;
    if (n2 >= Math.max(3, 0.1 * w.com)) t += ` (${w.pe < 0 ? "повышение" : "снижение"} у ${n2} на ${r2}%)`;
    const txt = `переоценка ${sg(w.pe)}: ${t}`;
    parts.push([Math.abs(w.pe), mark ? `<span class="rp ${w.pe < 0 ? "dn" : "up"}">${txt}</span>` : txt]);
  }
  if (Math.abs(w.se) >= T) {
    const it = [], up = w.se > 0;
    if (w.new && w.new_p != null && (up ? w.new_p > w.p0 : w.new_p < w.p0)) it.push(`в продажу вышло ${w.new} шт. по ${nf(w.new_p)} тыс. ₽/м²`);
    if (w.gone && w.gone_p != null && (up ? w.gone_p < w.p0 : w.gone_p > w.p0)) it.push(`выбыло ${w.gone} шт. по ${nf(w.gone_p)} тыс. ₽/м²`);
    parts.push([Math.abs(w.se), `структура предложения ${sg(w.se)}` + (it.length ? `: ${it.join(", ")} (ср. цена в октябре – ${nf(w.p0)})` : "")]);
  }
  return parts.sort((a, b) => b[0] - a[0]).map(p => p[1]).join("; ");
}
// за счёт чего изменилась экспозиция локации по месяцам
function expoWhyList(S, our) {
  const corp = c => (/^[\d.\s]+$/.test(c) ? "корп. " + c : c.length > 30 ? c.slice(0, 29) + "…" : c);
  const nm = it => `<span${it.p === our ? ' style="color:var(--red);font-weight:600"' : ""}>${esc(it.p)}</span>`;
  const one = it => {
    let t = `${nm(it)} ${sgi(it.d)}`;
    if (it.tag === "new") t += " (новый проект в продаже)";
    else if (it.tag === "back") t += " (вернулся в срез Объектива)";
    else if (it.tag === "gone") t += it.n0 >= 30 ? " (нет в срезе Объектива)" : " (лотов в продаже не осталось)";
    else if (it.corp) t += ` (старт продаж: ${it.corp.map(corp).join(", ")})`;
    return t;
  };
  const rows = S.map((s, i) => [s, i]).filter(([s]) => s.why).map(([s, i]) => {
    const w = s.why;
    let t = w.main.length ? w.main.map(one).join(", ") : "изменения распределены по проектам без явного лидера";
    if (w.opp.length) t += `; при этом ${w.d < 0 ? "рост" : "снижение"}: ${w.opp.map(one).join(", ")}`;
    if (w.our_new) t += `; <span style="color:var(--red);font-weight:600">${esc(our)}</span> +${w.our_new} – впервые в отчёте (прайс)`;
    return `<li><b>${M[i]}: ${w.our_new ? "конкуренты " : ""}${sgi(w.d)} шт. (${sg(s.dn)})</b> – ${t}.</li>`;
  });
  return `<ul class="concl why">${rows.join("")}</ul>`;
}
function whyList(PC) {
  const rows = PC.filter(p => p.why && Math.abs(p.why.tot) >= 0.3).sort((a, b) => Math.abs(b.why.tot) - Math.abs(a.why.tot));
  const rest = PC.filter(p => p.why && Math.abs(p.why.tot) < 0.3);
  let s = `<ul class="concl why">` + rows.map(p => `<li><b${p.our ? ' style="color:var(--red)"' : ""}>${esc(p.p)} ${sg(p.dprice)}</b> – ${whyText(p.why, true) || "изменение структуры предложения"}.</li>`).join("");
  if (rest.length) s += `<li><b>Без существенных изменений (менее ±0,3%)</b> – ${rest.map(p => esc(p.p)).join(", ")}.</li>`;
  return s + "</ul>";
}
// ---------- интерактивная карта (Яндекс.Карты JS API 2.1) ----------
const YMAPS_KEY = "f3895fb5-7080-4602-b62f-04f56a505a53"; // ключ JavaScript API Яндекс.Карт (developer.tech.yandex.ru); пусто – без ключа
const MAPC = { our: "red", "бизнес": "orange", "премиум": "violet", def: "blue" };
const MAPCSS = { red: "#e6312f", blue: "#1e98ff", orange: "#ff931e", violet: "#b51eff" };
function mapPts(k) {
  let n = 0; const seen = {};
  return D.locs[k].map.map(m => {
    const p = { ...m, num: m.our ? null : ++n, col: m.our ? MAPC.our : (MAPC[m.cls] || MAPC.def) };
    if (p.lat != null) { const key = p.lat.toFixed(4) + "," + p.lon.toFixed(4); const c = seen[key] = (seen[key] || 0) + 1; if (c > 1) p.lon += 0.0006 * (c - 1); } // одна точка у двух продавцов – сдвиг
    return p;
  });
}
// цвет точек карты: класс (по умолчанию) или выбранный показатель
const MAPMODES = [["cls", "Класс"], ["price", "Цена м² со скидками"], ["dprice", "Изменение цены за месяц"], ["deals", "Сделки за ноябрь"]];
const MAPMODE = {};
const SEQ = ["#dbe5f4", "#a9c0e3", "#6a93d0", "#2a5ea8", "#163868"], NODATA = "#c4cad4";
const DIV = [[-Infinity, -2, "#c8202f", "снижение от 2%"], [-2, -0.5, "#ec9aa0", "снижение 0,5–2%"], [-0.5, 0.5, "#b8bfcc", "без изменений (±0,5%)"], [0.5, 2, "#8fcb9f", "рост 0,5–2%"], [2, Infinity, "#2f8a4b", "рост от 2%"]];
const inkOn = hex => { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255; return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#14213d" : "#fff"; };
function mapVals(k) {
  const L = D.locs[k], E = {};
  L.expo.projects.forEach(x => E[x.p] = x);
  const F = projDisc(k, curIsh());  // цена м² с учётом доп. скидок «Исх»; без скидки – по прайсу
  return p => ({ price: p.price == null ? null : F[p.p] ? F[p.p].price : p.price, list: p.price, disc: F[p.p] ? F[p.p].d : 0,
    dprice: E[p.p] ? E[p.p].dprice : null, deals: L.deals.pm[p.p] ? L.deals.pm[p.p][CUR] : (L.hist_our || p.p !== L.our ? 0 : null) });
}
function mapScale(k, mode) {
  const V = mapVals(k), pts = mapPts(k);
  if (mode === "price") {
    const vs = pts.map(p => V(p).price).filter(v => v != null).sort((a, b) => a - b), q = f => vs[Math.min(vs.length - 1, Math.floor(f * vs.length))];
    const th = [q(0.2), q(0.4), q(0.6), q(0.8)];
    const bin = v => th.filter(t => v >= t).length;
    const rng = [`до ${nf(th[0], 0)}`, `${nf(th[0], 0)}–${nf(th[1], 0)}`, `${nf(th[1], 0)}–${nf(th[2], 0)}`, `${nf(th[2], 0)}–${nf(th[3], 0)}`, `от ${nf(th[3], 0)}`];
    return { color: p => V(p).price == null ? NODATA : SEQ[bin(V(p).price)], val: p => V(p).price == null ? "нет лотов" : nf(V(p).price) + " тыс. ₽/м²" + (V(p).disc ? " *" : ""),
      tip: p => V(p).disc ? `С учётом доп. скидки ${nf(100 * V(p).disc)}% («Исх»); по прайсу – ${nf(V(p).list)} тыс. ₽/м²` : "Доп. скидки в «Исх» нет – цена по прайсу",
      leg: "Цена м² экспозиции 30.11 с учётом доп. скидок из «Исх», тыс. ₽ (5 равных групп проектов): " + SEQ.map((c, i) => `<span><i style="background:${c}"></i>${rng[i]}</span>`).join("") +
        `<span style="color:var(--ink3)">* – со скидкой; у остальных скидки нет, цена по прайсу</span>` };
  }
  if (mode === "dprice") return { color: p => { const v = V(p).dprice; return v == null ? NODATA : DIV.find(d => v > d[0] && v <= d[1] || (d[0] === -Infinity && v <= d[1]))[2]; },
    val: p => V(p).dprice == null ? "нет сравнения" : "МкМ " + sg(V(p).dprice),
    leg: "Изменение средневзвешенной цены м² экспозиции, ноябрь к октябрю: " + DIV.map(d => `<span><i style="background:${d[2]}"></i>${d[3]}</span>`).join("") + `<span><i style="background:${NODATA}"></i>нет сравнения</span>` };
  if (mode === "deals") {
    const B = [[0, 0, "0"], [1, 4, "1–4"], [5, 9, "5–9"], [10, 19, "10–19"], [20, Infinity, "от 20"]];
    const bi = v => B.findIndex(b => v >= b[0] && v <= b[1]);
    return { color: p => V(p).deals == null ? NODATA : SEQ[bi(V(p).deals)], val: p => V(p).deals == null ? "нет данных" : V(p).deals + " " + plural(V(p).deals, "сделка", "сделки", "сделок"),
      leg: "Сделки за ноябрь 2026, шт.: " + B.map((b, i) => `<span><i style="background:${SEQ[i]}"></i>${b[2]}</span>`).join("") };
  }
  return { color: p => MAPCSS[p.col], val: null, leg: [["red", "наш проект"], ["blue", "комфорт / стандарт"], ["orange", "бизнес"]].map(([c, t]) => `<span><i style="background:${MAPCSS[c]}"></i>${t}</span>`).join("") };
}
function applyMapMode(k) {
  const mode = MAPMODE[k] || "cls", S = mapScale(k, mode), box = document.getElementById("mapcard-" + k);
  if (!box) return;
  box.querySelectorAll("[data-mapmode]").forEach(b => b.classList.toggle("on", b.dataset.mapmode.split("|")[1] === mode));
  const leg = box.querySelector(".mapleg"); if (leg) leg.innerHTML = S.leg;
  const pts = mapPts(k), byP = {};
  pts.forEach(p => byP[p.p] = p);
  box.querySelectorAll("li[data-p]").forEach(li => {
    const p = byP[li.dataset.p]; if (!p) return;
    const c = S.color(p), mk = li.querySelector(".mk"), st = li.querySelector(".st");
    mk.style.background = c; mk.style.color = mode === "cls" ? "#fff" : inkOn(c);
    st.textContent = S.val ? S.val(p) : st.dataset.base;
    if (S.tip) st.setAttribute("data-tip", S.tip(p)); else st.removeAttribute("data-tip");
  });
  const M_ = MAPS[k];
  if (M_) pts.forEach(p => {
    const pm = M_.marks[p.p]; if (!pm) return;
    if (mode === "cls") { pm.options.unset("iconColor"); pm.options.set("preset", p.our ? "islands#redHomeCircleIcon" : `islands#${p.col}CircleIcon`); }
    else { pm.options.set("preset", p.our ? "islands#homeCircleIcon" : "islands#circleIcon"); pm.options.set("iconColor", S.color(p)); }
  });
}
function mapCard(k) {
  const pts = mapPts(k), miss = pts.filter(p => p.lat == null);
  const li = p => `<li data-p="${esc(p.p)}" class="${p.our ? "our" : ""}${p.lat == null ? " off" : ""}" ${p.lat != null ? `data-map-go="${k}|${esc(p.p)}" title="Показать на карте"` : ""}>` +
    `<span class="mk" style="background:${MAPCSS[p.col]}">${p.our ? "★" : p.num}</span><span class="nm">${esc(p.p)}${p.cls ? ` <i>${esc(p.cls)}</i>` : ""}${p.approx ? ` <i title="Точка по улице из адреса в Объективе">≈ приблизительно</i>` : ""}</span>` +
    `<span class="st" data-base="${p.n ? n0(p.n) + " лот. · " + nf(p.price) : "—"}">${p.n ? n0(p.n) + " лот. · " + nf(p.price) : "—"}</span>${pjl(k, p.p, "↗")}</li>`;
  return `<div id="mapcard-${k}">` + card("Конкуренты на карте",
    `<div class="mapmode">Цвет точек: ${MAPMODES.map(([m, t]) => `<button data-mapmode="${k}|${m}"${(MAPMODE[k] || "cls") === m ? ' class="on"' : ""}>${t}</button>`).join("")}</div>` +
    `<div class="mapbox"><div class="mapw" id="map-${k}" data-k="${k}"><div class="note" style="padding:16px">Загрузка карты…</div></div>` +
    `<div class="maplist"><button class="mapall" data-map-go="${k}|">Показать все проекты</button><ol>${pts.map(li).join("")}</ol>` +
    `<div class="legend mapleg" style="margin-top:8px"></div></div></div>`) + `</div>`;
}
let ymapsP = null;
function loadYmaps() {
  if (!ymapsP) ymapsP = new Promise((ok, bad) => {
    const sc = document.createElement("script");
    sc.src = "https://api-maps.yandex.ru/2.1/?lang=ru_RU" + (YMAPS_KEY ? "&apikey=" + YMAPS_KEY : "");
    sc.onload = () => ymaps.ready(ok); sc.onerror = bad; document.head.appendChild(sc);
  });
  return ymapsP;
}
const MAPS = {}, MAPBAL = {};
function balBody(k, p, V) {  // содержимое балуна метки
  const v = (V || mapVals(k))(p);
  return `<b>${esc(p.p)}</b>${p.our ? " – наш проект" : ""}<br>${p.cls ? "Класс: " + esc(p.cls) + "<br>" : ""}` +
    (p.n ? `Экспозиция на 30.11.2026: ${n0(p.n)} лот.<br>Средневзвешенная цена м²: ${nf(p.price)} тыс. ₽` + (v.dprice != null ? ` (МкМ ${sg(v.dprice)})` : "") +
      (v.disc ? `<br>С учётом доп. скидки (${nf(100 * v.disc)}%): ${nf(v.price)} тыс. ₽` : "") : "Нет лотов в экспозиции") +
    (v.deals != null ? `<br>Сделки за ноябрь*: ${v.deals}` : "") + (p.approx ? "<br><i>Точка приблизительная (по улице)</i>" : "") +
    `<br>${pjl(k, p.p, "Открыть карточку проекта →")}`;
}
function initMaps() {
  document.querySelectorAll(".mapw[id^=map-]").forEach(el => {
    const k = el.dataset.k;
    applyMapMode(k);
    loadYmaps().then(() => {
      el.innerHTML = "";
      const map = new ymaps.Map(el, { center: [56.83, 60.62], zoom: 13, controls: ["zoomControl", "fullscreenControl", "typeSelector"] }, { suppressMapOpenBlock: true });
      map.behaviors.disable("scrollZoom");
      const marks = {};
      mapPts(k).filter(p => p.lat != null).forEach(p => {
        const pm = new ymaps.Placemark([p.lat, p.lon], { iconContent: p.our ? "" : String(p.num), iconCaption: p.our ? p.p : "", hintContent: p.p, balloonContent: balBody(k, p) },
          { preset: p.our ? "islands#redHomeCircleIcon" : `islands#${p.col}CircleIcon`, zIndex: p.our ? 1000 : 100 });
        map.geoObjects.add(pm); marks[p.p] = pm;
      });
      const fit = () => map.setBounds(map.geoObjects.getBounds(), { checkZoomRange: true, zoomMargin: 36 });
      fit();
      MAPS[k] = { map, marks, fit };
      MAPBAL[k] = () => { const V = mapVals(k); mapPts(k).forEach(p => marks[p.p] && marks[p.p].properties.set("balloonContent", balBody(k, p, V))); };
      applyMapMode(k);
    }).catch(() => { el.innerHTML = '<div class="note" style="padding:16px">Не удалось загрузить Яндекс.Карты.</div>'; });
  });
}
document.addEventListener("click", e => {
  const sm = e.target.closest("[data-sm]");
  if (sm) {  // переключатель сделок СМ на вкладке ДНК: пересчитанный вариант, позиция прокрутки сохраняется
    const want = sm.dataset.sm === "1";
    if (want !== DNK_SM) {
      DNK_SM = want; D.locs.dnk.deals = DNK_SM ? DNK_V.sm : DNK_V.nosm;
      try { localStorage.setItem("ezh_dnk_sm", DNK_SM ? "1" : "0"); } catch (e) { /* хранилище недоступно */ }
      const head = document.getElementById("deals-head"), top = head ? head.getBoundingClientRect().top : 0;
      render(true);
      const h2 = document.getElementById("deals-head"); if (h2) window.scrollBy(0, h2.getBoundingClientRect().top - top);
    }
    return;
  }
  const mm = e.target.closest("[data-mapmode]");
  if (mm) { const [k, m] = mm.dataset.mapmode.split("|"); MAPMODE[k] = m; applyMapMode(k); return; }
  const b = e.target.closest("[data-map-go]"); if (!b) return;
  const [k, p] = b.dataset.mapGo.split("|"), M_ = MAPS[k]; if (!M_) return;
  if (p && M_.marks[p]) { M_.map.setCenter(M_.marks[p].geometry.getCoordinates(), 16, { duration: 300 }).then(() => M_.marks[p].balloon.open()); }
  else { M_.map.balloon.close(); M_.fit(); }
  b.closest(".mapbox").querySelectorAll("li").forEach(l => l.classList.toggle("sel", !!p && l.dataset.mapGo === b.dataset.mapGo));
});
// ---------- карточка проекта (по клику на название проекта) ----------
const pjl = (k, p, txt) => `<a class="pj" data-proj="${k}|${esc(p)}" title="Открыть карточку проекта">${txt ?? esc(p)}</a>`;
function projCard(k, p) {
  const L = D.locs[k], DL = L.deals, X = L.expo.projects.find(x => x.p === p), mp = L.map.find(m => m.p === p);
  const pm = DL.pm[p], pmp = DL.pmp && DL.pmp[p], nv = DL.nov.find(x => x.p === p), our = p === L.our, H = X && X.hist;
  const tags = [our ? "наш проект" : "", mp && mp.cls, X && X.fin && X.fin !== "—" ? "отделка: " + X.fin.toLowerCase() : "", "локация: " + L.name].filter(Boolean);
  let h = `<div class="pm-head"><h2${our ? ' class="our"' : ""}>${esc(p)}</h2><div class="pm-tags">${tags.map(t => `<span>${esc(t)}</span>`).join("")}</div></div>`;
  const dpr = pmp ? pc(pmp[CUR], pmp[PREV]) : null;
  h += `<div class="kpis">` +
    kpi("Экспозиция", "на 30.11.2026", X ? n0(X.n) + " шт." : "—", X && X.n_prev != null ? `МкМ ${X.n === X.n_prev ? "0" : sgi(X.n - X.n_prev)} шт. (окт. – ${n0(X.n_prev)})` : "", our) +
    kpi("Цена м² экспозиции", "ноя 26, тыс. ₽", X && X.price ? nf(X.price) : "—", X && X.dprice != null ? "МкМ " + sg(X.dprice) : "", our) +
    kpi("Сделки", "ноя 26*", pm ? pm[CUR] + " шт." : "—", pm ? `окт. – ${pm[PREV]} шт.` : "данных о сделках нет", our) +
    kpi("Цена м² сделок", "ноя 26*, тыс. ₽", pmp && pmp[CUR] != null ? nf(pmp[CUR]) : "—", dpr != null ? "МкМ " + sg(dpr) : "", our) + `</div>`;
  const has = a => a && a.some(v => v != null && v !== 0);
  const ch = [];
  if (H && has(H.n)) ch.push(card("Экспозиция по месяцам, шт.", vbar({ labels: M, values: H.n.map(v => v || null), w: 600, h: 210 })));
  if (H && has(H.price)) ch.push(card("Цена м² экспозиции, тыс. ₽", line(M, [{ name: "Цена", color: "var(--blue)", values: H.price }], { w: 600, h: 210, d: 1, unit: "тыс. ₽/м²" })));
  if (has(pm)) ch.push(card("Сделки по месяцам, шт.", vbar({ labels: M, values: pm.map(v => v || null), w: 600, h: 210, color: i => i === CUR ? "var(--blue2)" : "var(--blue)" })));
  if (has(pmp)) ch.push(card("Цена м² сделок, тыс. ₽", line(M, [{ name: "Цена", color: our ? "var(--red)" : "var(--blue)", values: pmp }], { w: 600, h: 210, d: 1, unit: "тыс. руб./кв. м" })));
  if (ch.length) h += `<div class="grid2">${ch.join("")}</div>`;
  if (X && X.why) { const w = whyText(X.why, true); if (w) h += `<div class="pm-note"><b>Почему изменилась цена экспозиции за ноябрь:</b> ${w}.</div>`; }
  const rr = ROOMS.filter(r => (X && X.rooms[r]) || (nv && nv.rooms[r] && nv.rooms[r].n));
  if (rr.length) h += card("По комнатности: экспозиция 30.11 и сделки ноября*", table(["Комнаты", "Экспозиция, шт.", "Сделки, шт.", "Ср. площадь сделок, м²", "Цена м² сделок, тыс. ₽", "Бюджет сделок, млн ₽", "Ипотека"],
    rr.map(r => { const d = nv && nv.rooms[r] || {}; return { cells: [r, X ? X.rooms[r] || "—" : "—", d.n || "—", d.n ? nf(d.area) : "—", d.n ? nf(d.price) : "—", d.n ? nf(d.budget, 2) : "—", d.n ? d.mort + "%" : "—"] }; })
      .concat(nv ? [{ cls: "tot", cells: ["Всего", X ? n0(X.n) : "—", nv.n, nf(nv.area), nf(nv.price), nf(nv.budget, 2), nv.mort + "%"] }] : [])));
  const C = window.COND && window.COND.locs[k];
  let ci = C ? C.items.filter(x => x.p === p && x.st !== "prev") : [], cm = window.COND && window.COND.month_name;
  if (C && !ci.length && C.items.some(x => x.p === p && x.st === "prev")) { ci = C.items.filter(x => x.p === p && x.st === "prev"); cm = window.COND.prev_name + "; за " + window.COND.f.cur + " в Power BI пока нет"; }  // новый месяц ещё не заполнен
  if (C) h += card(`Условия продаж (${cm.toLowerCase()}, Power BI)`, ci.length ? `<div class="tw"><table class="cond"><thead><tr><th>Тип</th><th>Начало</th><th>Окончание</th><th>Описание</th></tr></thead><tbody>` +
    ci.sort((a, b) => a.t.localeCompare(b.t, "ru") || (a.s || "").localeCompare(b.s || "")).map(x => `<tr><td>${esc(x.t)}</td><td>${cdate(x.s)}</td><td>${cdate(x.f)}</td><td class="cd">${ctext(x.d)}</td></tr>`).join("") + `</tbody></table></div>` :
    `<div class="note">В Power BI нет действующих условий по проекту.</div>`);
  const A = window.AV && window.AV.locs[k] && window.AV.locs[k].find(r => r.p === p);
  if (A) h += card("Агентское вознаграждение (Нмаркет.ПРО)", A.st === "na" ? `<div>Не работают с АН</div>` :
    `<div class="pm-av">${A.v.map(l => `<div${/^\(.*\)$/.test(l) ? ' class="note"' : ""}>${esc(l)}</div>`).join("")}</div>` + (A.st === "changed" && A.prev ? `<div class="note" style="margin-top:6px">ранее: ${esc(A.prev.join("; "))}</div>` : "") + (A.dev ? `<div class="note">Застройщик: ${esc(A.dev)}</div>` : ""));
  if (mp && mp.lat != null) h += card("На карте", `<div class="pm-map" id="pm-map"></div>`, mp.approx ? "Точка приблизительная (по улице из адреса в Объективе)." : "");
  return h + `<div class="note" style="margin:6px 2px 0">Экспозиция – срезы Объектива на конец месяца${k === "dnk" ? "; сделки ДНК – " + (DNK_SM ? "со" : "без") + " сделок «Свободы Мысли»" : ""}.</div>`;
}
function openProj(k, p) {
  closeProj();
  const el = document.createElement("div");
  el.id = "pmodal";
  el.innerHTML = `<div class="pm-bg" data-pm-close></div><div class="pm-box" role="dialog" aria-modal="true" aria-label="${esc(p)}"><button class="pm-x" data-pm-close aria-label="Закрыть">×</button>${projCard(k, p)}</div>`;
  document.body.appendChild(el);
  document.body.classList.add("noscroll");
  el.querySelector(".pm-x").focus();
  const L = D.locs[k], mp = L.map.find(m => m.p === p), box = document.getElementById("pm-map");
  if (box && mp) loadYmaps().then(() => {
    if (!document.getElementById("pm-map")) return;
    const map = new ymaps.Map(box, { center: [mp.lat, mp.lon], zoom: 15, controls: ["zoomControl"] }, { suppressMapOpenBlock: true });
    map.behaviors.disable("scrollZoom");
    mapPts(k).filter(q => q.lat != null && q.p !== p).forEach(q => map.geoObjects.add(new ymaps.Placemark([q.lat, q.lon], { hintContent: q.p }, { preset: "islands#grayCircleDotIcon" })));
    map.geoObjects.add(new ymaps.Placemark([mp.lat, mp.lon], { iconCaption: p, hintContent: p }, { preset: mp.our ? "islands#redHomeCircleIcon" : "islands#blueDotIcon", zIndex: 1000 }));
  }).catch(() => { box.innerHTML = '<div class="note" style="padding:12px">Не удалось загрузить Яндекс.Карты.</div>'; });
}
function closeProj() { const el = document.getElementById("pmodal"); if (el) el.remove(); document.body.classList.remove("noscroll"); }
document.addEventListener("keydown", e => { if (e.key === "Escape") closeProj(); });
document.addEventListener("click", e => {
  if (e.target.closest("[data-pm-close]")) { closeProj(); return; }
  const a = e.target.closest("[data-proj]");
  if (!a) return;
  e.preventDefault(); e.stopPropagation();
  const i = a.dataset.proj.indexOf("|");
  openProj(a.dataset.proj.slice(0, i), a.dataset.proj.slice(i + 1));
}, true);
// ---------- приведённые цены экспозиции ----------
const pf = (x, d = 1) => nf(100 * x, d) + "%";
const sg0 = x => Math.round(x) === 0 ? "0%" : sg(Math.round(x), 0); // отклонение в целых %
const TFORM = { lin: "линейная", log: "логарифмическая", exp: "экспоненциальная", pow: "степенная", quad: "полином 2-й степени" };
function tfun(T) {
  const p = T.p;
  if (!T.form) return x => T.a * x * x + T.b * x + T.c;
  return { lin: x => p[0] * x + p[1], log: x => p[0] * Math.log(x) + p[1], exp: x => p[0] * Math.exp(p[1] * x), pow: x => p[0] * x ** p[1], quad: x => p[0] * x * x + p[1] * x + p[2] }[T.form];
}
function teq(form, p) {
  const s = (v, d) => (v < 0 ? "– " : "+ ") + nf(Math.abs(v), d);
  return { lin: `y = ${nf(p[0], 4)}·x ${s(p[1], 2)}`, log: `y = ${nf(p[0], 3)}·ln(x) ${s(p[1], 2)}`, exp: `y = ${nf(p[0], 2)}·e^(${nf(p[1], 5)}·x)`,
    pow: `y = ${nf(p[0], 2)}·x^${nf(p[1], 4)}`, quad: `y = ${nf(p[0], 4)}·x² ${s(p[1], 4)}·x ${s(p[2], 2)}` }[form];
}
function trendChart(T, base, unit = "лот.") {
  const W = 600, H = 300, pl = 44, pr = 16, pt = 16, pb = 34, P = Object.entries(T.pts);
  const xs = P.map(([, v]) => v.area), ys = P.map(([, v]) => v.price), f = tfun(T);
  const x0 = Math.floor(Math.min(...xs, base) / 10) * 10 - 5, x1 = Math.ceil(Math.max(...xs, base) / 10) * 10 + 5;
  const cy = []; for (let x = x0; x <= x1; x += 1) cy.push(f(x));
  const y0 = Math.floor(Math.min(...ys, ...cy) / 5) * 5 - 5, y1 = Math.ceil(Math.max(...ys, ...cy) / 5) * 5 + 5;
  const X = x => pl + (x - x0) / (x1 - x0) * (W - pl - pr), Y = y => pt + (y1 - y) / (y1 - y0) * (H - pt - pb);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Тренд цены м² от площади">`;
  for (let y = y0; y <= y1; y += 10) s += `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${Y(y)}" y2="${Y(y)}"/><text x="${pl - 6}" y="${Y(y) + 4}" text-anchor="end">${y}</text>`;
  for (let x = Math.ceil(x0 / 20) * 20; x <= x1; x += 20) s += `<text x="${X(x)}" y="${H - 12}" text-anchor="middle">${x} м²</text>`;
  let d = ""; for (let x = x0; x <= x1; x += 0.5) d += (d ? "L" : "M") + X(x).toFixed(1) + " " + Y(f(x)).toFixed(1);
  s += `<path d="${d}" fill="none" stroke="var(--blue)" stroke-width="2" stroke-dasharray="6 4"/>`;
  // подпись нашего проекта – сверху, а если там точка с подписью – внизу графика
  const bl = `наш проект ${nf(base)} м²`, bx0 = X(base) + 4, bx1 = bx0 + tw(bl) + 4;
  const hit = y => P.some(([, v]) => X(v.area) + 14 > bx0 && X(v.area) - 14 < bx1 && Math.abs(Y(v.price) - 11 - y) < 16);
  const by = hit(pt + 10) ? H - pb - 6 : pt + 10;
  s += `<line x1="${X(base)}" x2="${X(base)}" y1="${pt}" y2="${H - pb}" stroke="var(--red)" stroke-width="1.5" stroke-dasharray="3 3"/><text x="${bx0}" y="${by}" style="fill:var(--red)">${bl}</text>`;
  P.forEach(([r, v]) => {
    const used = T.rooms.includes(r);
    s += `<circle data-tip="${esc(`${r}: ${nf(v.area)} м², ${nf(v.price)} тыс. ₽/м², ${v.n} ${unit}${used ? "" : " – не в тренде"}`)}" cx="${X(v.area)}" cy="${Y(v.price)}" r="6" fill="${used ? "var(--blue)" : "var(--card)"}" stroke="var(--blue)" stroke-width="2"/>`;
    s += `<text class="v" x="${X(v.area)}" y="${Y(v.price) - 11}" text-anchor="middle">${r === "Студия" ? "ст." : r.replace("-комн", "к")}</text>`;
  });
  return s + "</svg>";
}
// --- пересчёт по «Исх» на странице (порт tools/prived.py) ---
function csvParse(t) {
  const rows = []; let row = [], f = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}
const pnum = v => { const x = parseFloat(String(v ?? "").replace(/[\s\u00a0%]/g, "").replace(",", ".")); return isNaN(x) ? 0 : x; };
function parseIsh(text) {
  const disc = {}, fin = {}, lst = []; let mode = null;
  csvParse(text).forEach(r => {
    const g = (r[6] || "").trim(), h = (r[7] || "").trim();
    if (g.startsWith("Доп. скидка")) { mode = "d"; return; }
    if (g.startsWith("Корр-ка на отделку")) { mode = "f"; return; }
    if (g.startsWith("Перечень проектов")) { mode = "l"; return; }
    if (!g || g === "Проект") return;
    if (mode === "d") disc[g] = pnum(h) / 100; else if (mode === "f") fin[g] = pnum(h) / 1000; else if (mode === "l") lst.push(g);
  });
  return { disc, fin, lst };
}
const pnorm = s => String(s).toLowerCase().replace(/ё/g, "е").replace(/очередь/g, "оч.").replace(/квартал/g, "кв").replace(/-/g, " ").replace(/[^a-zа-я0-9]+/g, " ").trim();
const noBaza = s => String(s).replace(/\s*\(BAZA\)/g, "");
function plookup(d, item, proj) {
  const ni = pnorm(item);
  for (const [k, v] of Object.entries(d)) if (pnorm(k) === ni) return [k, v];
  for (const [k, v] of Object.entries(d)) {
    const nk = pnorm(noBaza(k));
    if (nk && nk === pnorm(noBaza(proj)) && ni.startsWith(nk)) return [k, v]; // скидка на проект целиком – только его очередям
  }
  return [null, 0];
}
function resolveItem(item, projects) {  // строка перечня → [проект, корпуса|null]
  const G = D.prived_cfg.groups[item];
  if (G) return G;
  const m = item.match(/^(.*?)\s+((?:\d+(?:\s*(?:,|и)\s*)?)+)\s*(оч\.?|очередь|корп\.?|корпус)$/i);
  const base = m ? m[1] : item, corp = m ? m[2].split(/\s*(?:,|и)\s*/).filter(Boolean) : null;
  const p = projects.find(x => pnorm(x) === pnorm(base)) || projects.find(x => pnorm(noBaza(x).replace(/\s*\(.*\)/, "")) === pnorm(base));
  return p ? [p, corp] : null;
}
function polyfit2(X, Y, W) {  // МНК (взвешенный, если заданы веса W)
  W = W || X.map(() => 1);
  const S = [0, 1, 2].map(i => [0, 1, 2].map(j => X.reduce((a, x, n) => a + W[n] * x ** (i + j), 0))), T = [0, 1, 2].map(i => X.reduce((a, x, n) => a + W[n] * Y[n] * x ** i, 0));
  const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const d = det(S), co = [0, 1, 2].map(k => det(S.map((row, i) => row.map((v, j) => j === k ? T[i] : v))) / d);
  return { a: co[2], b: co[1], c: co[0] };
}
function ptrend(pts, lo, hi, cfg) {
  if (cfg && cfg.rooms.every(r => pts[r])) {  // ручная настройка тренда локации (tools/prived.py TREND_CFG)
    const st = cfg.rooms, X = st.map(r => pts[r].area), Y = st.map(r => pts[r].price), W = cfg.weights === "lots" ? st.map(r => pts[r].n) : null;
    const { a, b, c } = polyfit2(X, Y, W), f = X.map(x => a * x * x + b * x + c), ym = Y.reduce((p, y) => p + y, 0) / Y.length;
    const r2 = 1 - Y.reduce((p, y, i) => p + (y - f[i]) ** 2, 0) / Y.reduce((p, y) => p + (y - ym) ** 2, 0);
    return { rooms: st, a, b, c, r2, weights: cfg.weights, pts };
  }
  const cands = [];
  [ROOMS, ROOMS.slice(0, 4), ROOMS.slice(0, 3), ROOMS.slice(1), ROOMS.slice(1, 4)].forEach(st => {
    if (!st.every(r => pts[r])) return;
    const X = st.map(r => pts[r].area), Y = st.map(r => pts[r].price), { a, b, c } = polyfit2(X, Y);
    const f = X.map(x => a * x * x + b * x + c), ym = Y.reduce((p, y) => p + y, 0) / Y.length;
    const r2 = 1 - Y.reduce((p, y, i) => p + (y - f[i]) ** 2, 0) / Y.reduce((p, y) => p + (y - ym) ** 2, 0);
    const dec = [lo, hi].every(x => 2 * a * x + b < 0), strict = [Math.min(lo, ...X), Math.max(hi, ...X)].every(x => 2 * a * x + b < 0);
    cands.push({ rooms: st, a, b, c, r2, dec, strict, n: st.length });
  });
  const by = (p, q) => (q.n - p.n) || (q.r2 - p.r2);
  const ok = cands.filter(t => t.strict && t.r2 >= 0.9).length ? cands.filter(t => t.strict && t.r2 >= 0.9) : cands.filter(t => t.dec && t.r2 >= 0.9);
  const best = ok.length ? ok.sort(by)[0] : cands.sort((p, q) => (q.dec - p.dec) || (q.r2 - p.r2))[0];
  return { ...best, pts };
}
function computePrived(k, ish) {
  const L = D.locs[k], R0 = L.prived_raw, cfg = D.prived_cfg;
  if (!R0 || !cfg.base[k]) return null;
  const projects = Object.keys(R0.stats), rows = [], skipped = [];
  // локации нет в перечне «Исх» (нет нашего проекта) – добавляем все её проекты, не покрытые строками перечня
  let items = ish.lst;
  if (!items.includes(cfg.base[k])) {
    const cov = new Set(items.map(i => resolveItem(i, L.projects)).filter(Boolean).map(g => g[0]));
    items = items.concat(L.projects.filter(p => !cov.has(p)).sort());
  }
  items.forEach(item => {
    const g = resolveItem(item, L.projects);
    if (!g) { skipped.push(item); return; }
    const [proj, corp] = g;
    if (!L.projects.includes(proj) || !R0.stats[proj]) return;
    const parts = Object.entries(R0.stats[proj]).filter(([kk]) => !corp || corp.includes(kk)).map(([, v]) => v);
    const n = parts.reduce((a, v) => a + v.n, 0); if (!n) return;
    const sa = parts.reduce((a, v) => a + v.sa, 0), sc = parts.reduce((a, v) => a + v.sc, 0);
    const [dk, dv] = plookup(ish.disc, item, proj);
    let fk = null, fv = 0, share = 1;
    for (const [kk, v] of Object.entries(ish.fin)) {
      const m = kk.match(/^(.*?)\s*\((\d+) (секция|корпус)\)$/), base = m ? m[1] : kk;
      if (pnorm(base) === pnorm(item) || (pnorm(base) === pnorm(proj) && !corp)) {
        fk = kk; fv = v;
        if (m) {
          const part = m[3] === "секция" ? parts.reduce((a, x) => a + (x.sec[m[2]] || 0), 0)
            : Object.entries(R0.stats[proj]).filter(([kk2]) => (!corp || corp.includes(kk2)) && kk2 === m[2]).reduce((a, [, x]) => a + x.sa, 0);
          share = part / sa;
        }
        break;
      }
    }
    rows.push({ name: item, proj, n, area: sa / n, price: sc / sa / 1000, disc: dv, disc_key: dk, fin: fv * share, fin_key: fk, fin_share: share, our: item === cfg.base[k] });
  });
  const base = rows.find(r => r.our); if (!base) return null;
  rows.forEach(r => r.price_net = r.price * (1 - r.disc) + r.fin);
  const areas = rows.map(r => r.area), T = ptrend(R0.pts, Math.min(...areas), Math.max(...areas), (cfg.trend_cfg || {})[k]), f = x => T.a * x * x + T.b * x + T.c;
  rows.forEach(r => { r.tr = f(r.area); r.corr = f(base.area) / r.tr - 1; r.adj = r.price_net * (1 + r.corr); });
  rows.forEach(r => r.vs = r.adj / base.adj - 1);
  rows.sort((p, q) => q.adj - p.adj);
  return { base: cfg.base[k], base_area: Math.round(base.area * 10) / 10, rows, trend: { rooms: T.rooms, a: T.a, b: T.b, c: T.c, r2: T.r2, pts: R0.pts, weights: T.weights }, skipped };
}
function discStats(k, ish) {  // проект → суммы по экспозиции 30.11: {sc – стоимость по прайсу, scn – с доп. скидкой «Исх», sa – площадь}
  const L = D.locs[k], R0 = L.prived_raw, out = {};
  if (!R0) return out;
  const items = ish.lst.map(i => [i, resolveItem(i, L.projects)]).filter(x => x[1]);
  Object.entries(R0.stats).forEach(([p, ks]) => {
    let sc = 0, scn = 0, sa = 0;
    Object.entries(ks).forEach(([kk, v]) => {
      const it = items.find(([, g]) => g[0] === p && (!g[1] || g[1].includes(kk)));
      const d = plookup(ish.disc, it ? it[0] : p, p)[1];
      sc += v.sc; scn += v.sc * (1 - d); sa += v.sa;
    });
    out[p] = { sc, scn, sa };
  });
  return out;
}
const curIsh = () => ISH || (ISH = parseIsh(D.prived_cfg.ish_csv));
function projDisc(k, ish) {  // проект → {цена м² со скидкой, тыс. ₽; скидка в среднем} (только где скидка есть)
  const out = {};
  Object.entries(discStats(k, ish)).forEach(([p, s]) => { if (s.sc && s.sa && s.scn < s.sc * (1 - 1e-6)) out[p] = { price: s.scn / s.sa / 1000, d: 1 - s.scn / s.sc }; });
  return out;
}
function locDisc(k, ish, skip) {  // локация целиком (все проекты экспозиции 30.11, кроме skip): цена м² по прайсу и с учётом всех доп. скидок «Исх»
  let sc = 0, scn = 0, sa = 0;
  Object.entries(discStats(k, ish)).forEach(([p, s]) => { if (p !== skip) { sc += s.sc; scn += s.scn; sa += s.sa; } });
  return sa ? { list: sc / sa / 1000, price: scn / sa / 1000, d: 1 - scn / sc } : null;
}
// плашки «Цены экспозиции»: средняя цена м² – по прайсу и с учётом всех доп. скидок
function priceKpis(k) {
  const X = D.locs[k].expo.kpi, T = locDisc(k, curIsh());
  const disc = T && T.d > 1e-6 ? `<div class="kd">с доп. скидками – <b>${nf(T.price)} тыс. ₽</b> <span title="Средняя доп. скидка по экспозиции локации, взвешенная по стоимости лотов">(–${nf(100 * T.d)}%)</span></div>` : "";
  return `<div class="kpis">${kpi("Средняя цена м²", "локация, по прайсам", nf(X.price) + " тыс. ₽", disc)}${kpi("Средняя площадь", "локация", nf(X.area) + " м²")}${kpi("Мин. стоимость лота", "", nf(X.min, 2) + " млн ₽")}${kpi("Макс. стоимость лота", "", nf(X.max, 2) + " млн ₽")}</div>`;
}
function priceDiscCard(k, PP) {  // слева в паре с «Средняя площадь» – строки на одном уровне
  if (!ISH) ISH = parseIsh(D.prived_cfg.ish_csv);
  const F = projDisc(k, ISH), any = PP.some(p => F[p.p]);
  return card("Экспозиция, средняя цена м², тыс. ₽", hbar(PP.map(p => ({ label: p.p, value: p.price, our: p.our, note: p.fin,
    inner: F[p.p] ? "со скидкой – " + nf(F[p.p].price, 1) : "",
    tip: `${p.p}: ${nf(p.price, 1)} тыс. ₽/м²` + (F[p.p] ? `, со скидкой ${nf(F[p.p].price, 1)} (−${nf(100 * F[p.p].d, 1)}%)` : "") })), { d: 1, w: 700, lw: 230, rh: hbarRh(PP.map(p => ({ label: p.p })), 230) }),
    "Подпись справа – преобладающая отделка лотов (по сайту девелопера)." + (any ? " Внутри столбца – цена с учётом доп. скидки; где скидки нет – без подписи." : ""));
}
let ISH = null, ISH_SRC = "сборки сайта", ISH_P = null;
function ishLive() {
  if (!ISH_P) ISH_P = fetch(D.prived_cfg.ish_url, { cache: "no-store" }).then(r => { if (!r.ok) throw 0; return r.text(); })
    .then(t => { const x = parseIsh(t); if (!x.lst.length) throw 0; ISH = x; ISH_SRC = "live"; ISH_T = new Date(); return x; }).catch(() => null);
  return ISH_P;
}
let ISH_T = null;
function privedSection(k) {
  if (!ISH) ISH = parseIsh(D.prived_cfg.ish_csv);
  const P = computePrived(k, ISH);
  if (!P) return "";
  return `<div id="prived-${k}">${privedHtml(k, P)}</div>`;
}
function privedHtml(k, P) {
  const L = D.locs[k];
  const R = P.rows, T = P.trend, eq = `y = ${nf(T.a, 4)}·x² ${T.b < 0 ? "–" : "+"} ${nf(Math.abs(T.b), 4)}·x + ${nf(T.c, 2)}`;
  const notIn = Object.keys(T.pts).filter(r => !T.rooms.includes(r));
  const src = ISH_SRC === "live" ? `доп. скидки и корр-ки – из «Исх» на ${ISH_T.toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : "доп. скидки и корр-ки – из «Исх» на момент сборки сайта (таблица сейчас недоступна)";
  let h = `<h2>Приведённые цены экспозиции</h2><div class="asof">На 30.11.2026 · цены приведены к отделке white box (под чистовую) и к средней площади экспозиции ${esc(P.base)} – ${nf(P.base_area)} кв. м, с учётом доп. скидок · ${src}</div>`;
  if (P.skipped && P.skipped.length) h += `<div class="warn">Строки перечня «Исх» без сопоставления с Объективом (не показаны): ${P.skipped.map(esc).join(", ")}.</div>`;
  const PP = D.prived_prev && D.prived_prev[k], pm = PP ? D.prived_prev.mon : "", pv = {};
  if (PP) PP.rows.forEach(([n, d, p]) => pv[n] = { d, p });
  const sgi = d => (d > 0 ? "+" : d < 0 ? "–" : "") + Math.abs(d) + "%";
  const prevNote = r => !PP ? "" : r.our ? (pv[r.name] ? `${pm} ${nf(pv[r.name].p)}` : "") : pv[r.name] ? `${pm} ${sgi(pv[r.name].d)}` : `${pm} —`;
  const prevTip = r => !PP ? "" : pv[r.name] ? `\nв ${pm === "окт." ? "октябре" : pm}: ${r.our ? "" : sgi(pv[r.name].d) + ", "}${nf(pv[r.name].p)} тыс. ₽/м²` : `\nв ${pm === "окт." ? "октябре" : pm}: не было в сравнении`;
  const gone = PP ? PP.rows.filter(([n]) => !R.some(r => r.name === n)) : [];
  h += card("Приведённая средняя цена м², тыс. ₽", hbar(R.map(r => ({ label: r.name, value: r.adj, our: r.our, note: r.our ? "" : sg0(100 * r.vs), note2: prevNote(r), tip: `${r.name}: ${nf(r.adj)} тыс. ₽/м² (${sg0(100 * r.vs)} к ${P.base}), ${r.n} лот.` + prevTip(r) })), { d: 1, w: 1000, lw: 330 }));
  // расчёт (тренд, методика, таблица) – скрыт под «глазиком»
  h += `<details class="calc"><summary title="Показать / скрыть расчёт"><svg class="eye" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M1.5 12S5.5 4.5 12 4.5 22.5 12 22.5 12 18.5 19.5 12 19.5 1.5 12 1.5 12Z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span class="show">Показать расчёт</span><span class="hide">Скрыть расчёт</span></summary>`;
  h += `<div class="grid2">` + card("Тренд: цена м² от площади (экспозиция локации)", trendChart(T, P.base_area),
    `Точки – средняя площадь и средневзвешенная цена м² по комнатности (экспозиция локации на 30.11.2026). Тренд – полином 2-й степени по: ${T.rooms.join(", ")}${T.weights === "lots" ? " (взвешен по числу лотов: комнатность, которой в локации меньше, влияет слабее)" : ""}; ${eq}, R² = ${nf(T.r2, 3)}.` +
    (notIn.length ? ` Не учтены (пустые точки): ${notIn.join(", ")}${T.weights ? "." : " – с ними линия тренда заметно хуже описывает фактические значения."}` : "") + " Комнатности менее чем с 20 лотами не показываются.") +
    card("Как считается", `<ul class="concl" style="font-size:14px">
<li>Средняя цена м² проекта (очереди) – средневзвешенная по экспозиции Объектива, за вычетом доп. скидки и с поправкой на отделку (лист «Исх»).</li>
<li>Поправка на площадь: цена × тренд(${nf(P.base_area)} м²) / тренд(ср. площадь проекта) – так цена пересчитывается к средней площади нашего проекта.</li>
<li>Отклонение – приведённая цена проекта к приведённой цене ${esc(P.base)}${P.base.endsWith(".") ? "" : "."}</li></ul>`) + `</div>`;
  h += card("Расчёт приведённых цен", table(["Проект / очередь", "Лотов", "Ср. площадь, м²", "Ср. цена м², тыс. ₽", "Доп. скидка", "Корр-ка на отделку, тыс. ₽/м²", "Цена с учётом скидки и отделки", "Корр-ка на площадь", "Приведённая цена м², тыс. ₽", "К нашему проекту"].concat(PP ? ["К нашему проекту в октябре"] : []),
    R.map(r => ({ cls: r.our ? "our" : "", cells: [esc(r.name), r.n, nf(r.area), nf(r.price), r.disc ? pf(r.disc, r.disc * 100 % 1 ? 1 : 0) : "—", r.fin ? nf(r.fin) : "—", nf(r.price_net), sg(100 * r.corr), nf(r.adj), r.our ? "—" : { v: sg0(100 * r.vs), c: Math.round(100 * r.vs) ? cls(r.vs) : "" }].concat(PP ? [r.our ? "—" : pv[r.name] ? sgi(pv[r.name].d) : "—"] : []) }))));
  h += `</details>`;
  return h;
}
// кратко о сделках наших проектов за месяц (под диаграммой приведённых цен сделок)
const OUR_IN = { alisa: "В Алисе", md: "В Милом доме", dnk: "В ДНК", pulman: "В Пульмане" };
const nsd = n => n + " " + (n % 10 === 1 && n % 100 !== 11 ? "сделка" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "сделки" : "сделок");
function ourDealsNote(k, R) {
  const L = D.locs[k], O = R.filter(r => r.proj === L.our).sort((a, b) => b.our - a.our || a.name.localeCompare(b.name, "ru"));
  if (!O.length) return "";
  const n = O.reduce((a, r) => a + r.n, 0), fn = O.reduce((a, r) => a + (r.fin_cost_n || 0), 0), fc = O.reduce((a, r) => a + (r.fin_cost || 0), 0);
  const parts = O.length > 1 ? " (" + O.map(r => `${esc(r.name.replace(L.our, "").trim() || r.name)} – ${nsd(r.n)}`).join(", ") + ")" : "";
  const sm = k === "dnk" ? (DNK_SM ? ", включая продажи «Свободы Мысли»" : ", без продаж «Свободы Мысли»") : "";
  const fin = fn ? `; ${fn === n ? "все" : "из них " + fn} – с доп. отделкой (${nf(fc / 1e6, 2)} млн ₽, вычтена из бюджета), ${fn === n ? "" : "остальные – white box"}` : ", с отделкой white box";
  // тип оплаты и средняя скидка – «Воронка продаж_Екб»: «Сделки_Алиса_ДМД2» (Алиса, 2 оч.) и «Сделки» (1 оч. ДМД и ДНК)
  const pay = {}, dn = O.reduce((a, r) => a + (r.disc_n || 0), 0), dw = O.reduce((a, r) => a + (r.disc_w || 0), 0), dl = O.reduce((a, r) => a + (r.disc_l || 0), 0);
  O.forEach(r => Object.entries(r.pay || {}).forEach(([t, c]) => pay[t] = (pay[t] || 0) + c));
  const pn = Object.values(pay).reduce((a, c) => a + c, 0), ORD = ["Ипотека", "100% оплата", "Рассрочка"];
  const pays = Object.entries(pay).sort((a, b) => (ORD.indexOf(a[0]) + 1 || 9) - (ORD.indexOf(b[0]) + 1 || 9) || b[1] - a[1]).map(([t, c]) => `${t === "100% оплата" ? t : t.toLowerCase()} – ${c}`).join(", ");
  const dm = dl ? dw / dl : null;  // взвешенная по цене по прайсу (как итог в таблице)
  const cov = m => m < n ? ` (по ${m} из ${n} сделок)` : "";
  const extra = (pn ? ` Тип оплаты: ${pays}${cov(pn)}.` : "") + (dm != null ? ` Средняя скидка – ${nf(Math.abs(dm))}%${cov(dn)}.` : "");
  return `<b style="color:var(--ink)">${OUR_IN[k]} в ноябре ${nsd(n)}${parts}${sm}${fin.replace(/, $/, "")}.${extra} Все сделки приведены к отделке white box.</b><br>`;
}
function dealsPrivedHtml(k) {
  const L = D.locs[k], P = L.deals.prived;
  if (!P) return "";
  const R = P.rows, T = P.trend, used = new Set(T.rooms), notIn = Object.keys(T.pts).filter(r => !used.has(r));
  const smNote = k === "dnk" ? (DNK_SM ? " · наш проект – со сделками «Свободы Мысли»" : " · наш проект – без сделок «Свободы Мысли»") : "";
  let h = `<h2>Приведённые цены сделок</h2><div class="asof">Сделки за ноябрь 2026 · цены приведены к отделке white box (под чистовую) и к средней площади сделок ${esc(P.base)} – ${nf(P.base_area)} кв. м · без корректировки на доп. скидки (в ценах сделок они уже учтены)${smNote}</div>`;
  const sw = (st) => `<svg width="22" height="14" style="vertical-align:-2px;margin-right:6px"><defs><pattern id="lg-h-${k}" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--card)"/><line x1="0" y1="0" x2="0" y2="6" stroke="var(--blue)" stroke-width="2.2"/></pattern></defs><rect x="1" y="1" width="20" height="12" rx="6" fill="${st}" stroke="var(--blue)" stroke-width="1.2"/></svg>`;
  const lg = `<div class="legend"><span>${sw(`url(#lg-h-${k})`)}Чистовая отделка</span><span>${sw("var(--blue2)")}Под чистовую</span><span><i style="background:var(--red)"></i>${esc(P.base)}</span><span style="color:var(--ink3)">Размер круга – объём экспозиции</span></div>`;
  h += card("Приведённая средняя цена м² сделок, тыс. ₽", lg + bubble(R.map(r => ({ label: r.name, x: r.n, y: r.adj, size: r.expo, our: r.our, hatch: r.fin === "Чистовая", pct: r.our ? "" : sg0(100 * r.vs),
    tip: `${r.name}: ${nf(r.adj)} тыс. ₽/м²${r.our ? "" : ` (${sg0(100 * r.vs)} к ${P.base})`}\nСделок за ноябрь: ${r.n}, ср. площадь ${nf(r.area)} м², ср. цена ${nf(r.price)} тыс. ₽/м²\nОтделка: ${r.fin || "н/д"}${r.fin_corr ? `, корр-ка до white box ${nf(r.fin_corr)} тыс. ₽/м²` : ""}\nЭкспозиция на 30.11: ${r.expo ? r.expo + " лот." : "нет"}` })),
    { id: k, h: R.length > 14 ? 700 : 600, ref: R.find(r => r.our).adj, xlab: "Количество сделок за ноябрь, шт.", ylab: "тыс. ₽/м²", title: "Приведённая цена сделок" }),
    ourDealsNote(k, R).replace(/<br>$/, ""));
  h += `<details class="calc"><summary title="Показать / скрыть расчёт"><svg class="eye" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M1.5 12S5.5 4.5 12 4.5 22.5 12 22.5 12 18.5 19.5 12 19.5 1.5 12 1.5 12Z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span class="show">Показать расчёт</span><span class="hide">Скрыть расчёт</span></summary>`;
  const C = T.cands.slice().sort((a, b) => b.r2 - a.r2);
  h += `<div class="grid2">` + card("Тренд: цена м² от площади (сделки локации)", trendChart(T, P.base_area, "сд."),
    `Точки – средняя площадь и средневзвешенная цена м² сделок локации за ноябрь по комнатности. Модель – ${TFORM[T.form]}: ${teq(T.form, T.p)}, R² = ${nf(T.r2, 3)}.` +
    (notIn.length ? ` Не в тренде (пустые точки): ${notIn.join(", ")} – меньше ${T.min_deals} сделок.` : "") +
    (T.r2 < 0.7 ? ` <b>Связь цены м² с площадью в сделках этого месяца слабая</b> – поправки на площадь небольшие и неточные.` : "")) +
    card("Модели тренда", table(["Модель", "Уравнение", "R²", ""], C.map(c => ({ cls: c.form === T.form ? "our" : "", cells: [TFORM[c.form], teq(c.form, c.p), nf(c.r2, 3), c.form === T.form ? "выбрана" : c.dec ? "" : "загибается вверх"] }))),
      `Подобраны те же линии тренда, что в Excel (по точкам комнатности); выбрана модель с наибольшим R² – ближе всего к фактическим ценам. Не берутся модели, которые на диапазоне площадей после снижения снова растут («загибаются вверх»). Полином – при 4 точках и больше. На октябрьском расчёте правило даёт те же уравнения, что в файле аналитика.`) + `</div>`;
  h += card("Как считается", `<ul class="concl" style="font-size:14px">
<li>Проекты и очереди – как в приведённых ценах экспозиции (перечень «Исх»); сделки в корпусах, которых нет в перечне, и проекты локации вне перечня – отдельными строками. Показаны строки со сделками за ноябрь.</li>
<li>Ср. площадь и ср. цена м² (Σ бюджет / Σ площадь) – по сделкам ноября; наши проекты и Гринвич – из «Сделки для Объектива», остальные – Объектив. Объём экспозиции – лотов в срезе на 30.11.2026.</li>
<li>Корр-ка на отделку до white box: конкуренты – из «Исх» (как в приведённых ценах экспозиции; на одну секцию / корпус – пропорционально площади сделок этой части); наши проекты – из бюджета сделки вычитается стоимость доп. отделки («Воронка продаж_Екб», лист «Сделки_Алиса_ДМД2», столбец AI). Доп. скидки не корректируются – в ценах сделок они уже учтены.</li>
<li>Поправка на площадь: (цена + корр-ка на отделку) × тренд(${nf(P.base_area)} м²) / тренд(ср. площадь строки).</li>
<li>Отклонение – приведённая цена к приведённой цене ${esc(P.base)}.</li></ul>`);
  h += card("Расчёт приведённых цен сделок", table(["Проект / очередь", "Ср. площадь, м²", "Ср. цена м², тыс. ₽", "Корр-ка на отделку, тыс. ₽/м²", "Цена white box", "Тренд, тыс. ₽/м²", "Корр-ка на площадь", "Приведённая цена м², тыс. ₽", "К нашему проекту", "Сделок", "Экспозиция, шт."],
    R.map(r => ({ cls: r.our ? "our" : "", cells: [esc(r.name), nf(r.area), nf(r.price), Math.abs(r.price_net - r.price) > 1e-6 ? { v: nf(r.price_net - r.price), t: r.fin_cost ? `Стоимость доп. отделки ${r.fin_cost_n} сд. – ${n0(r.fin_cost)} ₽ («Воронка продаж_Екб»), вычтена из бюджета` : r.fin_key + (r.fin_share < 0.999 ? ` – ${n0(100 * r.fin_share)}% площади сделок` : "") } : "—", nf(r.price_net), nf(r.tr), sg(100 * r.corr), nf(r.adj), r.our ? "—" : { v: sg(100 * r.vs), c: Math.round(100 * r.vs) ? cls(r.vs) : "" }, r.n, r.expo || "—"] }))),
    "Экспозиция «—» – проекта (корпуса) нет в срезе Объектива на 30.11.2026.");
  h += `</details>`;
  return h;
}
function pageLoc(k) {
  const L = D.locs[k], E = L.expo, X = E.kpi, S = E.series, DL = L.deals, K = DL.kpi, our = L.our, hist = L.hist_our;
  const t = E.rooms[E.rooms.length - 1];
  let h = `<h2>${L.name}</h2><div class="asof">Экспозиция на 30.11.2026 · сделки за ноябрь 2026 · наш проект – ${our}</div>`;
  h += card("Основные выводы", `<div id="concl-${k}">${conclHtml(k)}</div>`);
  h += card("Конкуренты в локации", `<div class="chips">${L.list.map(p => `<span class="${p === our || (k === "md" && p === "Милый дом (BAZA)") ? "our" : ""}">${esc(p)}</span>`).join("")}</div>`);
  h += mapCard(k);
  h += compTable(k);

  // объём предложения
  h += `<h2>Объём предложения</h2><div class="asof">На 30.11.2026</div>`;
  h += `<div class="kpis">${kpi(our, "Экспозиция ноя 26", n0(X.our_n) + " шт.", "", true)}${kpi("КО", "Экспозиция ноя 26", n0(X.ko_n) + " шт.")}${kpi(our, "Ср. цена м² ноя 26", nf(X.our_price) + " тыс. ₽", X.our_price_d != null ? "МкМ " + sg(X.our_price_d) : k === "pulman" ? "по листу «Пульман_Экспоз»" : "", true)}${kpi("КО", "Ср. цена м² ноя 26", nf(X.ko_price) + " тыс. ₽", "МкМ " + sg(X.ko_price_d))}</div>`;
  h += card("Экспозиция локации по месяцам, шт.", legend([["var(--blue)", "Экспозиция локации"], ["var(--red)", `Доля ${our} (подпись под столбцом)`]]) +
    vbar({ labels: M, values: S.map(s => s.n), under: i => S[i].our ? nf(100 * S[i].our / S[i].n) + "%" : "", mid: i => S[i].dn != null ? sg(S[i].dn) : "", tip: i => `${M[i]}: ${n0(S[i].n)} лотов${S[i].dn != null ? " (" + sg(S[i].dn) + " к пред. месяцу)" : ""}, ${our} – ${S[i].our}` }) + expoWhyList(S, our));
  // аномалии экспозиции ноября к октябрю: кол-во – наибольшее изменение по комнатностям и не меньше его половины (от 10 лотов, без «Всего»); площадь – от 1%; цена м² – от 0,5%; только если лотов по комнатности ≥ 10 в обоих месяцах
  const EXMAX = Math.max(0, ...E.rooms.filter(r => r.room !== "Всего" && r.n_prev != null).map(r => Math.abs(r.n - r.n_prev)));
  const EXA = { n: "Количество лотов", area: "Средняя площадь", price: "Средняя цена м²" };
  const exA = (key, r, d, txt) => {
    const c = cls(d), big = r.n >= 10 && r.n_prev >= 10;
    const hit = d != null && big && (key === "n" ? r.room !== "Всего" && Math.abs(d) >= 10 && Math.abs(d) >= EXMAX / 2 : Math.abs(d) >= (key === "area" ? 1 : 0.5) - 1e-9);
    if (!hit) return { v: txt, c };
    const f = key === "n" ? x => n0(x) + " шт." : x => nf(x) + (key === "area" ? " м²" : " тыс. ₽");
    const a = key === "n" ? [r.n_prev, r.n] : key === "area" ? [r.area_prev, r.area] : [r.price_prev, r.price];
    return { v: txt, c: c + (d > 0 ? " hl-up" : " hl-dn"), t: `${EXA[key]}, ${r.room}: октябрь ${f(a[0])} → ноябрь ${f(a[1])} (${key === "n" ? sgi(d) + " шт., " + sg(r.dn) : sg(d)})` };
  };
  h += card("Экспозиция за ноябрь 2026 и сравнение с предыдущим месяцем" + (k === "pulman" ? " (конкуренты, без Пульмана)" : ""), table(
    ["Комнаты", "Экспозиция<br>ноябрь", "Экспозиция<br>октябрь", "МкМ, шт.", "МкМ, %", "Ср. площадь<br>ноябрь", "Ср. площадь<br>октябрь", "МкМ, %", "Ср. цена м²<br>ноябрь, тыс. ₽", "Ср. цена м²<br>октябрь, тыс. ₽", "МкМ, %"],
    E.rooms.map(r => ({ cls: r.room === "Всего" ? "tot" : "", cells: [r.room, n0(r.n), n0(r.n_prev), r.n_prev == null ? "" : exA("n", r, r.n - r.n_prev, r.n === r.n_prev ? "0" : sgi(r.n - r.n_prev)), { v: sg(r.dn), c: cls(r.dn) }, nf(r.area), nf(r.area_prev), exA("area", r, r.darea, sg(r.darea)), nf(r.price), nf(r.price_prev), exA("price", r, r.dprice, sg(r.dprice))] }))),
    `Выделены заметные изменения ноября к октябрю: <span class="sw" style="background:var(--hlUp)"></span>рост, <span class="sw" style="background:var(--hlDn)"></span>снижение. Пороги: количество – наибольшее изменение в штуках по комнатностям и изменения не меньше его половины (от 10 лотов, без строки «Всего»), средняя площадь – от 1%, средняя цена м² – от 0,5%; комнатности, где лотов меньше 10 хотя бы в одном месяце, не выделяются. Наведите на ячейку – значения за оба месяца.`);
  h += card("Экспозиция: средняя цена м² и средняя площадь", legend([["var(--blue)", "Средняя цена м², тыс. ₽ (линия)"], ["var(--blue2)", "Средняя площадь, м² (столбцы)"]]) +
    combo(M, S.map(s => s.price), S.map(s => s.area), S.map(s => s.darea)),
    "В середине столбца – изменение средней площади к предыдущему месяцу." + (k === "pulman" ? " За ноябрь – по конкурентам без Пульмана." : ""));
  h += `<div id="plines-${k}">${projLinesCard(k, "expo")}</div>`;

  // по проектам
  const P = E.projects;
  // выделяются изменения экспозиции более чем на 10 шт.
  const PN = P.reduce((a, p) => a + p.n, 0), PNP = P.reduce((a, p) => a + (p.n_prev || 0), 0), PNC = P.reduce((a, p) => a + (p.n_prev == null ? 0 : p.n), 0), NOPREV = P.filter(p => p.n_prev == null).map(p => p.p);
  h += `<h2>Экспозиция по проектам</h2><div class="asof">На 30.11.2026</div>`;
  h += `<div class="pjchips"><span>Карточки проектов:</span>${L.map.map(m => pjl(k, m.p)).join("")}</div>`;
  h += `<div class="grid2">` + card("Экспозиция по проектам, шт.", hbar(P.map(p => ({ label: p.p, value: p.n, our: p.our, note: nf(p.share) + "%" })), { d: 0, w: 480, lw: 190, rh: 34, title: "Экспозиция по проектам" })) +
    card("Изменение за месяц", table(["Проект", "Ноябрь", "Октябрь", "Изм.", "Изм., %"],
      P.map(p => {
        const d = p.n_prev == null ? null : p.n - p.n_prev, hl = d != null && Math.abs(d) > 10 ? (d > 0 ? " hl-up" : " hl-dn") : "", t = hl ? `Изменение более чем на 10 шт.: октябрь ${n0(p.n_prev)} → ноябрь ${n0(p.n)} (${sgi(d)} шт., ${sg(pc(p.n, p.n_prev))})` : "";
        return { cls: p.our ? "our" : "", cells: [pjl(k, p.p), n0(p.n), p.n_prev == null ? "—" : n0(p.n_prev), d == null ? "—" : { v: d === 0 ? "0" : sgi(d), c: cls(d) + hl, t }, { v: sg(pc(p.n, p.n_prev)), c: cls(pc(p.n, p.n_prev)) + hl, t }] };
      }).concat([{ cls: "tot", cells: ["Всего", n0(PN), n0(PNP), { v: sgi(PNC - PNP), c: cls(PNC - PNP) }, { v: sg(pc(PNC, PNP)), c: cls(pc(PNC, PNP)) }] }])),
      `Выделены проекты, где экспозиция изменилась более чем на 10 шт.: <span class="sw" style="background:var(--hlUp)"></span>рост, <span class="sw" style="background:var(--hlDn)"></span>снижение.` + (NOPREV.length ? ` Изменение «Всего» – без проектов, по которым нет данных за октябрь (${NOPREV.map(esc).join(", ")}).` : "")) + `</div>`;
  h += card("Экспозиция по проектам и комнатности, шт.", table(["Проект", ...ROOMS, "Всего"], P.map(p => ({ cls: p.our ? "our" : "", cells: [esc(p.p), ...ROOMS.map(r => p.rooms[r] || ""), n0(p.n)] }))));

  // цены
  const PP = P.filter(p => p.n > 0).slice().sort((a, b) => b.price - a.price);
  h += `<h2>Цены экспозиции</h2><div class="asof">На 30.11.2026, по прайсам</div>`;
  h += `<div id="pricekpi-${k}">${priceKpis(k)}</div>`;
  const AR = PP.map(p => ({ label: p.p, value: p.area, our: p.our, tip: `${p.p}: ${nf(p.area, 1)} м²` })), rh = hbarRh(AR, 230);
  h += `<div class="hpair"><div class="hp-l" id="pricedisc-${k}">` + priceDiscCard(k, PP) + `</div><div class="hp-r">` +
    card("Экспозиция, ср. площадь, м²", `<div class="only-d">${hbar(AR, { d: 1, w: 300, lw: 8, rh, nolab: true })}</div><div class="only-m">${hbar(AR, { d: 1, w: 700, lw: 230 })}</div>`, "Строки – те же проекты, что и слева, в том же порядке.") + `</div></div>`;
  const PC = PP.filter(p => p.price_prev != null);
  h += card("Средняя цена м² по проектам: октябрь и ноябрь, тыс. ₽", legend([["var(--blue2)", "Октябрь"], ["var(--blue)", "Ноябрь"], ["var(--red)", our + " (ноябрь)"]]) +
    gbar(PC.map(p => p.p), PC.map(p => p.price_prev), PC.map(p => p.price), { our: i => PC[i].our, pct: PC.map(p => p.dprice) }) + whyList(PC),
    "Над столбцами – изменение средней цены м² за ноябрь. Переоценка – изменение цен лотов, которые были в продаже и в октябре, и в ноябре (сравнение по каждому лоту). Структура – выбытие лотов (продажи, снятие) и вывод новых. Изменения меньше 0,3% не расшифровываются. Цветом выделена переоценка – реальное изменение цен: <span class=\"rp up\">повышение</span>, <span class=\"rp dn\">снижение</span>.");
  h += privedSection(k);

  // сделки
  const DS = DL.series;
  h += k === "dnk"
    ? `<div class="dhead" id="deals-head"><h2>Сделки за ноябрь 2026</h2><div class="seg" role="group" aria-label="Сделки Свободы Мысли">` +
      `<button data-sm="1" class="${DNK_SM ? "on" : ""}">Сделки со СМ</button><button data-sm="0" class="${DNK_SM ? "" : "on"}">Сделки без СМ</button></div></div>` +
      `<div class="asof">ДДУ + ДКП, по дате договора · ${DNK_SM ? "наш проект – с продажами «Свободы Мысли» (2 очередь)" : "наш проект – без продаж «Свободы Мысли» (СМ): во 2 очереди только статус «Продано»"}</div>`
    : `<h2>Сделки за ноябрь 2026</h2><div class="asof">ДДУ + ДКП, по дате договора</div>`;
  h += `<div class="kpis">${kpi(our, "Сделки ноя 26", k === "pulman" ? "—" : K.our_n + " шт.", k === "pulman" ? "данных о сделках пока нет" : "МкМ " + sg(K.our_dn) + ` (окт. – ${K.our_n_prev})`, true)}${kpi("КО", "Сделки ноя 26", K.ko_n + " шт.")}${kpi(our, "Ср. цена м² сделок ноя 26", K.our_price != null ? nf(K.our_price) + " тыс. ₽" : "—", K.our_dprice != null ? "МкМ " + sg(K.our_dprice) : "", true)}${kpi("КО", "Ср. цена м² сделок ноя 26", nf(K.ko_price) + " тыс. ₽", "МкМ " + sg(K.ko_dprice))}</div>`;
  h += card("Сделки в локации по месяцам, шт.", legend([["var(--blue)", "Сделки локации"], ["var(--red)", `Доля ${our} (подпись под столбцом)`]]) +
    vbar({ labels: M, values: DS.map(s => s.n), color: () => "var(--blue)", under: i => DS[i].our ? nf(100 * DS[i].our / DS[i].n) + "%" : "", mid: i => DS[i].dn != null ? sg(DS[i].dn) : "", tip: i => `${M[i]}: ${DS[i].n} сделок${DS[i].dn != null ? " (" + sg(DS[i].dn) + " к пред. месяцу)" : ""}, ${our} – ${DS[i].our}` }),
    "В середине столбца – изменение к предыдущему месяцу.");
  h += `<div class="grid2">` + card("Сделки, средняя цена м², тыс. ₽: наш проект и конкуренты", legend([["var(--red)", our], ["var(--blue)", "КО"]]) +
    line(M, [{ name: "КО", color: "var(--blue)", values: DS.map(s => s.ko_price) }].concat(k === "pulman" ? [] : [{ name: our, color: "var(--red)", values: DS.map(s => s.our_price) }]), { d: 0, w: 600, h: 400 })) +
    card("Сделки, средняя цена м² и средняя площадь по локации", legend([["var(--blue)", "Средняя цена м², тыс. ₽ (линия)"], ["var(--blue2)", "Средняя площадь, м² (столбцы)"]]) +
      combo(M, DS.map(s => s.price), DS.map(s => s.area), DS.map((s, i) => i ? pc(s.area, DS[i - 1].area) : null), { w: 600, h: 420, pd: 0, title: "Сделки: средняя цена м² и средняя площадь по месяцам" }),
      "В середине столбца – изменение средней площади к предыдущему месяцу.") + `</div>`;
  h += projLinesCard(k, "deals");
  // отклонения последнего месяца к предыдущему: проект – от 30% и от 3 сделок, итог – от 15%
  const pmCells = (x, xp, isTot) => {  // [ноябрь, изменение к октябрю, %]
    const d = x - xp, r = xp ? 100 * d / xp : null;
    const hit = isTot ? r != null && Math.abs(r) >= 15 : Math.abs(d) >= 3 && (r == null || Math.abs(r) >= 30);
    const o = hit ? { c: d > 0 ? "hl-up" : "hl-dn", t: `${M[PREV]}: ${xp} → ${M[CUR]}: ${x} (${sgi(d)} сделок${r != null ? ", " + sg(r, 0) : ""})` } : { c: "" };
    return [{ ...o, v: x }, { ...o, v: r == null ? "—" : sg(r, 0), c: (o.c + " " + cls(r)).trim() }];
  };
  h += card("Сделки по проектам, шт.", table(["Проект", ...M, "Изм. к окт."],
    Object.entries(DL.pm).map(([p, v]) => {
      const pm = v[CUR] || v[PREV] ? pmCells(v[CUR] || 0, v[PREV] || 0, false) : ["", ""];
      return { cls: p === our ? "our" : "", cells: [pjl(k, p), ...v.map((x, i) => i === CUR ? pm[0] : (x || "")), pm[1]] };
    })
      .concat([{ cls: "tot", cells: ["Всего", ...DS.map((x, i) => i === CUR ? pmCells(x.n, DS[PREV].n, true)[0] : x.n), pmCells(DS[CUR].n, DS[PREV].n, true)[1]] }])),
    `«Изм. к окт.» – изменение числа сделок в ноябре к октябрю. Выделены заметные отклонения: <span class="sw" style="background:var(--hlUp)"></span>рост, <span class="sw" style="background:var(--hlDn)"></span>снижение – по проекту от 30% и не меньше 3 сделок, по локации от 15%.`);
  const NV = DL.nov;
  h += `<div class="grid2">` + card("Сделки по проектам за ноябрь 2026, шт.", hbar(NV.map(p => ({ label: p.p, value: p.n, our: p.our, note: `(${p.share}%)` })), { d: 0, w: 520, lw: 200, rh: 32, title: "Сделки по проектам за ноябрь" })) +
    card("Сделки по комнатности за ноябрь 2026, шт.", pie(ROOMS.map((r, j) => ({ label: r, value: DL.nrooms[r].n, color: ROOMC[j], ink: ROOMINK[j] })).filter(it => it.value), { w: 600, h: 260, center: "сделок", title: "Сделки по комнатности" })) + `</div>`;
  const R = DL.rooms, TOT = R["Всего"].cnt;
  // аномалии ноября к октябрю: порог по показателю; для площади, цены и ипотеки – только при ≥ 3 сделках в обоих месяцах
  const cntOf = (r, i) => r === "Всего" ? TOT[i] : (R[r].cnt[i] || 0) * TOT[i] / 100;
  const AN = { cnt: { abs: 5, u: " п.п." }, area: { rel: 5 }, price: { rel: 3 }, budget: { rel: 5 }, mort: { abs: 15, u: " п.п." }, n: { rel: 15 } };
  const anom = (key, r, arr, f) => arr.map((v, i) => {
    const txt = f(v);
    if (i !== CUR || v == null || arr[PREV] == null) return txt;
    const A = AN[key], d = A.abs ? v - arr[PREV] : pc(v, arr[PREV]);
    if (d == null || Math.abs(d) < (key === "mort" && r === "Всего" ? 5 : A.abs || A.rel)) return txt;  // доля ипотеки в целом по локации – от 5 п.п.
    if (key !== "cnt" && key !== "n" && (cntOf(r, CUR) < 3 || cntOf(r, PREV) < 3)) return txt;
    return { v: txt, c: d > 0 ? "hl-up" : "hl-dn", t: `${M[PREV]}: ${f(arr[PREV])} → ${M[CUR]}: ${txt} (${sg(d, 1, A.u || "%")})` };
  });
  const fv = v => v == null ? "" : nf(v);
  // одна таблица (как «профиль спроса»): строка-итог по показателю + строки по комнатности
  const rtd = c => typeof c === "object" && c ? `<td class="${c.c || ""}"${c.t ? ` title="${esc(c.t)}"` : ""}>${c.v}</td>` : `<td>${c ?? ""}</td>`;
  const rblk = (name, totCells, key, f) => `<tr class="sec"><td>${name}</td>${totCells.map(rtd).join("")}</tr>` +
    (key ? ROOMS.filter(r => R[r][key].some(v => v != null && v !== 0)).map(r => `<tr class="sub"><td>${r}</td>${anom(key, r, R[r][key], f).map(rtd).join("")}</tr>`).join("") : "");
  const rtab = `<div class="tw"><table class="prof rm"><thead><tr><th></th>${M.map(m => `<th>${m}</th>`).join("")}</tr></thead><tbody>` +
    rblk("Сделок, шт.<span class=\"note\"> (по комнатности – доля, %)</span>", anom("n", "Всего", TOT, v => v == null ? "" : String(v)), "cnt", fv) +
    rblk("Ср. площадь, м²", anom("area", "Всего", R["Всего"].area, fv), "area", fv) +
    rblk("Цена м², тыс. ₽", anom("price", "Всего", R["Всего"].price, fv), "price", fv) +
    rblk("Бюджет, млн ₽", anom("budget", "Всего", DL.budget, v => nf(v)), null) +
    rblk("Ипотека, %", anom("mort", "Всего", R["Всего"].mort, v => v == null ? "" : v + "%"), "mort", v => v == null ? "" : v + "%") + `</tbody></table></div>`;
  h += card("Сделки по комнатности по месяцам", rtab,
    `Выделены заметные изменения ${M[CUR]} к ${M[PREV]}: <span class="sw" style="background:var(--hlUp)"></span>рост, <span class="sw" style="background:var(--hlDn)"></span>снижение. Пороги: доля комнатности – от 5 п.п., доля ипотеки – от 15 п.п. по комнатности и от 5 п.п. в строке «Ипотека», число сделок – от 15%, площадь и бюджет – от 5%, цена м² – от 3%; для площади, цены и ипотеки – если сделок по комнатности не меньше 3 в обоих месяцах. Наведите на ячейку – значения за оба месяца.`);
  // доля ипотеки: высокая / низкая – отклонение от локации от 20 п.п., при ≥ 3 сделках
  const MD = 20, mcell = x => x.n >= 3 && Math.abs(x.mort - K.mort) >= MD
    ? { v: x.mort + "%", c: x.mort > K.mort ? "hl-a" : "hl-b", t: `${x.mort > K.mort ? "Высокая" : "Низкая"} доля ипотеки: ${x.mort}% при ${K.mort}% по локации (${sg(x.mort - K.mort, 0, " п.п.")})` } : x.mort + "%";
  h += card("Сделки за ноябрь 2026 по проектам", table(["Проект", "Отделка", "Сделки, шт.", "Ср. площадь, м²", "Ср. цена м², тыс. ₽", "Ср. бюджет лота, млн ₽", "Доля ипотеки"],
    NV.flatMap(p => [{ cls: p.our ? "our" : "", cells: [`<b>${esc(p.p)}</b>`, p.fin, p.n, nf(p.area), nf(p.price), nf(p.budget), mcell(p)] }]
      .concat((p.corp || []).map(c => ({ cls: "sub", cells: [esc(c.k), c.fin, c.n, nf(c.area), nf(c.price), nf(c.budget), mcell(c)] }))))
      .concat([{ cls: "tot", cells: ["Всего", "", K.n, nf(K.area), nf(K.price), nf(K.budget), K.mort + "%"] }])),
    `Доля ипотеки: <span class="sw" style="background:var(--hlA)"></span>высокая, <span class="sw" style="background:var(--hlB)"></span>низкая – отличается от локации (${K.mort}%) на ${MD} п.п. и больше; проекты и очереди с 3 и более сделками.`);
  // 7) по каждой комнатности (столбцу) среди всех проектов: лидер (при равенстве – все) и заметно выше среднего –
  //    не меньше 1,5 × средней по проектам с продажами этой комнатности (от 3 сделок)
  const TOPK = 1.5;
  const topRoom = (x, r, isTot) => {
    if (isTot) return null;
    const val = p => (r ? p.rooms[r].n : p.n) || 0, col = NV.map(val).filter(v => v > 0);
    const v = val(x), mx = Math.max(...col), avg = col.reduce((a, b) => a + b, 0) / col.length, all = r ? DL.nrooms[r].n : K.n;
    const t = `${x.p}${r ? ", " + r : ""}: ${v} из ${all} сделок локации (${n0(100 * v / all)}%); в среднем по проектам – ${nf(avg)}`;
    if (v >= 2 && v === mx) return { c: "top", t: "Больше всего. " + t };
    if (v >= 3 && v >= TOPK * avg) return { c: "top2", t: "Заметно выше среднего. " + t };
    return null;
  };
  // 8) самый дешёвый / самый дорогой бюджет по комнатности (столбцу)
  const bcol = r => NV.map(p => r ? (p.rooms[r].n ? p.rooms[r].budget : null) : p.budget).filter(v => v != null);
  const budHl = (x, r, isTot) => {
    if (isTot) return null;
    const v = r ? x.rooms[r].budget : x.budget, col = bcol(r);
    if (col.length < 2 || Math.min(...col) === Math.max(...col)) return null;
    if (v === Math.min(...col)) return { c: "hl-up", t: `Самый дешёвый лот${r ? " (" + r + ")" : ""}: ${x.p} – ${nf(v)} млн ₽` };
    if (v === Math.max(...col)) return { c: "hl-dn", t: `Самый дорогой лот${r ? " (" + r + ")" : ""}: ${x.p} – ${nf(v)} млн ₽` };
    return null;
  };
  // единая таблица «профиль спроса»: столбцы – проекты и Итого; блоки – сделки, площадь, цена м², бюджет, ипотека (с разбивкой по комнатности)
  const RR = ROOMS.filter(r => DL.nrooms[r].n);
  const mhl = x => x.n >= 3 && Math.abs(x.mort - K.mort) >= MD ? { c: x.mort > K.mort ? "hl-a" : "hl-b", t: `${x.p}: ${x.mort > K.mort ? "высокая" : "низкая"} доля ипотеки – ${x.mort}% при ${K.mort}% по локации (${sg(x.mort - K.mort, 0, " п.п.")})` } : null;
  const tdc = (txt, o) => o ? `<td class="${o.c}" title="${esc(o.t)}">${txt}</td>` : `<td>${txt}</td>`;
  const blk = (name, f, hl) => `<tr class="sec"><td>${name}</td>${NV.map(p => tdc(f(p), hl && hl(p, null, false))).join("")}<td class="it">${f(K)}</td></tr>` +
    RR.map(r => `<tr class="sub"><td>${r}</td>${NV.map(p => p.rooms[r].n ? tdc(f(p.rooms[r]), hl && hl(p, r, false)) : "<td></td>").join("")}<td class="it">${f(DL.nrooms[r])}</td></tr>`).join("");
  const prof = `<div class="tw"><table class="prof${NV.length >= 12 ? " dense" : ""}"><thead><tr><th></th>${NV.map(p => `<th class="${p.our ? "our" : ""}">${esc(p.p)}</th>`).join("")}<th class="it">Итого</th></tr></thead><tbody>` +
    `<tr class="fin"><td>Отделка</td>${NV.map(p => `<td>${esc(p.fin || "")}</td>`).join("")}<td class="it"></td></tr>` +
    blk("Сделок, шт.", s => s.n, topRoom) + blk("Ср. площадь, м²", s => nf(s.area)) + blk("Цена м², тыс. ₽", s => nf(s.price)) +
    blk("Бюджет, млн ₽", s => nf(s.budget), budHl) + blk("Ипотека, %", s => s.mort == null ? "" : s.mort + "%", (x, r) => r ? null : mhl(x)) + `</tbody></table></div>`;
  h += card("Сделки за ноябрь 2026: профиль спроса", prof,
    `Сделки – по каждой комнатности и в целом: <span class="sw" style="background:var(--hlA)"></span>больше всего (при равенстве выделены все), <span class="sw" style="background:var(--hlA2)"></span>заметно выше среднего – в 1,5 раза и больше средней по проектам с продажами этой комнатности (от 3 сделок). ` +
    `Бюджет: <span class="sw" style="background:var(--hlUp)"></span>самый дешёвый, <span class="sw" style="background:var(--hlDn)"></span>самый дорогой проект. ` +
    `Ипотека: <span class="sw" style="background:var(--hlA)"></span>высокая, <span class="sw" style="background:var(--hlB)"></span>низкая доля – отличается от локации (${K.mort}%) на ${MD} п.п. и больше, при 3 и более сделках.`);
  h += dealsPrivedHtml(k);
  h += condSection(k);
  h += avSection(k);
  return h;
}
function pageSum() {
  let h = `<h2>Основные выводы</h2><div class="asof">Локации Алиса, Дом «Милый дом», ДНК: Дом на Куйбышева, Пульман · ноябрь 2026</div>`;
  const rows = Object.entries(D.locs).map(([k, L]) => {
    const t = L.expo.rooms[L.expo.rooms.length - 1], K = L.deals.kpi, X = L.expo.kpi, T = locDisc(k, curIsh(), k === "pulman" ? L.our : null);
    return { cells: [`<a href="#${k}">${esc(L.name)}</a>`, n0(t.n), { v: sg(t.dn), c: cls(t.dn) }, nf(t.price), { v: sg(t.dprice), c: cls(t.dprice) }, T && T.d > 1e-6 ? { v: nf(T.price), t: `Доп. скидки в среднем ${nf(100 * T.d)}% (лист «Исх»)` } : nf(t.price), K.n, { v: sg(K.dn), c: cls(K.dn) }, nf(K.price), { v: sg(K.dprice), c: cls(K.dprice) }, K.mort + "%", `${X.our_n} / ${nf(X.our_price)}`, k === "pulman" ? "—" : `${K.our_n} / ${K.our_price != null ? nf(K.our_price) : "—"}`] };
  });
  h += card("Ключевые показатели по локациям", table(["Локация", "Экспозиция, шт.", "МкМ", "Цена экспозиции, тыс. ₽/м²", "МкМ", "Цена с доп. скидками, тыс. ₽/м²", "Сделки ноя, шт.", "МкМ", "Цена сделок, тыс. ₽/м²", "МкМ", "Ипотека", "Наш проект: лоты / цена м²", "Наш проект: сделки / цена м²"], rows),
    "Цена с доп. скидками – средневзвешенная цена экспозиции за вычетом доп. скидок из листа «Исх» (по проектам и очередям). Пульман: экспозиция, цены и МкМ – по конкурентам локации, без Пульмана (истории по нему нет); Пульман – лоты со статусом «Свободно» (лист «Пульман_Экспоз»).");
  Object.entries(D.locs).forEach(([k, L]) => {
    const e = expoText(k), d = dealsText(k), m = marketText(k), c = compText(k);
    h += card(`<a href="#${k}" style="color:inherit">${L.name}</a>`, `<ul class="concl">${[e.vol, e.price, e.prived, c.near, d.cnt, d.lead, d.price, d.mort, d.prived, m.condDisc, m.condOur, m.av].filter(Boolean).map(x => `<li>${x}</li>`).join("")}</ul>`);
  });
  h += card("Общие тренды (по данным выгрузок)", `<ul class="concl">${trends().map(x => `<li>${x}</li>`).join("")}</ul>`);
  return h;
}
function trends() {
  const L = D.locs, o = [];
  const ex = Object.values(L).map(l => l.expo.rooms[l.expo.rooms.length - 1]);
  const de = Object.values(L).map(l => l.deals.kpi);
  {  // город по отчёту Объектив.РФ – для сравнения с локациями
    const E = EKB, I = E.ddu.length - 1, dl = E.ddu.map((v, i) => v + E.dkp[i]), off = E.offBuild.map((v, i) => v + E.offDone[i]);
    const dD = pc(dl[I], dl[I - 1]), lc = Object.values(L).map((l, i) => [l.name, de[i].dn]);
    const fast = lc.filter(x => x[1] != null && x[1] > dD), slow = lc.filter(x => x[1] != null && x[1] <= dD);
    o.push(`Рынок Екатеринбурга (Объектив.РФ): ${n0(dl[I])} ${plural(dl[I], "сделка", "сделки", "сделок")} ДДУ и ДКП (${sg(dD)} к октябрю, ${sg(E.dealsYy[I], 0)} к ноябрю 2025 г.), предложение ${n0(off[I])} лотов (${sg(pc(off[I], off[I - 1]))}), цена м² предложения ${nf(E.price[I])} тыс. ₽ (${sg(pc(E.price[I], E.price[I - 1]))} за месяц, ${sg(pc(E.price[I], E.pricePrev[I]))} за год), остатков – на ${E.term[I]} мес. продаж.` +
      (fast.length ? ` Сделки выросли сильнее города: ${fast.map(x => `${x[0]} ${sg(x[1])}`).join(", ")}` : "") + (slow.length ? `${fast.length ? "; слабее" : " Сделки в локациях росли слабее города"}: ${slow.map(x => `${x[0]} ${sg(x[1])}`).join(", ")}` : "") + ".");
  }
  o.push(`Экспозиция в локациях: ${Object.values(L).map((l, i) => `${l.name} ${sg(ex[i].dn)} (${n0(ex[i].n)})`).join(", ")}.`);
  o.push(`Цены экспозиции по прайсам: ${Object.values(L).map((l, i) => `${l.name} ${sg(ex[i].dprice)} (${nf(ex[i].price)} тыс. ₽/м²)`).join(", ")}.`);
  o.push(`Цены экспозиции с учётом доп. скидок (лист «Исх»): ${Object.entries(L).map(([k, l]) => { const T = locDisc(k, curIsh(), k === "pulman" ? l.our : null); return `${l.name} ${nf(T.price)} тыс. ₽/м² (скидки в среднем ${nf(100 * T.d)}%)`; }).join(", ")}.`);
  o.push(`Сделки ноября: ${Object.values(L).map((l, i) => `${l.name} ${de[i].n} шт. (${sg(de[i].dn)} к октябрю)`).join(", ")}.`);
  o.push(`Цены сделок: ${Object.values(L).map((l, i) => `${l.name} ${nf(de[i].price)} тыс. ₽/м² (${sg(de[i].dprice)})`).join(", ")}.`);
  o.push(`Доля ипотеки в сделках ноября: ${Object.values(L).map((l, i) => `${l.name} ${de[i].mort}% (в октябре ${de[i].mort_prev}%)`).join(", ")}.`);
  // скидки конкурентов: проекты без повторов
  if (window.COND) {
    const U = new Map(), Dn = new Map(), N = new Map();
    Object.keys(L).forEach(k => { const m = marketText(k).condD; if (!m) return; m.up.forEach(([p, t]) => U.set(p, t)); m.dn.forEach(([p, t]) => Dn.set(p, t)); m.nw.forEach(([p, t]) => { if (!isOur(k, p) && p !== L[k].our) N.set(p, N.has(p) && N.get(p) ? N.get(p) : t); }); });
    const f = M => [...M].sort((a, b) => a[0].localeCompare(b[0], "ru")).map(([p, t]) => esc(p) + (t ? ` (${t})` : "")).join(", ");
    const parts = [U.size ? `увеличили скидки – ${f(U)}` : "", Dn.size ? `уменьшили – ${f(Dn)}` : "", N.size ? `ввели новые скидки – ${f(N)}` : ""].filter(Boolean);
    if (parts.length) o.push(`Условия продаж конкурентов за ${window.COND.month_name.toLowerCase()} по сравнению с ${window.COND.f.prev_ins}: ${parts.join("; ")}.`);
  }
  // АВ: проекты без повторов (Сибирский сад, Вэйвер и др. есть в нескольких локациях)
  if (window.AV) {
    const seen = {}; Object.values(window.AV.locs).flat().filter(r => r.st === "changed" && !r.our).forEach(r => seen[r.p] = r);
    const v = Object.values(seen), up = v.filter(r => r.dir === "up"), dn = v.filter(r => r.dir === "down"), st = v.filter(r => !r.dir);
    const dd = dn.map(r => avRates(r.prev)[0] - avRates(r.v)[0]).filter(x => x > 0), rng = dd.length ? ` (макс. ставка – на ${nf(Math.min(...dd), 1)}–${nf(Math.max(...dd), 1)} п.п.)` : "";
    const nmA = p => { const k = Object.keys(window.AV.locs).find(k => window.AV.locs[k].some(r => r.p === p)); return esc(k ? avName(k, p) : p); };
    let s = v.length ? `Агентское вознаграждение (Нмаркет.ПРО на ${window.AV.date}) по сравнению с ${window.AV.prev_src} изменилось у ${v.length} ${plural(v.length, "конкурента", "конкурентов", "конкурентов")}: снизили – ${dn.length}${rng}, повысили – ${up.length}${up.length ? ` (${up.map(r => nmA(r.p)).join(", ")})` : ""}${st.length ? `, изменили структуру выплаты – ${st.length}` : ""}.` : "";
    const rs = {}; Object.values(window.AV.locs).flat().filter(r => r.rprev).forEach(r => rs[r.p] = r);
    const rv = Object.values(rs);
    if (window.AV.recent_date) s += rv.length ? ` С прошлого обновления (${window.AV.recent_date}): ` + [["up", "повысили"], ["down", "снизили"], [null, "изменили структуру выплаты"]].map(([d, w]) => { const x = rv.filter(r => (r.rdir || null) === d); return x.length ? `${w} – ${x.map(r => `${nmA(r.p)} (${avF(avRates(r.rprev)[0])} → ${avF(avRates(r.v)[0])})`).join(", ")}` : ""; }).filter(Boolean).join("; ") + "." : ` С прошлого обновления (${window.AV.recent_date}) ставки не менялись.`;
    if (s) o.push(s.trim());
  }
  return o;
}
// итоги рынка жилья Екатеринбурга за ноябрь 2026 – по открытым источникам (собрано 16.12.2026)
const EKB_SRC = [
  ["Росреестр (расчёт metrtv.ru): заявления на регистрацию ДДУ и прав на вторичное жильё, Свердловская обл., ноябрь 2026", "https://www.metrtv.ru/price_dynamics"],
  ["Dataflat: продажи новостроек в России, ноябрь 2026 (АНЦБ, 14.12.2026)", "https://ancb.ru/news/read/22857"],
  ["Домклик: выдачи ипотеки в ноябре 2026 (РИА Недвижимость, 15.12.2026)", "https://realty.ria.ru/20261215/domklik-2138515123.html"],
  ["Домклик: семейная ипотека и доля рыночной ипотеки в новостройках (РИА Недвижимость, 09.12.2026)", "https://realty.ria.ru/20261209/spros-2136909162.html"],
  ["ОКБ: льготная ипотека в Свердловской обл., октябрь 2026 (УрБК, 23.11.2026)", "https://urbc.ru/1068148635-v-sverdlovskoj-oblasti-vydachi-lgotnoj-ipoteki-sokratilis-za-god-v-pjat-raz.html"],
  ["Уральский форум недвижимости, bnMAP.pro: готовое жильё и темпы продаж (УрБК, 20.11.2026)", "https://urbc.ru/1068148601-v-ekaterinburge-zafiksirovan-dvukratnyj-rost-obema-gotovogo-zhilja.html"],
  ["bnMAP.pro: доля готовых новостроек в сделках (Урал-Меридиан, 23.11.2026)", "https://ural-meridian.ru/news/792243/"],
  ["РГУД, Объектив.РФ: предложение и прогноз продаж (Рамблер / «Российская газета», 02.12.2026)", "https://finance.rambler.ru/realty/57524054-gotovye-novostroyki-v-ekaterinburge-prodayutsya-deshevle-chem-na-stadii-kotlovana/"],
  ["УПН: цена кв. м на вторичном рынке Екатеринбурга (ЕАН, 18.11.2026)", "https://eanews.ru/ekaterinburg/20261118095156/rieltory-zafiksirovali-rost-tsen-na-vtorichnye-kvartiry-v-ekaterinburge"],
  ["Ключевая ставка: ожидания к заседанию 18.12.2026 (Т—Ж)", "https://t-j.ru/news/kakaya-stavka-december-2026/"]
];
function ekbSummary() {
  const src = i => `<sup><a href="${EKB_SRC[i - 1][1]}" target="_blank" rel="noopener" title="${esc(EKB_SRC[i - 1][0])}">[${i}]</a></sup>`;
  const E = EKB, L = E.ddu.length - 1, dl = E.ddu.map((v, i) => v + E.dkp[i]), off = E.offBuild.map((v, i) => v + E.offDone[i]), ch = a => sg(pc(a[L], a[L - 1]));
  const kp = `<div class="kpis k5">${kpi("Сделки, ноябрь 2026", "первичный рынок, ДДУ и ДКП", n0(dl[L]), `к окт. ${ch(dl)} · г/г ${sg(E.dealsYy[L], 0)}`)}${kpi("Цена м² предложения", "первичный рынок, ноябрь 2026", nf(E.price[L]) + " тыс. ₽", `к окт. ${ch(E.price)} · г/г ${sg(pc(E.price[L], E.pricePrev[L]))}`)}${kpi("Цена м² в сделках ДДУ", "первичный рынок, ноябрь 2026", nf(E.dduM2[L]) + " тыс. ₽", `к окт. ${ch(E.dduM2)} · ДКП – ${nf(E.dkpM2[L])}`)}${kpi("Предложение, лотов", "первичный рынок, 30.11.2026", n0(off[L]), `к окт. ${ch(off)} · остатки – на ${E.term[L]} мес.`)}${kpi("Вторичка, цена м²", "Екатеринбург, середина ноября (УПН)", "151 тыс. ₽", "с января +12% (134,5 тыс. ₽)")}</div>`;
  const li = [
    `<b>По данным Объектив.РФ (первичный рынок Екатеринбурга)</b> в ноябре – 2 161 сделка ДДУ и ДКП: на 17,7% больше, чем в октябре, и на 41% меньше, чем в ноябре 2025 г.; доля ДКП (сданные дома) – 23%, ипотеки – 57%. Предложение сократилось до 38 658 лотов (–1,4% за месяц), средняя цена м² предложения – 178,5 тыс. ₽ (+0,2% за месяц, +5% за год). Остатков – 114,4 тыс. лотов, 30% из них – в сданных домах («новая вторичка»); прогнозный срок их реализации – 46 мес. Подробно – ниже.`,
    `<b>Первичный рынок: отскок от октябрьского дна, но на треть ниже прошлого года.</b> В ноябре в Свердловской области подано 2 617 заявлений на регистрацию ДДУ – на 14,9% больше, чем в октябре (2 277), и на 32,9% меньше, чем в ноябре 2025 г.${src(1)} По России спад глубже: по оценке Dataflat, в ноябре заключены ДДУ на 34,6 тыс. квартир (–45,4% г/г), выручка застройщиков – 332,4 млрд руб. (–41,7%), средняя цена кв. м в ДДУ – 209,2 тыс. руб. (+5,4% г/г)${src(2)}.`,
    `<b>Спрос перетекает на вторичку.</b> Заявлений на регистрацию прав на вторичное жильё – 11 605: –4,3% к октябрю, но +17,9% к ноябрю 2025 г.${src(1)} Цена растёт быстрее, чем в новостройках: по данным УПН, к середине ноября кв. м на вторичке Екатеринбурга стоил в среднем 151 тыс. руб. (в январе – 134,5 тыс., +12%)${src(9)}. Разрыв с первичкой сокращается.`,
    `<b>Ипотека: рыночные программы обогнали льготные.</b> По данным Домклика, в ноябре выдано 99 млрд руб. рыночной ипотеки (–12,9% к октябрю) и 93,1 млрд руб. льготной (–4,2%), в т. ч. семейной – 63,4 млрд руб. (–7,3%)${src(3)}. После перехода семейной ипотеки на дифференцированные ставки с 1 октября её выдачи упали примерно в 4,5 раза к сентябрю; доля рыночной ипотеки в новостройках достигла 31,8% – максимум с осени 2022 г.${src(4)} В Свердловской области в октябре выдано всего 460 льготных кредитов на 2,66 млрд руб. (–81,5% к сентябрю по количеству)${src(5)}.`,
    `<b>Готовое жильё – главный конкурент строящихся проектов.</b> Объём готовых и сдаваемых до конца года квартир на первичном рынке Екатеринбурга – 527 тыс. кв. м против 263 тыс. годом ранее (×2). В январе–сентябре продажи готовых новостроек по ДКП выросли на 79%, по ДДУ – на 5%, на вторичке – на 22%${src(6)}. В октябре около 30% сделок первичного рынка пришлось на готовые дома – максимум за всё время наблюдений${src(7)}.`,
    `<b>Предложение за год выросло.</b> В экспозиции почти 70 тыс. лотов (около 5 тыс. – в сданных домах), за 10 месяцев предложение выросло на 7%; в 2026 г. выведено 1,4 млн кв. м, а продано на стадии строительства 0,8 млн кв. м${src(8)}. Темп реализации строящегося жилья – 2–2,8% остатков в месяц против 6% до отмены массовой льготной ипотеки; сроки строительства в новых декларациях – 3,4–3,9 года${src(6)}${src(8)}.`,
    `<b>Ключевая ставка – 14%.</b> На заседании 18 декабря большинство аналитиков ожидают паузы${src(10)}; рыночная ипотека остаётся дорогой, поэтому спрос держится на скидках, рассрочках и субсидировании ставок застройщиками.`,
    `<b>Прогноз.</b> По оценке РГУД, продажи новостроек Екатеринбурга по итогам 2026 г. снизятся на 10–15% к 2025 г.${src(8)}; Dataflat ждёт по России –12% по числу ДДУ${src(2)}. В декабре ожидается сезонный рост сделок, но без ажиотажа. Для наших проектов это означает усиление конкуренции с готовыми домами и вторичкой: важны цена с учётом скидок, рассрочка и программы с рыночной ипотекой.`
  ];
  return card("Итоги рынка жилой недвижимости Екатеринбурга: ноябрь 2026", kp + `<ul class="concl">${li.map(x => `<li>${x}</li>`).join("")}</ul>`,
    `Показатели первичного рынка вверху и первый пункт – по отчёту Объектив.РФ за ноябрь 2026 (сделки – на 09.12.2026), остальное – по открытым источникам на 16.12.2026. Данные Росреестра – по Свердловской области (заявления на регистрацию, не зарегистрированные договоры); официальная статистика за ноябрь по Екатеринбургу (Росреестр, bnMAP, Dataflat) на эту дату ещё не опубликована. Ссылки на источники – цифры в квадратных скобках.`);
}
// ---------- рынок Екатеринбурга: мониторинговый отчёт Объектив.РФ «Ежемесячный отчёт – 2026-11 – Екатеринбург» (PDF), цифры перенесены из отчёта ----------
const EM = ["ноя 25", "дек 25", "янв 26", "фев 26", "мар 26", "апр 26", "май 26", "июн 26", "июл 26", "авг 26", "сен 26", "окт 26", "ноя 26"];
const EMY = EM.map(l => l.replace(/\d\d$/, y => String(+y - 1)));
const EKB = {
  restRows: [["В продаже", 30094, 4912, 1535, 264], ["Вымывание", 11531, 14369, 600, 796], ["Резерв", 29199, 4626, 1402, 245], ["Нет данных", 9170, 10488, 460, 572]],
  restBuild: [78527, 78601, 79611, 80265, 78121, 79129, 81072, 80799, 80785, 81739, 78421, 79257, 79994],
  restDone: [25654, 26730, 27645, 28287, 31390, 32751, 32291, 31937, 33477, 33364, 34625, 34503, 34395],
  term: [37, 31, 31, 33, 35, 39, 44, 53, 57, 53, 46, 47, 46],
  ddu: [3296, 4617, 2315, 1293, 1456, 1522, 1208, 2017, 1672, 1907, 2726, 1355, 1655],
  dkp: [386, 735, 468, 350, 429, 550, 459, 650, 499, 576, 904, 481, 506],
  dealsPrev: [2144, 2775, 1136, 1744, 1830, 1917, 1754, 1864, 2333, 2642, 2732, 3495, 3682],
  dealsYy: [72, 93, 145, -6, 3, 8, -5, 43, -7, -6, 33, -47, -41],
  ipot: [68.7, 70.3, 83.5, 65.6, 62.7, 64.2, 64.8, 72.0, 62.5, 62.5, 72.7, 54.7, 57.3],
  offBuild: [34017, 33899, 32069, 32291, 31775, 31335, 32883, 33848, 34528, 34369, 33595, 33472, 32914],
  offDone: [3602, 4079, 4320, 4419, 5594, 6324, 6067, 5949, 6458, 6333, 6019, 5744, 5744],
  offRooms: [  // студии, 1, 2, 3 (4+ – остаток до итога)
    [6202, 6117, 5643, 5526, 5705, 5869, 6430, 6618, 7123, 7101, 6680, 6587, 6519],
    [14428, 14286, 13438, 13585, 13973, 14161, 14721, 14936, 15392, 15315, 15100, 14922, 14604],
    [12643, 13084, 12890, 13099, 13072, 12965, 13088, 13412, 13546, 13364, 12944, 12843, 12764],
    [4129, 4244, 4164, 4251, 4371, 4405, 4455, 4586, 4659, 4648, 4620, 4597, 4512]],
  offMm: [-2, 1, -4, 1, 2, 1, 3, 2, 3, -1, -3, -1, -1],
  price: [169.5, 174.4, 177.2, 178.5, 177.5, 178.5, 178.3, 176.9, 176.6, 177.6, 177.6, 178.1, 178.5],
  pricePrev: [158.5, 159.8, 160.7, 165.2, 165.9, 167.1, 166.8, 165.3, 166.7, 167.7, 168.6, 169.1, 169.5],
  priceYy: [7, 9, 10, 8, 7, 7, 7, 7, 6, 6, 5, 5, 5],
  cost: [8.6, 8.9, 9.1, 9.2, 9.2, 9.2, 9.1, 9.1, 9.0, 9.1, 9.1, 9.1, 9.2],
  costPrev: [7.8, 7.9, 8.0, 8.3, 8.3, 8.4, 8.3, 8.3, 8.3, 8.4, 8.4, 8.5, 8.6],
  costYy: [10, 13, 15, 12, 11, 10, 10, 10, 8, 8, 8, 7, 6],
  roomPrice: [["ноя 26", 191.5, 184.4, 173.6, 171.9, 200.6, 178.5], ["окт 26", 191.0, 183.8, 173.3, 171.0, 204.2, 178.1], ["ноя 25", 185.9, 174.9, 165.0, 162.8, 167.7, 169.5]],
  roomArea: [27.4, 40.7, 62.2, 85.2, 114.5, 51.3],
  cls: [["Стандарт", 166.2, 164.4, 149.2, 11.9], ["Комфорт", 171.7, 171.5, 165.2, 81.0], ["Бизнес", 231.8, 230.3, 228.7, 6.7], ["Премиум", 424.9, 433.8, 425.0, 0.4]],
  dduM2: [160.1, 164.4, 168.3, 170.3, 169.3, 172.4, 169.5, 164.6, 168.1, 171.3, 165.8, 178.2, 177.5],
  dduCost: [7.0, 7.2, 7.2, 8.3, 8.0, 8.5, 8.1, 7.9, 7.9, 8.3, 7.7, 8.6, 8.4],
  dkpM2: [161.2, 166.1, 157.8, 159.4, 155.1, 155.7, 164.1, 156.2, 165.1, 165.6, 165.2, 169.6, 171.2],
  dkpCost: [8.1, 8.2, 7.0, 7.6, 8.4, 8.1, 8.7, 7.7, 8.2, 8.1, 7.9, 8.5, 8.3],
  dealRooms: [408, 965, 607, 165, 16],  // ноябрь 2026: студии, 1, 2, 3, 4+ (по долям отчёта)
  starts: [["Ноябрь 2026", [
    ["Большой каретный", "Новый корпус", "1, 2, 3", 40705, "Уктус", "Высоцкий Девелопмент"],
    ["ДНК: Дом на Куйбышева", "Новый корпус", "2 очередь", 20030, "Шарташский рынок", "BAZA | Development", 1],
    ["Камертон", "Новый проект", "1", 3537, "Уралмаш", "Эхо Девелопмент"],
    ["Кварталы Роста", "Новый проект", "2.1", 33582, "Солнечный", "ГК КОРТРОС"],
    ["Поинт", "Новый проект", "1.1, 1.2, 1.3", 19980, "ЖБИ", "Люди"]]],
  ["Октябрь 2026", [
    ["Астон.Отрадный", "Новый корпус", "1 (2 очередь)", 29559, "ВИЗ", "Группа Астон"],
    ["Квартал Сюжеты", "Новый корпус", "2.4–2.8", 39401, "ВИЗ", "FORTIS Development"],
    ["Крылья", "Новый корпус", "5", 3832, "Кольцово", "Трест Уралавтострой"],
    ["Современник", "Новый корпус", "7.2–7.5", 12085, "Втузгородок", "ГК Стройтэк"],
    ["Утес", "Новый корпус", "7", 17345, "Уктус", "ПИК"],
    ["Философия Идеалистов на Жуковского", "Новый проект", "1", 9277, "Уктус", "Философия Идеалистов"]]]]
};
// столбцы с накоплением: ser – снизу вверх [{name, color, ink, values}], над столбцом – сумма
function stackV(labels, ser, o = {}) {
  const W = o.w || 1000, H = o.h || 270, pt = 24, pb = 26, n = labels.length, bw = W / n, d = o.d || 0, fs = 12;
  const tot = labels.map((_, i) => ser.reduce((a, se) => a + (se.values[i] || 0), 0)), max = Math.max(...tot) * 1.06 || 1;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || "")}"><line class="gl" x1="0" x2="${W}" y1="${H - pb}" y2="${H - pb}"/>`;
  labels.forEach((l, i) => {
    const x = i * bw + bw * 0.12, w = bw * 0.76; let y = H - pb;
    ser.forEach((se, j) => {
      const v = se.values[i] || 0, h = v / max * (H - pt - pb), g = j ? 1 : 0;
      y -= h;
      s += `<rect x="${x}" y="${y + g}" width="${w}" height="${Math.max(h - g, 0)}"${j === ser.length - 1 ? ' rx="3"' : ""} fill="${se.color}"/>`;
      if (h >= 17 && tw(nf(v, d), fs) <= w - 4) s += `<text x="${x + w / 2}" y="${y + h / 2 + 4}" text-anchor="middle" pointer-events="none" style="fill:${se.ink || "#fff"}">${nf(v, d)}</text>`;
    });
    s += `<text class="v" x="${x + w / 2}" y="${y - 6}" text-anchor="middle">${nf(tot[i], d)}</text><text x="${x + w / 2}" y="${H - pb + 17}" text-anchor="middle">${esc(l)}</text>`;
    const t = `${mlab(l)}: ${nf(tot[i], d)} ${o.unit || "шт."}\n` + ser.slice().reverse().map(se => `${se.name}: ${nf(se.values[i], d)} (${n0(100 * (se.values[i] || 0) / (tot[i] || 1))}%)`).join("\n");
    s += `<rect data-tip="${esc(t)}" x="${i * bw}" y="0" width="${bw}" height="${H - pb}" fill="transparent"/>`;
  });
  return s + "</svg>";
}
// горизонтальные столбцы с накоплением (распределение остатков)
function stackH(labels, ser, o = {}) {
  const W = o.w || 600, L = 112, R = 64, rh = 46, H = labels.length * rh + 6, d = o.d || 0;
  const tot = labels.map((_, i) => ser.reduce((a, se) => a + se.values[i], 0)), max = Math.max(...tot) || 1;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || "")}">`;
  labels.forEach((l, i) => {
    const cy = i * rh + 4 + rh / 2; let x = L;
    s += `<text x="${L - 10}" y="${cy + 4}" text-anchor="end" style="fill:var(--ink)">${esc(l)}</text>`;
    ser.forEach((se, j) => {
      const v = se.values[i], w = v / max * (W - L - R), g = j ? 1 : 0;
      s += `<rect x="${x + g}" y="${cy - 15}" width="${Math.max(w - g, 0)}" height="30" fill="${se.color}"/>`;
      if (w >= tw(nf(v, d)) + 10) s += `<text x="${x + w / 2}" y="${cy + 4}" text-anchor="middle" pointer-events="none" style="fill:${se.ink || "#fff"}">${nf(v, d)}</text>`;
      x += w;
    });
    s += `<text class="v" x="${x + 8}" y="${cy + 4}">${nf(tot[i], d)}</text>`;
    s += `<rect data-tip="${esc(`${l}: ${nf(tot[i], d)} ${o.unit || "шт."}\n` + ser.map(se => `${se.name}: ${nf(se.values[i], d)} (${n0(100 * se.values[i] / tot[i])}%)`).join("\n"))}" x="0" y="${cy - rh / 2}" width="${W}" height="${rh}" fill="transparent"/>`;
  });
  return s + "</svg>";
}
// изменение, %: рост – зелёный, снижение – красный
function pctBars(labels, vals, o = {}) {
  const W = o.w || 1000, H = o.h || 110, n = labels.length, bw = W / n, pt = 16, pb = 26;
  const hi = Math.max(0, ...vals), lo = Math.min(0, ...vals), sc = (H - pt - pb - 14) / ((hi - lo) || 1), z = pt + 7 + hi * sc;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || "")}"><line class="gl" x1="0" x2="${W}" y1="${z}" y2="${z}"/>`;
  vals.forEach((v, i) => {
    const x = i * bw + bw * 0.14, w = bw * 0.72, h = Math.max(Math.abs(v) * sc, 1.5), y = v >= 0 ? z - h : z;
    s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${v > 0 ? "var(--up)" : v < 0 ? "var(--down)" : "var(--ink3)"}" fill-opacity=".72"/>`;
    s += `<text class="v" x="${x + w / 2}" y="${v >= 0 ? y - 5 : y + h + 13}" text-anchor="middle">${sg(v, o.d ?? 0)}</text><text x="${x + w / 2}" y="${H - 6}" text-anchor="middle">${esc(labels[i])}</text>`;
    s += `<rect data-tip="${esc(`${mlab(labels[i])}: ${sg(v, o.d ?? 0)}${o.tip ? " " + o.tip : ""}`)}" x="${i * bw}" y="0" width="${bw}" height="${H}" fill="transparent"/>`;
  });
  return s + "</svg>";
}
// два ряда рядом: A – светлый (база сравнения), B – основной
function gbar2(labels, A, B, o = {}) {
  const W = o.w || 1000, H = o.h || 270, pt = 22, pb = 26, n = labels.length, bw = W / n, d = o.d ?? 0, fs = n > 11 ? 10.5 : 12;
  const max = Math.max(...A, ...B) * 1.08 || 1, w = bw * 0.4;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || "")}"><line class="gl" x1="0" x2="${W}" y1="${H - pb}" y2="${H - pb}"/>`;
  labels.forEach((l, i) => {
    const x0 = i * bw + bw * 0.09;
    [[A[i], o.ca || "var(--blue2)"], [B[i], o.cb || "var(--blue)"]].forEach(([v, c], j) => {
      const h = v / max * (H - pt - pb), x = x0 + j * (w + 2), y = H - pb - h;
      s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${c}"/><text class="v" x="${x + w / 2}" y="${y - 5}" text-anchor="middle" style="font-size:${fs}px">${nf(v, d)}${o.suf || ""}</text>`;
    });
    s += `<text x="${i * bw + bw / 2}" y="${H - pb + 17}" text-anchor="middle">${esc(l)}</text>`;
    s += `<rect data-tip="${esc(o.tip ? o.tip(i) : l)}" x="${i * bw}" y="0" width="${bw}" height="${H - pb}" fill="transparent"/>`;
  });
  return s + "</svg>";
}
const ecall = t => `<div class="callout">${t}</div>`;
function ecard(title, sub, calls, body, note) {  // карточка с красными пояснениями справа (как в отчёте за октябрь)
  return `<div class="card"><div class="ekhead"><div><h3>${title}</h3>${sub ? `<div class="note">${sub}</div>` : ""}</div>${calls && calls.length ? `<div class="callouts">${calls.map(ecall).join("")}</div>` : ""}</div>${body}${note ? `<div class="note">${note}</div>` : ""}</div>`;
}
const esub = t => `<div class="eksub">${t}</div>`;
function ekbObjective() {
  const E = EKB, L = E.ddu.length - 1, deals = E.ddu.map((v, i) => v + E.dkp[i]), off = E.offBuild.map((v, i) => v + E.offDone[i]);
  const rest = E.restBuild.map((v, i) => v + E.restDone[i]), mm = (a, i = L) => pc(a[i], a[i - 1]);
  const pp = (a, b) => n0(100 * a / b), ink = "var(--ink)";
  const DDU = { name: "ДДУ", color: "var(--blue2)", ink }, DKP = { name: "ДКП", color: "var(--blue)" };
  const BLD = { name: "Строится", color: "var(--blue2)", ink }, DONE = { name: "Сдан", color: "var(--blue)" };
  const rooms4 = off.map((t, i) => t - E.offRooms.reduce((a, r) => a + r[i], 0)), RN = ["Студии", "1-комн", "2-комн", "3-комн", "4-комн+"];
  const roomSer = [...E.offRooms, rooms4].map((v, j) => ({ name: RN[j], color: ROOMC[j], ink: ROOMINK[j], values: v }));
  const pieItems = vals => vals.map((v, j) => ({ label: RN[j], value: v, color: ROOMC[j], ink: ROOMINK[j] }));
  const s = [];
  // ключевые показатели
  s.push(`<div class="kpis">${kpi("Предложение", "лотов в продаже на 30.11.2026", n0(off[L]) + " шт.", `1 981,5 тыс. м² · 178,5 тыс. ₽/м²<br>к окт. ${sg(mm(off))}`)}${kpi("Вымывание", "лотов снято с продажи за ноябрь", "3 471 шт.", "173,4 тыс. м² · 177,9 тыс. ₽/м²")}${kpi("Сделки", "ДДУ и ДКП за ноябрь", n0(deals[L]) + " шт.", `102,7 тыс. м² · 176,0 тыс. ₽/м²<br>к окт. ${sg(mm(deals))} · г/г ${sg(E.dealsYy[L], 0)}`)}${kpi("Прогнозный срок реализации остатков", "остатки / средний темп продаж за 6 мес.", E.term[L] + " мес.", `${n0(rest[L])} шт. / 2 491 шт. в мес.<br>в окт. – ${E.term[L - 1]} мес.`)}</div>`);
  // остатки
  const share = 100 * E.restDone[L] / rest[L], shareP = 100 * E.restDone[L - 1] / rest[L - 1];
  s.push(ecard("Остатки, шт.", "Учитываются только корпуса, по которым на конец месяца был зафиксирован старт продаж", [`Доля «новой вторички» – ${n0(share)}%`],
    legend([[BLD.color, "Строится"], [DONE.color, "Сдан"]]) + stackV(EM, [{ ...BLD, values: E.restBuild }, { ...DONE, values: E.restDone }], { title: "Остатки, шт." }),
    `«Новая вторичка» – остатки в уже сданных домах: ${n0(E.restDone[L])} из ${n0(rest[L])} шт. (${nf(share)}%; в октябре – ${nf(shareP)}%, год назад – ${nf(100 * E.restDone[0] / rest[0])}%).`));
  const R = E.restRows, rl = R.map(r => r[0]);
  s.push(`<div class="grid2">${card("Распределение остатков на 30.11.2026, шт.", legend([[BLD.color, "Строится"], [DONE.color, "Сдан"]]) + stackH(rl, [{ ...BLD, values: R.map(r => r[1]) }, { ...DONE, values: R.map(r => r[2]) }]), `Всего ${n0(rest[L])} шт. «Вымывание» – лоты, снятые с продажи без сделки; «Резерв» – лоты, ещё не выставленные в продажу.`)}${card("Распределение остатков на 30.11.2026, тыс. м²", legend([[BLD.color, "Строится"], [DONE.color, "Сдан"]]) + stackH(rl, [{ ...BLD, values: R.map(r => r[3]) }, { ...DONE, values: R.map(r => r[4]) }], { unit: "тыс. м²" }), "Всего 5 874,4 тыс. м².")}</div>`);
  s.push(ecard("Прогнозный срок реализации остатков, мес.", "Количество остатков, разделённое на среднемесячный темп продаж за последние 6 месяцев", [],
    line(EM, [{ name: "Срок, мес.", color: "var(--blue)", values: E.term }], { all: true, d: 0, h: 200, title: "Прогнозный срок реализации остатков" })));
  // предложение
  const offShare = 100 * E.offDone[L] / off[L];
  s.push(ecard("Предложение, шт.: строящиеся и сданные дома", "", [`За месяц ${sg(mm(off))}`, `Доля сданных домов – ${n0(offShare)}%`],
    legend([[BLD.color, "Строится"], [DONE.color, "Сдан"]]) + stackV(EM, [{ ...BLD, values: E.offBuild }, { ...DONE, values: E.offDone }], { title: "Предложение по стадии строительства" }),
    `В сданных домах – ${n0(E.offDone[L])} лотов в продаже (${nf(offShare)}% предложения; год назад – ${nf(100 * E.offDone[0] / off[0])}%).`));
  s.push(ecard("Предложение по комнатности, шт.", "", [`1-комн – ${pp(E.offRooms[1][L], off[L])}%, 2-комн – ${pp(E.offRooms[2][L], off[L])}%`],
    legend(roomSer.map(r => [r.color, r.name])) + stackV(EM, roomSer, { title: "Предложение по комнатности", h: 300 }) + esub("Количество предложений месяц к месяцу") + pctBars(EM, E.offMm, { tip: "к прошлому месяцу" })));
  s.push(`<div class="grid2">${card("Предложение в ноябре 2026 по комнатности, шт.", pie(pieItems([...E.offRooms.map(r => r[L]), rooms4[L]]), { center: "лотов" }))}${card("Сделки в ноябре 2026 по комнатности, шт.", pie(pieItems(E.dealRooms), { center: "сделок" }), "Доли – по отчёту Объектива; количество по комнатности восстановлено из долей.")}</div>`);
  // цены предложения
  const pM = mm(E.price), pY = pc(E.price[L], E.pricePrev[L]);
  s.push(ecard("Средняя цена м² предложения, тыс. ₽", "", [`За месяц ${sg(pM)}`, `За год ${sg(pY)}`],
    legend([["var(--blue)", "Последние 13 месяцев"], ["var(--blue2)", "Годом ранее"]]) + line(EM, [{ name: "Цена м²", color: "var(--blue)", values: E.price }, { name: "годом ранее", color: "var(--blue2)", values: E.pricePrev }], { all: true, h: 250, title: "Средняя цена м² предложения" }) +
    esub("Средняя цена м² предложения год к году") + pctBars(EM, E.priceYy, { tip: "к тому же месяцу год назад" })));
  s.push(ecard("Средняя стоимость предложения, млн ₽", "", [`За год ${sg(E.costYy[L], 0)}`],
    legend([["var(--blue)", "Последние 13 месяцев"], ["var(--blue2)", "Годом ранее"]]) + line(EM, [{ name: "Стоимость", color: "var(--blue)", values: E.cost }, { name: "годом ранее", color: "var(--blue2)", values: E.costPrev }], { all: true, h: 220, title: "Средняя стоимость предложения" }) +
    esub("Средняя стоимость предложения год к году") + pctBars(EM, E.costYy, { tip: "к тому же месяцу год назад" })));
  const rp = E.roomPrice, chg = (a, b) => ({ v: sg(pc(a, b)), c: cls(pc(a, b)) });
  const rpRows = rp.map(r => ({ cells: [mlab(r[0]), ...r.slice(1).map(v => nf(v))], cls: r[0] === "ноя 26" ? "tot" : "" }))
    .concat([{ cells: ["За месяц", ...rp[0].slice(1).map((v, j) => chg(v, rp[1][j + 1]))] }, { cells: ["За год", ...rp[0].slice(1).map((v, j) => chg(v, rp[2][j + 1]))] }, { cells: ["Ср. площадь, м² (ноя.)", ...E.roomArea.map(v => nf(v))] }]);
  s.push(`<div class="grid2">${card("Средняя цена м² предложения по комнатности, тыс. ₽", table(["", "Студии", "1к", "2к", "3к", "4к+", "Среднее"], rpRows), "Средняя площадь лота в предложении в октябре – 51,2 м².")}${card("Средняя цена м² предложения по классу, тыс. ₽", table(["Класс", "ноя. 26", "окт. 26", "ноя. 25", "За месяц", "За год", "Доля в предложении"], E.cls.map(r => ({ cells: [r[0], { v: nf(r[1]), c: "" }, nf(r[2]), nf(r[3]), chg(r[1], r[2]), chg(r[1], r[3]), nf(r[4]) + "%"] }))))}</div>`);
  // старты продаж
  const stRows = [];
  E.starts.forEach(([m, rows]) => { stRows.push({ cls: "tot", cells: [m, "", "", "", "", ""] }); rows.forEach(r => stRows.push({ cls: r[6] ? "our" : "", cells: [r[0], r[1], r[2], { v: n0(r[3]), c: "num" }, r[4], r[5]] })); });
  s.push(card("Старты продаж новых проектов и корпусов за последние 2 месяца", table(["Проект", "Тип", "Корпуса", "S, м²", "Район", "Девелопер"], stRows), "Все старты – класс «Комфорт». S, м² – общая площадь жилых помещений."));
  // сделки
  const dM = mm(deals), dduSh = 100 * E.ddu[L] / deals[L];
  s.push(ecard("Сделки ДДУ и ДКП, шт.", "", [`За месяц ${sg(dM)}`, `Доля ДДУ – ${n0(dduSh)}%<br>Доля ДКП – ${n0(100 - dduSh)}%`],
    legend([[DDU.color, "ДДУ"], [DKP.color, "ДКП"]]) + stackV(EM, [{ ...DDU, values: E.ddu }, { ...DKP, values: E.dkp }], { title: "Сделки ДДУ и ДКП", h: 290 }),
    `ДКП – сделки в сданных домах. Доля ДКП в ноябре – ${nf(100 - dduSh)}% (в октябре – ${nf(100 * E.dkp[L - 1] / deals[L - 1])}%, год назад – ${nf(100 * E.dkp[0] / deals[0])}%).`));
  s.push(ecard("Динамика сделок год к году, шт.", "", [`К ноябрю 2025: ${sg(E.dealsYy[L], 0)}`],
    legend([["var(--blue2)", "Годом ранее"], ["var(--blue)", "Последние 13 месяцев"]]) + gbar2(EM, E.dealsPrev, deals, { title: "Сделки год к году", tip: i => `${mlab(EM[i])}: ${n0(deals[i])} шт.\n${mlab(EMY[i])}: ${n0(E.dealsPrev[i])} шт. (${sg(E.dealsYy[i], 0)})` }) +
    esub("Количество сделок год к году") + pctBars(EM, E.dealsYy, { tip: "к тому же месяцу год назад" })));
  s.push(ecard("Доля ипотечных сделок, %", "По всем сделкам: ДДУ и ДКП", [],
    vbar({ labels: EM, values: E.ipot, d: 1, h: 220, color: () => "var(--blue)", tip: i => `${mlab(EM[i])}: ${nf(E.ipot[i])}% сделок с ипотекой`, title: "Доля ипотечных сделок" })));
  const dduMm = mm(E.dduM2), dkpMm = mm(E.dkpM2), gap = pc(E.dkpM2[L], E.dduM2[L]);
  s.push(ecard("Средняя цена м² в сделках ДДУ и ДКП, тыс. ₽", "ДДУ – строящиеся дома, ДКП – сданные", [`ДДУ за месяц ${sg(dduMm)}`, `ДКП за месяц ${sg(dkpMm)}`, `Ср. цена в новых готовых домах на ${nf(Math.abs(gap))}% ${gap < 0 ? "ниже" : "выше"},<br>чем в строящихся домах`],
    legend([["var(--blue)", "ДДУ"], ["#f08c00", "ДКП"]]) + line(EM, [{ name: "ДДУ", color: "var(--blue)", values: E.dduM2 }, { name: "ДКП", color: "#f08c00", values: E.dkpM2 }], { all: true, h: 260, title: "Средняя цена м² в сделках ДДУ и ДКП" }) +
    esub("Средняя стоимость сделки, млн ₽") + line(EM, [{ name: "ДДУ", color: "var(--blue)", values: E.dduCost }, { name: "ДКП", color: "#f08c00", values: E.dkpCost }], { all: true, h: 220, title: "Средняя стоимость сделки ДДУ и ДКП" })));
  return s.join("");
}
function pageEkb() {
  return `<h2>Рынок Екатеринбурга</h2><div class="asof">Ноябрь 2026. Итоги – по открытым источникам; графики и таблицы – по мониторинговому отчёту Объектив.РФ за ноябрь 2026 (первичный рынок, жильё; сделки ДДУ и ДКП – на 09.12.2026)</div>` + ekbSummary() +
    `<h2>Первичный рынок Екатеринбурга: данные Объектив.РФ</h2>` + ekbObjective();
}
// вкладка «Методика» убрана 17.12.2026 по просьбе пользователя; текст оставлен как описание расчётов (не показывается)
function pageMeth() {  // eslint-disable-line no-unused-vars
  return `<h2>Методика</h2>` + card("", `<ul class="concl">
<li><b>Источник</b> – объектив.рф → Отчёты: «Сквозные», «Поквартирные», группа «Наши конкуренты» (все проекты), первичный рынок, жильё. Таблица «Ежемес. отчет», листы «Экспозиция ДД.ММ.ГГГГ» и «Сделки 01.12.2025-30.11.2026».</li>
<li><b>Экспозиция</b> – срез «Предложение» → «Лоты» на последний день месяца (31.12.2025 … 30.11.2026). Сентябрь – срез на 29.09.2026: на 30.09 в Объективе пропал проект Чаадаев; в срезе на 29.09 нет проекта Библиотечная 41, его лоты взяты из среза на 30.09. Сравнение с прошлым месяцем – в текущем составе проектов локации.</li>
<li><b>Цена экспозиции</b> – средневзвешенная: сумма стоимостей лотов («Цена предложения») / сумма площадей («Площадь (Сводная)»), по прайсам, без учёта скидок; площадь – среднее «Площадь (Сводная)». <b>Цена с учётом доп. скидок</b> (плашка «Средняя цена м²», режим карты «Цена м² со скидками», выводы) – та же средневзвешенная цена, где стоимость каждого лота уменьшена на доп. скидку его проекта / очереди из листа «Исх» (проекты без скидки – по прайсу).</li>
<li><b>Сделки</b> – «Сделки (ДДУ+ДКП)», период 01.12.2025 – 30.11.2026, месяц – по дате договора. Цена сделок за м² – сумма расчётных бюджетов / сумма площадей. Ипотека – обременение «Ипотека» / «Ипотека в силу закона».</li>
<li><b>Наши проекты</b> (Алиса, Милый дом (BAZA), ДНК) – сделки из таблицы «Сделки для Объектива» (листы «Алиса», «ДМД1», «ДНК» – обе очереди: 1 очередь и ЖК «ДНК2» / 2 очередь) вместо Объектива: продажи со статусом «Продано», месяц – по дате договора ДДУ, цена – «Цена квартиры», ипотека – «Тип оплаты».</li>
<li><b>ДНК и «Свобода Мысли» (СМ)</b> – на вкладке ДНК переключатель «Сделки со СМ / без СМ» (по умолчанию – без СМ, выбор запоминается в браузере). Без СМ: во 2 очереди учитываются только сделки со статусом «Продано», «Продано (Свобода Мысли)» исключаются; в 1 очереди сделок СМ нет. Выбранный вариант действует и на «Основные выводы».</li>
<li><b>Проекты Гринвича</b> – Милый дом (Гринвич), Московский квартал (Гринвич), Южные кварталы (Гринвич), Да на Амундсена (Гринвич) – из той же таблицы, отдельными проектами в локации Милого дома. Основные проекты (Московский квартал (Земельный ресурс), Южные кварталы (Брусника), Да на Амундсена) – по Объективу без изменений. Ипотека по сделкам Гринвича – по совпавшей сделке Объектива (корпус, этаж, площадь), т.к. в таблице тип оплаты не заполнен.</li>
<li><b>Пульман</b> – лист «Пульман_Экспоз» таблицы «Ежемес. отчет»: только квартиры со статусом «Свободно» (столбец BV), цена – «Цена», площадь – «Площадь, м2», комнатность – «Кол-во комнат». Истории цен и сделок по Пульману нет, поэтому изменения месяц к месяцу в локации Пульман считаются по конкурентам.</li>
<li><b>Приведённые цены экспозиции</b> (Алиса, Милый дом, ДНК) – средневзвешенная цена м² проекта/очереди за вычетом доп. скидки, с корр-кой на отделку до white box (лист «Исх»), приведённая к средней площади нашего проекта по тренду «цена м² от площади» (полином 2-й степени по средним по комнатности в экспозиции локации; 3- и 4-комн берутся, только если тренд не разворачивается вверх в пределах точек и R² ≥ 0,9; комнатности менее чем с 20 лотами не учитываются).</li>
<li><b>Приведённые цены сделок</b> (Алиса, Милый дом, ДНК) – средняя площадь и средневзвешенная цена м² сделок ноября по проекту/очереди, приведённые к средней площади сделок нашего проекта по тренду «цена м² от площади» сделок локации по комнатности (от 5 сделок). Модель – линейная, логарифмическая, экспоненциальная, степенная или полином 2-й степени с наибольшим R², не «загибающаяся вверх». Отделка приводится к white box (конкуренты – по «Исх», наши проекты – за вычетом стоимости доп. отделки); доп. скидки не корректируются – в сделках они уже учтены.</li>
<li><b>Агентское вознаграждение</b> – тарифная карта Нмаркет.ПРО (ekb.nmarket.pro, «Тарифная карта», поиск по ЖК), только квартиры; показаны действующие условия (первый блок «Если …»), без коммерции, паркинга и кладовых. Изменения – в сравнении с отчётом за прошлый месяц (для ноября 2026 – таблицы АВ отчёта за октябрь 2026): сравниваются только сами ставки (%), формулировки условий и купоны не учитываются, части выплаты («1,00% + 1,00%») не считаются отдельной ставкой; дубли проектов Гринвича не показываются. Проекта нет в тарифной карте – «Не работают с АН». Стрелка ▲/▼ – АВ повысилось/снизилось (по максимальной ставке, при равенстве – по минимальной); если максимальная и минимальная ставки сдвинулись в разные стороны (изменилась структура выплаты, например единая ставка вместо деления по способу оплаты), стрелка не ставится.</li>
<li><b>Состав локаций</b> – лист «Исх» таблицы «Ежемес. отчет».</li>
<li><b>Рынок Екатеринбурга</b> – итоги за ноябрь собраны по открытым источникам (ссылки – цифры в квадратных скобках); графики и таблицы – по мониторинговому отчёту Объектив.РФ «Ежемесячный отчёт – 2026-11 – Екатеринбург» (первичный рынок, жильё; сделки – зарегистрированные ДДУ, ДКП и уступки между застройщиком и покупателем, данные на 09.12.2026). Красные пояснения рассчитаны по этим данным: «новая вторичка» – доля остатков в сданных домах, «за месяц» – ноябрь к октябрю, доли ДДУ/ДКП – по количеству сделок. Таблица «Конкуренты. Общая информация» – из отчёта за ноябрь 2026 (pptx, tools/compinfo.py).</li></ul>`);
}

// ---------- роутинг ----------
function render(keepScroll) {
  const k = (location.hash || "#sum").slice(1);
  const key = TABS.some(t => t[0] === k) ? k : "sum";
  document.getElementById("nav").innerHTML = TABS.map(([id, t]) => `<a href="#${id}" class="${id === key ? "on" : ""}">${t}</a>`).join("");
  const app = document.getElementById("app");
  app.innerHTML = key === "sum" ? pageSum() : key === "ekb" ? pageEkb() : pageLoc(key);
  initMaps();
  if (D.locs[key] && D.locs[key].prived_raw && !ARCH_M) ishLive().then(x => {  // архивная версия – без живого пересчёта по «Исх»
    const el = document.getElementById("prived-" + key);
    if (x && el) {
      const P = computePrived(key, x), open = !!el.querySelector("details.calc[open]");
      if (P) { el.innerHTML = privedHtml(key, P); if (open) el.querySelector("details.calc").open = true; }
    }
    const pd = document.getElementById("pricedisc-" + key);
    if (x && pd) pd.innerHTML = priceDiscCard(key, D.locs[key].expo.projects.filter(p => p.n > 0).slice().sort((a, b) => b.price - a.price));
    const pk = document.getElementById("pricekpi-" + key);
    if (x && pk) pk.innerHTML = priceKpis(key);
    const pl = document.getElementById("plines-" + key);
    if (x && pl) pl.innerHTML = projLinesCard(key, "expo");
    const cc = document.getElementById("concl-" + key);
    if (x && cc) cc.innerHTML = conclHtml(key);
    if (x) { applyMapMode(key); MAPBAL[key] && MAPBAL[key](); }  // цены со скидками на карте – по свежему «Исх»
  });
  if (!keepScroll) window.scrollTo(0, 0);
}
window.addEventListener("hashchange", () => render());
const tip = document.getElementById("tip");
document.addEventListener("mousemove", e => {
  const t = e.target.closest && e.target.closest("[data-tip]");
  if (t && t.getAttribute("data-tip")) {
    tip.textContent = t.getAttribute("data-tip"); tip.style.opacity = 1;
    tip.style.left = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8) + "px"; tip.style.top = (e.clientY + 14) + "px";
  } else tip.style.opacity = 0;
});
document.getElementById("theme").onclick = () => {
  const r = document.documentElement, dark = r.dataset.theme ? r.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  r.dataset.theme = dark ? "light" : "dark";
  try { localStorage.setItem("theme", r.dataset.theme); } catch (e) { }
};
try { const t = localStorage.getItem("theme"); if (t) document.documentElement.dataset.theme = t; } catch (e) { }
// архив отчётов: переключатель месяцев в шапке (site/archive/list.js – tools/archive.py)
(function () {
  const box = document.getElementById("arch"); if (!box) return;
  const sc = document.createElement("script");
  sc.src = ROOT + "archive/list.js?v=" + Date.now();
  sc.onload = () => {
    const A = window.ARCHIVE; if (!A) return;
    const opts = [[ROOT, A.current_label + " – текущий", !ARCH_M]].concat(A.items.map(it => [ROOT + "archive/" + it.m + "/", it.label, ARCH_M && ARCH_M[1] === it.m]));
    box.innerHTML = `<label>Отчёт: <select id="archsel" title="Архив отчётов: прошлые месяцы сохраняются при выпуске нового">${opts.map(([u, t, on]) => `<option value="${u}"${on ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
    if (opts.length < 2) box.querySelector("select").title = "Архив отчётов: прошлые месяцы появятся здесь после выпуска следующего отчёта";
    box.querySelector("select").onchange = e => { location.href = e.target.value + location.hash; };
    if (ARCH_M) document.getElementById("archbar").innerHTML = `Архивная версия отчёта. <a href="${ROOT}${location.hash}">Открыть текущий отчёт (${esc(A.current_label.toLowerCase())}) →</a>`;
  };
  document.head.appendChild(sc);
})();
render();
window.__prived = { computePrived, parseIsh, projDisc, projDiscHist, curIsh }; // для проверки расчёта
})();
