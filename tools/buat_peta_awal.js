/* Membuat peta SVG beranimasi untuk halaman awal (img/peta-awal.svg).

   Jalankan ulang setiap kali data grid, akomodasi, atau OD Matrix diperbarui:
     node tools/buat_peta_awal.js [folder_repo]

   Isi peta: batas Kalurahan Sinduadi, 4.285 grid heksagon berwarna kelas aksesibilitas ke tujuan contoh
   (CONFIG.heroMap.facultyName, ID dicari di data/fakultas.geojson), titik kost dan penginapan, serta 20 titik
   tujuan kampus. Skor dihitung dengan js/scoring.js dan bobot AHP bawaan, sama persis dengan dashboard dan
   tools/test_scoring.js. Tanpa basemap, tile, atau jaringan jalan. Tanpa dependensi selain Node.

   Heksagon dikelompokkan menurut jarak dari titik tujuan (CONFIG.heroMap.groups kelompok). Setiap kelompok
   adalah satu elemen <g> dengan jeda animasi --d, sehingga animasi berjalan per kelompok, bukan per heksagon.
   Kelas CSS yang dipakai (.hg, .bd, .pt, .ft) dianimasikan oleh css/style.css. */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const B = path.resolve(process.argv[2] || '.');
const CONFIG = require(path.join(B, 'js/config.js')), S = require(path.join(B, 'js/scoring.js'));
const H = CONFIG.heroMap, F = CONFIG.fields;
const read = f => JSON.parse(fs.readFileSync(path.join(B, f), 'utf8'));
const grid = read(CONFIG.files.grid), batas = read(CONFIG.files.batas), akom = read(CONFIG.files.akomodasi), fak = read(CONFIG.files.fakultas);

/* ---------- Tujuan contoh: dicari dari data, tidak ditebak ---------- */
const target = fak.features.find(f => String(f.properties[F.facName]).trim().toLowerCase() === H.facultyName.toLowerCase());
if (!target) { console.error(`Tujuan "${H.facultyName}" tidak ditemukan di ${CONFIG.files.fakultas}.`); process.exit(1); }
const targetId = target.properties[F.facId];

/* ---------- Skor dan kelas, sama dengan dashboard (bobot AHP bawaan) ---------- */
const ids = grid.features.map(f => f.properties[F.grid]);
const props = new Map(grid.features.map(f => [f.properties[F.grid], f.properties]));
const issues = [], tables = {};
for (const c of CONFIG.criteria) if (c.csv) tables[c.key] = S.buildTable(S.parseCSV(fs.readFileSync(path.join(B, c.csv), 'utf8')), CONFIG.csv, c.key, issues);
const weights = Object.fromEntries(CONFIG.criteria.map(c => [c.key, c.weight]));
const results = S.compute(ids, tables, CONFIG.criteria, targetId, weights, props);
const kelasBy = new Map(results.map(r => [r.grid_id, r.score === null ? 0 : r.kelas]));
const color = k => (CONFIG.classes.find(c => c.k === k) || {}).color || '#c4cad1';   // 0 = skor belum lengkap

/* ---------- Proyeksi Web Mercator ke piksel, dibulatkan ---------- */
const merc = ([lon, lat]) => [lon * Math.PI / 180, Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))];
let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
const eat = c => { const [x, y] = merc(c); minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); };
grid.features.forEach(f => f.geometry.coordinates[0].forEach(eat));
fak.features.forEach(f => eat(f.geometry.coordinates));   // semua titik tujuan kampus selalu masuk bingkai
const PAD = 16, W = H.width, scale = (W - 2 * PAD) / (maxx - minx), HT = Math.round((maxy - miny) * scale + 2 * PAD);
const px = c => { const [x, y] = merc(c); return [PAD + (x - minx) * scale, PAD + (maxy - y) * scale]; };
const r1 = v => Math.round(v * 10) / 10;
const fmt = v => { const s = String(v); return s.replace(/^0\./, '.').replace(/^-0\./, '-.'); };
const pair = (a, b) => fmt(a) + (b < 0 ? '' : ' ') + fmt(b);

/* ---------- Heksagon: satu subpath relatif per grid, digabung per kelompok dan kelas ---------- */
const [tx, ty] = px(target.geometry.coordinates);
const hexes = grid.features.map(f => {
  const pts = f.geometry.coordinates[0].slice(0, -1).map(px).map(([x, y]) => [r1(x), r1(y)]);
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  let d = 'M' + pair(pts[0][0], pts[0][1]) + 'l';
  for (let i = 1; i < pts.length; i++) { const dx = r1(pts[i][0] - pts[i - 1][0]), dy = r1(pts[i][1] - pts[i - 1][1]); d += (i > 1 && dx >= 0 ? ' ' : '') + pair(dx, dy); }
  return { d: d + 'z', k: kelasBy.get(f.properties[F.grid]), dist: Math.hypot(cx - tx, cy - ty) };
});
const maxDist = Math.max(...hexes.map(h => h.dist)), NG = H.groups;
const groups = Array.from({ length: NG }, () => new Map());
hexes.forEach(h => { const g = Math.min(NG - 1, Math.floor(h.dist / maxDist * NG)); const m = groups[g]; if (!m.has(h.k)) m.set(h.k, []); m.get(h.k).push(h.d); });
const sec = v => (Math.round(v * 100) / 100) + 's';
const hexSvg = groups.map((m, i) => m.size ? `<g class="hg" style="--d:${sec(H.hexStart + i * H.hexSpan / (NG - 1))}">${[...m.entries()].sort((a, b) => a[0] - b[0]).map(([k, ds]) => `<path fill="${color(k)}" d="${ds.join('')}"/>`).join('')}</g>` : '').join('\n');

