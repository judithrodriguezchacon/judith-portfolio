// ---------- Pages: #stratom, #sensing, #mirrorlab and #smartpot show a case study; anything else shows home ----------
const $ = id => document.getElementById(id);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const cases = [...document.querySelectorAll('.case')];
document.documentElement.classList.add('js');

function show(first) {
  const id = location.hash.slice(1), page = cases.find(c => c.id === id);
  // Contact is in the footer, so it stays on whichever page is open.
  if (!(id === 'contact' && document.querySelector('.case.on'))) {
    cases.forEach(c => c.classList.toggle('on', c === page));
    $('home').classList.toggle('on', !page);
    document.title = page ? page.querySelector('h1').textContent + ' | Judith Rodriguez' : 'Judith Rodriguez';
  }
  if (id === 'stratom') loadCar();
  if (page) scrollTo(0, 0);
  else if (id && $(id)) $(id).scrollIntoView();
  else if (!first) scrollTo(0, 0);
}
addEventListener('hashchange', () => show(false));

// ---------- Emotion project: results copied from the notebook ----------
{
  const names = ['Neutral', 'Anger', 'Hate', 'Grief', 'Platonic love', 'Romantic love', 'Joy', 'Reverence'];
  const matrix = [ // rows: true emotion, columns: what the SVM guessed
    [15, 0, 3, 0, 0, 0, 0, 1], [0, 17, 0, 0, 0, 1, 1, 0], [1, 0, 15, 0, 0, 0, 0, 3], [0, 0, 0, 15, 3, 1, 0, 0],
    [0, 0, 0, 1, 16, 0, 2, 0], [0, 2, 0, 0, 1, 14, 2, 0], [0, 0, 0, 1, 4, 3, 11, 0], [1, 0, 2, 0, 0, 1, 0, 15]];
  const models = [['SVM', 77.6], ['Regularized QDA', 76.3], ['XGBoost', 74.3], ['Paper-style QDA', 73.7], ['Guessing', 12.5]];
  $('models').innerHTML = models.map(([n, v]) => `<div><span>${n}</span><i><u style="width:${v}%"></u></i><b>${v}%</b></div>`).join('');
  // Same blue scale as the notebook's plot
  const blue = v => v ? `rgb(${[222, 235, 247].map((c, i) => Math.round(c + ([8, 64, 130][i] - c) * v / 17)).join(',')})` : 'transparent';
  $('matrix').innerHTML = '<em></em>' + names.map(n => `<em class="top">${n}</em>`).join('') + matrix.map((row, i) =>
    `<em>${names[i]}</em>` + row.map(v => `<span style="background:${blue(v)};color:${v > 8 ? '#fff' : v ? '#24282d' : 'var(--soft)'}">${v || ''}</span>`).join('')).join('');
}

// ---------- 3D scanning: depth error = distance squared / (focal length x camera spacing) ----------
{
  const FB = 640 / Math.tan(36 * Math.PI / 180) * .075, X = m => 52 + m * 88, Y = cm => 250 - cm * 5.6;
  let d = '';
  for (let m = .3; m <= 5.001; m += .1) d += `${d ? 'L' : 'M'}${X(m).toFixed(1)} ${Y(m * m / FB * 100).toFixed(1)}`;
  $('depth').innerHTML = `<g font-size="15" fill="var(--soft)">
    ${[0, 10, 20, 30, 40].map(c => `<path d="M52 ${Y(c)}H492" stroke="var(--rule)"/><text x="42" y="${Y(c) + 5}" text-anchor="end">${c}</text>`).join('')}
    ${[1, 2, 3, 4, 5].map(m => `<text x="${X(m)}" y="274" text-anchor="middle">${m} m</text>`).join('')}
    <text x="52" y="14">Error in cm</text></g>
    <path d="${d}" fill="none" stroke="var(--ink)" stroke-width="2.5"/>
    <path d="M${X(2)} 40V250" stroke="var(--ink)" stroke-dasharray="4 5"/><circle cx="${X(2)}" cy="${Y(4 / FB * 100)}" r="5" fill="var(--ink)"/>
    <text x="${X(2) + 10}" y="58" font-size="15" fill="var(--ink)">Our cutoff: about 6 cm</text>`;
}

// ---------- 3D scanning: turn the real point cloud (scan.js loads only when this page opens) ----------
let carStarted = false;
function loadCar() {
  if (carStarted) return;
  carStarted = true;
  const s = document.createElement('script');
  s.src = 'scan.js'; s.onload = drawCar;
  document.body.append(s);
}
function drawCar() {
  const bytes = Uint8Array.from(atob(self.scanData), c => c.charCodeAt(0)), n = bytes.length / 9;
  const pos = new Int16Array(bytes.buffer, 0, n * 3), rgb = bytes.subarray(n * 6);
  const cv = $('car'), cx = cv.getContext('2d');
  let az = -25, el = 18, W = 0, H = 0, img, px, depth, drag = null, asked = false;
  function draw() {
    asked = false;
    if (!W) return;
    const a = az * Math.PI / 180, e = el * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e);
    const k = Math.min(W / 50000, H / 25500), dot = Math.max(2, Math.round(W / 290));
    px.fill(0); depth.fill(1e9);
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], u = x * ca - y * sa, v = x * sa + y * ca;
      const X = (W / 2 + u * k) | 0, Y = (H / 2 - (z * ce + v * se) * k) | 0, d = v * ce - z * se;
      if (X < 0 || Y < 0 || X >= W - dot || Y >= H - dot) continue;
      const c = 0xff000000 | rgb[i * 3 + 2] << 16 | rgb[i * 3 + 1] << 8 | rgb[i * 3];
      for (let q = 0; q < dot; q++) for (let p = 0; p < dot; p++) { const at = (Y + q) * W + X + p; if (d < depth[at]) { depth[at] = d; px[at] = c; } }
    }
    cx.putImageData(img, 0, 0);
  }
  const ask = () => { if (!asked) { asked = true; requestAnimationFrame(draw); } };
  const size = new ResizeObserver(() => {
    const r = Math.min(devicePixelRatio || 1, 1.5);
    W = cv.width = Math.round(cv.clientWidth * r); H = cv.height = Math.round(cv.clientHeight * r);
    if (!W || !H) { W = 0; return; }
    img = cx.createImageData(W, H); px = new Uint32Array(img.data.buffer); depth = new Float32Array(W * H); draw();
  });
  size.observe(cv);
  const turn = (dx, dy) => { az -= dx; el = clamp(el + dy, 2, 80); ask(); };
  cv.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (drag) { turn((e.clientX - drag[0]) * -.4, (e.clientY - drag[1]) * .3); drag = [e.clientX, e.clientY]; } });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { drag = null; });
  cv.addEventListener('keydown', e => {
    const move = { ArrowLeft: [6, 0], ArrowRight: [-6, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key];
    if (move) { e.preventDefault(); turn(...move); }
  });
}

show(true);