/* ---------- Batas kalurahan (Trim Paths dengan pathLength=1) ---------- */
const rings = batas.features.flatMap(f => f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates.map(p => p[0]) : [f.geometry.coordinates[0]]);
const bd = rings.map(ring => { let last = ''; const out = [];
  ring.map(px).forEach(([x, y]) => { const s = pair(Math.round(x * 2) / 2, Math.round(y * 2) / 2); if (s !== last) out.push(s); last = s; });
  return 'M' + out.join('L') + 'z'; }).join('');

/* ---------- Titik kost dan penginapan, titik tujuan kampus ---------- */
const kost = akom.features.map(f => { const [x, y] = px(f.geometry.coordinates); return { x: r1(x), y: r1(y), dist: Math.hypot(x - tx, y - ty) }; });
const waves = 3, kostMax = Math.max(...kost.map(k => k.dist));
const kostSvg = Array.from({ length: waves }, (_, w) => {
  const ks = kost.filter(k => Math.min(waves - 1, Math.floor(k.dist / kostMax * waves)) === w);
  return `<g class="pt kost" style="--d:${sec(H.pointStart + 0.1 + w * H.pointSpan / waves)}">${ks.map(k => `<circle cx="${fmt(k.x)}" cy="${fmt(k.y)}" r="3.6"/>`).join('')}</g>`;
}).join('\n');
const others = fak.features.filter(f => f !== target).map(f => px(f.geometry.coordinates).map(r1));
const campusSvg = `<g class="pt kampus" style="--d:${sec(H.pointStart)}">${others.map(([x, y]) => `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="5.5"/>`).join('')}</g>`;
// Label nama tujuan dipasang sebagai teks HTML oleh js/pages.js (data-label) agar ukurannya tetap terbaca di ponsel.
const [fx, fy] = [r1(tx), r1(ty)], labelLeft = fx > W * 0.55;
const ftSvg = `<g class="ft" style="--d:${sec(H.pointStart)}" data-label="${H.facultyName}" data-side="${labelLeft ? 'left' : 'right'}"><circle cx="${fmt(fx)}" cy="${fmt(fy)}" r="11"/></g>`;

/* ---------- Tulis SVG ---------- */
const kc = CONFIG.layers.akomodasi.color, fc = CONFIG.layers.fakultas.color;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${HT}" width="${W}" height="${HT}" class="peta-awal" aria-hidden="true">
<!-- Dibuat oleh tools/buat_peta_awal.js. Jangan diedit manual. Tujuan contoh: ${targetId} ${H.facultyName}. -->
<g class="hx" stroke="#fff" stroke-opacity=".6" stroke-width=".4">
${hexSvg}
</g>
<path class="bd" pathLength="1" fill="none" stroke="#0f3d24" stroke-width="2" stroke-linejoin="round" d="${bd}"/>
<g fill="${fc}" stroke="#fff" stroke-width="1.6">${campusSvg}</g>
<g fill="${kc}" stroke="#fff" stroke-width="1">${kostSvg}</g>
<g fill="${fc}" stroke="#fff" stroke-width="3">${ftSvg}</g>
</svg>
`;
const out = path.join(B, H.src);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, svg);
const raw = Buffer.byteLength(svg), gz = zlib.gzipSync(svg, { level: 9 }).length;
const nulls = results.filter(r => r.score === null).length;
console.log(`Tujuan contoh   : ${targetId} ${H.facultyName}`);
console.log(`Grid            : ${hexes.length} heksagon dalam ${groups.filter(m => m.size).length} kelompok, skor belum lengkap ${nulls}`);
console.log(`Kelas           : ${CONFIG.classes.map(c => c.k + '=' + results.filter(r => r.kelas === c.k).length).join(' ')}`);
console.log(`Titik           : ${kost.length} kost dan penginapan, ${fak.features.length} tujuan kampus`);
console.log(`Ukuran SVG      : ${W} x ${HT} px, ${(raw / 1024).toFixed(1)} KB, gzip ${(gz / 1024).toFixed(1)} KB -> ${H.src}`);
if (HT !== H.height) console.log(`PERHATIAN: tinggi SVG ${HT} berbeda dengan CONFIG.heroMap.height ${H.height}. Samakan nilai di js/config.js dan aspect-ratio di index.html.`);
if (issues.length) console.log('Catatan data:', issues);
