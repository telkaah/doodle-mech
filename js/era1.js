// ERA 1: "8-bit". A 1987 cartridge: 3px texels, a fixed hardware palette, black outlines, two frames of animation.
{
  const P = 3; // logical size of one art pixel
  const NES = ('000000 fcfcfc bcbcbc 7c7c7c 404040 202020 0000fc 0000bc 00237c 0058f8 3cbcfc a4e4fc 6888fc b8b8f8 ' +
    '4428bc 2c0078 6844fc 9878f8 d8b8f8 940084 510040 d800cc f878f8 f8b8f8 a80020 e40058 f85898 f8a4c0 5c0000 a81000 f83800 f87858 f0d0b0 ' +
    '881400 401c00 e45c10 fca044 fce0a8 503000 ac7c00 f8b800 f8d878 003a00 007800 00b800 b8f818 d8f878 006800 00a800 58d854 b8f8b8 ' +
    '005800 001858 00a844 58f898 003c30 004058 008888 00e8d8 00fcfc').split(' ').map(h => '#' + h);
  const RGB = NES.map(hexRgb), snapMap = new Map();
  const snap = hex => {
    let v = snapMap.get(hex);
    if (v === undefined) {
      let best = 1e18; const c = hexRgb(hex);
      for (let i = 0; i < NES.length; i++) { const q = RGB[i], d = 3 * (c[0] - q[0]) ** 2 + 4 * (c[1] - q[1]) ** 2 + 2 * (c[2] - q[2]) ** 2; if (d < best) { best = d; v = NES[i]; } }
      snapMap.set(hex, v);
    }
    return v;
  };
  // hand-picked hardware colours for the model palettes (nearest-colour matching turns muddy)
  const PAL = {};
  ('eef1f8:fcfcfc 2f6fe0:0058f8 ff5238:f83800 3a4256:7c7c7c ffc83d:f8b800 39e5ff:00e8d8 343b4d:7c7c7c aab6c9:bcbcbc ' +
    'd8404a:f83800 7c2440:a80020 ffb52e:f8b800 ffe35a:f8b800 8d4fd6:6844fc 4b2a86:4428bc ff5fa2:f85898 7dffd0:58f898 ' +
    'e8792b:e45c10 8a3a14:881400 ffd84a:f8d878 ff3d5a:e40058 5d9c4a:00a800 2f5a3a:006800 e4d04a:f8b800 ff4f6a:e40058 ' +
    '6f7f9c:7c7c7c 414c66:404040 ff5a3c:f83800 ff3d3d:f83800 7d8a4e:ac7c00 4c5630:503000 ff4f4f:f83800 4f6f9e:6888fc 2d4166:00237c ' +
    'ff6fb5:f85898 a13a86:940084 ffd1ec:f8b8f8 6a2a66:940084 9dfcff:00fcfc 3f8f86:008888 235450:004058 4a5268:7c7c7c 2c3142:404040 ff4d4d:f83800 ' +
    'e0a030:f8b800 8a5a18:ac7c00 5f7fa8:6888fc 33486a:00237c e2574c:f83800 d9893a:e45c10 7e3d1c:881400 f2cf5b:f8d878 a6ff4d:b8f818 ' +
    '6fbf4a:00b800 35703a:007800 e9f07a:d8f878 cdeee0:b8f8b8 ff4f8a:f85898 a9d8f2:a4e4fc 4c86b8:0058f8 ffffff:fcfcfc 2a3f5e:00237c 4df3ff:00fcfc ' +
    '6a4a48:7c7c7c 3a2a30:404040 ff8a2a:e45c10 221a22:202020 8f8088:bcbcbc ffd23f:f8b800 eceff8:fcfcfc b08a3a:ac7c00 e23a6e:e40058 ffe08a:f8d878 ff5fd0:f878f8 ' +
    'cfd6e4:bcbcbc 2c4fa8:0000bc 8996b2:7c7c7c c06a2c:e45c10 6b2f4a:a80020 ffc63d:f8b800 3a1c34:510040 ffe8b0:fce0a8 a4ff3d:b8f818 ' +
    '2b2f45:4428bc 8c1f3f:a80020 151828:2c0078 ff4fd8:f878f8 5a3f94:4428bc').split(/\s+/).forEach(s => { const [a, b] = s.split(':'); PAL['#' + a] = '#' + b; });
  const nes = hex => PAL[hex] || snap(hex);
  // highlight and shadow for each base colour
  const RAMP = {};
  ('fcfcfc:fcfcfc:bcbcbc bcbcbc:fcfcfc:7c7c7c 7c7c7c:bcbcbc:404040 404040:7c7c7c:202020 202020:404040:000000 0058f8:3cbcfc:0000bc 0000bc:0058f8:00237c 00237c:0058f8:202020 3cbcfc:a4e4fc:0058f8 a4e4fc:fcfcfc:3cbcfc 6888fc:b8b8f8:0000bc ' +
    '6844fc:9878f8:4428bc 4428bc:6844fc:2c0078 2c0078:4428bc:202020 940084:d800cc:510040 510040:940084:202020 f878f8:f8b8f8:d800cc f85898:f8a4c0:a80020 f8b8f8:fcfcfc:f878f8 e40058:f85898:a80020 a80020:e40058:5c0000 f83800:f87858:a81000 a81000:f83800:5c0000 ' +
    'e45c10:fca044:881400 881400:e45c10:401c00 f8b800:f8d878:ac7c00 ac7c00:f8b800:503000 503000:ac7c00:202020 f8d878:fce0a8:ac7c00 00a800:58d854:005800 00b800:b8f818:006800 006800:00a800:003a00 007800:00b800:003a00 d8f878:fcfcfc:00b800 b8f8b8:fcfcfc:58d854 ' +
    'b8f818:d8f878:00a800 00e8d8:a4e4fc:008888 00fcfc:fcfcfc:008888 008888:00e8d8:004058 004058:008888:202020 58f898:b8f8d8:00a844 fce0a8:fcfcfc:fca044').split(' ').forEach(s => { const [a, h, l] = s.split(':'); RAMP['#' + a] = ['#' + h, '#' + l]; });
  const hi = c => RAMP[c] ? RAMP[c][0] : '#fcfcfc', lo = c => RAMP[c] ? RAMP[c][1] : '#202020';

  // ---------------- pixel grids ----------------
  const grid = (w, h) => ({ w, h, a: new Array(w * h).fill(null) });
  const get = (G, x, y) => x < 0 || y < 0 || x >= G.w || y >= G.h ? null : G.a[y * G.w + x];
  const put = (G, x, y, c) => { if (x >= 0 && y >= 0 && x < G.w && y < G.h) G.a[y * G.w + x] = c; };
  // adds a 1 texel black outline; the result is 2 texels wider and taller
  const outline = (G, col = '#000000') => {
    const O = grid(G.w + 2, G.h + 2);
    for (let y = 0; y < O.h; y++) for (let x = 0; x < O.w; x++) {
      const i = x - 1, j = y - 1, c = get(G, i, j);
      put(O, x, y, c || (get(G, i - 1, j) || get(G, i + 1, j) || get(G, i, j - 1) || get(G, i, j + 1) ? col : null));
    }
    return O;
  };
  const paint = G => {
    const c = mkCanvas(G.w, G.h), g = c.getContext('2d');
    for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) { const v = G.a[y * G.w + x]; if (v) { g.fillStyle = v; g.fillRect(x, y, 1, 1); } }
    return c;
  };

  // ---------------- hand-drawn maps ----------------
  // [frame A, frame B]: letters that list two colours blink
  const INK = {
    k: '000000', W: 'fcfcfc', L: 'bcbcbc', G: '7c7c7c', D: '404040', B: '0058f8', b: '3cbcfc', U: '0000bc', s: 'a4e4fc', R: 'f83800', r: 'a81000', O: 'e45c10', o: 'fca044',
    Y: 'f8b800', y: 'ac7c00', h: 'f8d878', E: '00b800', e: '58d854', F: '007800', M: 'd800cc', m: 'f878f8', N: '940084', V: '6844fc', v: '9878f8', Q: '4428bc', P: 'e40058', p: 'f85898', q: 'a80020',
    T: '00e8d8', t: '008888', n: '503000', x: '881400', H: '6888fc', a: 'f8a4c0',
    C: '00fcfc|008888', c: '008888|00fcfc', Z: 'f8b800|fcfcfc', X: 'f83800|f8d878', J: 'b8f818|00b800', K: 'f878f8|fcfcfc', A: 'f83800|404040', S: 'fcfcfc|3cbcfc'
  };
  // Rows are the LEFT half (the right edge is the centre line), mirrored. Shorter rows are padded on the left.
  // `b` = rows that differ in the second frame. `full` = not mirrored.
  const ART = {
    // ----- player -----
    mech: { oy: 10, rows: [
      '...WL.....', '...LG.Y...', '...LG..Y..', '...LG..YWW', '...LG..WCC', '..RRRRRWCs', '.RWWWWWrWW', '.RWWRRWbbb', '.rWWWWWkWW', '..rrLBBkWC', '..bbBBDWCC',
      '.Rk.UUDLWW', 'RRRRkDDBbB', 'RRRRRrDGBB', 'rRrrrGGDDD', 'r.r.GbbBkD', '....bbBBUk', '...bBBBUU.', '...bBBWUU.', '...BBBBUU.', '....GGDD..', '.....DD...'] },
    bot_buzz: { oy: 5, rows: ['......L', 'LL....L', 'WWL.hYY', '.WLYYCC', '..LYYCC', '...yOOO', '....yOO'], b: { 0: '......L', 1: '......L', 2: '....hYY', 3: 'WLLYYCC', 4: 'WWLYYCC' } },
    bot_patch: { oy: 3, rows: ['...WWWW', 'LGWWWRR', 'GCWRRRR', 'GCLRRRR', 'LGLLLRR', '...LLLL'] },
    bot_magnus: { oy: 4, rows: ['WWW.', 'LLL.', 'RRR.', 'pRR.', 'RRr.', 'rRRR', '.rCC'] },
    bot_bulwark: { oy: 4, rows: ['..bbb', '.bBBh', 'bBBBB', 'BBUUW', 'U.DGC', '...GC', '...DG'] },
    bot_zapper: { oy: 6, rows: ['....C', '...CS', '....C', '...hY', '..vvV', '.vVDD', 'vVVDC', 'QQ.VQ', 'Q...Q'], b: { 0: 'C...S', 1: '.C.CS', 2: '..C.C' } },
    bot_dozer: { oy: 4, rows: ['.WWW', 'WLLL', 'DOOO', 'GOoO', 'DOGZ', 'GOGG', 'DrOO', 'G.rr'] },
    // ----- enemies -----
    drone: { oy: 4, rows: ['.q.....', 'qRq.RRR', 'qRRqppR', 'qRYqRkk', 'qRYRkZZ', 'qRqRkZZ', '.qqqRkk', '...G.qq', '...G...'] },
    dart: { oy: 6, rows: ['o...', 'oo.C', 'Ox.C', 'Oxoo', '.xoO', '.ooO', '..oO', '..oh', '..Oh', '...h', '...O', '...O'] },
    wasp: { oy: 8, rows: ['.......h', 'ss.....R', 'sWsb....', '.sWsb.YY', '..sWsnnn', '....bYYY', '...ssnnn', '..sWs.hY', '..sb..nn', '.....pnY', '.....PnY', '......nn'],
      b: { 1: '.......R', 2: '........', 3: '......YY', 4: 'sssssnnn', 5: 'sWWWsYYY', 6: 'bbbbsnnn', 7: '......hY', 8: '......nn' } },
    tank: { oy: 6, rows: ['LL....', 'DGyyyy', 'LLyYYY', 'DGyYhh', 'LLyYkk', 'DGYkhh', 'LLYkhY', 'DGyYZZ', 'LLyYYY', 'DGyykG', 'LLyyyG', 'DG...G', '.....L', '.....W'] },
    spinner: { oy: 7, rows: ['......v', '......v', '..p...V', '..Pp.VV', '...PVvv', '...VvVV', '.VVvVKK', 'vVVvVKK', '...VQVV', '...PQQQ', '..Pq.QQ', '..q...V', '......Q', '......Q'] },
    bomber: { oy: 7, rows: ['......hhhh...', 'HHH...RRRH...', 'HHHHHHRRHHHHH', 'HHUUHHHHHHHHH', 'HUZZUHHHUHbbH', 'HUZZUHHHUHHHH', '.UUUUUHHUHHHH', '..UUUUUUUHDDH', '.......UHDZZD', '........UDZZD', '........UUDDU', '.........UUUU', '..........UUU'] },
    jelly: { oy: 7, rows: ['.N....', '.N....', '.M..N.', '.M..N.', '..M.M.', '..M.M.', '...ppp', '.ppaap', 'pppppp', 'pWWpCC', 'MpppCC', '.MMppp', '...MMM'], b: { 0: '..N...', 1: '.N....', 2: 'N...N.', 3: '.M...N', 4: '.M..M.', 5: '..M.M.' } },
    sniper: { oy: 7, rows: ['tt.....', 'tTt..ss', '.tTTtTT', '.tTTTTT', '..tTTXX', '...tTXX', '....tTT', '.....tD', '......G', '......L', '......G', '......L', '.....yG', '....YYY', '......L'] },
    mine: { oy: 6, rows: ['.....R', '.....L', '.R..GL', '..LLLL', '..LWGG', '.GLGGA', 'RLLGAX', '.GGGAA', '..GGGG', '..DDDD', '.R..DD', '.....D', '.....R'] },
    splitter: { oy: 5, rows: ['...eeee', '.EEeeeE', 'EEeEEEE', 'EEEEEEY', 'EEJJEEY', 'EFJJEEY', 'EFEEEEY', 'FFEEEFY', '.FFEFFF', '..FFFFF', '....FFF'] },
    splitling: { oy: 3, rows: ['e...', 'ee.e', '.EeE', '.EEJ', '..EJ', '..FF'] },
    weaver: { oy: 5, rows: ['p..........', 'pp.........', '.pp........', '..ppp..TTTT', '...pppTssTT', '....ppTZZTT', '...ttTTZZTT', '....tttTTtt', '......ttttt', '.......ttt.'] },
    snakehead: { oy: 6, rows: ['Y.....', 'YY....', '.YEeee', '.yEeEE', 'EEeEEE', 'EEEJJE', 'FEEJJE', '.FEEEE', '.FFEEF', '..FFEF', '...F..', '...W..'] },
    snakebody: { oy: 4, rows: ['...eee', '..eEEE', 'Y.EEEE', 'YYEEDD', 'y.EEDD', '..FEEE', '..FFFF', '...FFF'] },
    courier: { oy: 5, rows: ['.....hhhh', 'WW..YhhYY', 'WWWyYYTTY', '.LWyYTsTT', '.LLyYTTTT', '..LyYYTTY', '...yyYYYY', '....yyYYY', '......yyy'], b: { 1: '....YhhYY', 2: 'WWWyYYTTY', 3: 'WWWyYTsTT', 4: '.WLyYTTTT', 5: '..LyYYTTY' } },
    // ----- pickups -----
    bolt: { oy: 2, full: 1, rows: ['.hh.', 'hYYY', 'YkkY', 'YYYy', '.yy.'] , b: { 1: 'WhYY', 2: 'hkkY' } },
    bigbolt: { oy: 3, rows: ['..hh', '.hWY', 'hWYk', 'hYkk', 'YYYk', '.yYY', '..yy'], b: { 1: '.hhY', 2: 'hhYk', 3: 'hWkk' } },
    pixel: { oy: 3, full: 1, rows: ['PPPbbb', 'PaPbsb', 'PPPbbb', 'YYYeee', 'YhYeJe', 'YYYeee'], b: { 1: 'PPPbbb', 2: 'PPaWbb', 4: 'YYYeee', 3: 'YhYeee' } },
    capsule: { oy: 7, rows: ['....YYY', '..YYhhh', '.YhRRRR', '.YRRRRp', 'YhRRRpW', 'YRRRRRW', 'YWWWZZZ', 'YWWWZZZ', 'YLLLLLW', 'yLLLLLW', '.yLLLLL', '.yyLLLL', '..yyyyy', '....yyy'] },
    repair: { oy: 3, rows: ['.WWW', 'WWRR', 'WWRR', 'WRRR', 'WRRR', 'LLRR', '.LLL'] },
    // ----- player shots -----
    shot_pea: { oy: 3, rows: ['.W', 'sW', 'TW', 'TW', 'TT', '.t'] },
    shot_tracer: { oy: 3, rows: ['W', 'W', 'h', 'Y', 'Y', 'O'] },
    shot_pellet: { oy: 1, rows: ['.o', 'oW', '.O'] },
    shot_rail: { oy: 9, rows: ['.W', '.W', 'vW', 'vS', 'VS', 'vW', 'VS', 'vW', 'VS', 'vW', 'VS', 'vW', 'VS', 'vW', 'VS', '.v', '.V', '.Q'] },
    shot_missile: { oy: 3, rows: ['.R', 'WR', 'LW', 'LW', 'RW', 'R.'], b: { 5: 'RY' } },
    shot_shieldmis: { oy: 3, rows: ['..W', '.sb', '.bS', 'Wbb', 'WBb', 'W.T'], b: { 5: 'W.W' } },
    shot_mortar: { oy: 2, rows: ['.GG', 'GLG', 'RRR', 'GGD', '.DD'], b: { 0: '.GY' } },
    shot_fist: { oy: 4, rows: ['.WWWW', 'WWkWk', 'WWkWk', 'WWWWW', 'LWWWW', '.LLLL', '.BBbb', '..UBB', '..DDD', '..YXX'], full: 0 },
    shot_saw: { oy: 4, full: 1, rows: ['...L.....', '.W.LL....', '.LLLWL.L.', '..LWGGLLL', 'LLLGCGLL.', 'LLLGGGL..', '.L.LLGLL.', '....LL.L.', '.....L...'] },
    shot_ball: { oy: 5, rows: ['....W', '.W..L', '..LGG', '..GGG', '.GGWG', 'WLGRR', '.GGRZ', '..GGG', '..DDD', '.L..D', '....L'] },
    shot_shard: { oy: 2, rows: ['.W', 'eS', 'eW', 'Ee', '.E'] },
    shot_blade: { oy: 11, rows: ['.W', '.W', 'bW', 'bS', 'bW', 'bW', 'bS', 'bW', 'bW', 'bS', 'bW', 'bW', 'bS', 'bW', 'bW', 'bS', 'bW', 'bW', 'YY', '.G', '.R', '.R', '.Y'] }
  };
  const mapRows = (d, f) => {
    let rows = d.rows.map((r, i) => f && d.b && d.b[i] !== undefined ? d.b[i] : r);
    const n = Math.max(...d.rows.map(r => r.length), ...Object.values(d.b || {}).map(r => r.length));
    rows = rows.map(r => d.full ? r.padEnd(n, '.') : r.padStart(n, '.'));
    return d.full ? rows : rows.map(r => r + [...r].reverse().join(''));
  };
  const fromRows = (rows, f) => {
    const G = grid(rows[0].length, rows.length);
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const k = INK[r[x]]; if (k) { const v = k.split('|'); put(G, x, y, '#' + v[f % v.length]); } } });
    return G;
  };
  const pack2 = (grids, fps, oxT, oyT, extra) => {
    const frames = grids.map(paint), c = frames[0];
    return Object.assign({ frames, fps, px: P, smooth: false, w: c.width * P, h: c.height * P, ox: oxT * P, oy: oyT * P }, extra);
  };
  const handSprite = name => {
    const d = ART[name];
    const grids = [0, 1].map(f => {
      const rows = mapRows(d, f);
      if (name === 'mech') { // thruster flicker and visor shine
        if (f) { rows[21] = rows[21].replace(/DD/g, 'YY'); rows[20] = rows[20].replace(/DD/g, 'GG'); }
      }
      return outline(fromRows(rows, f));
    });
    const s = pack2(grids, name === 'mech' ? 7 : 8, grids[0].w / 2 | 0, d.oy + 1);
    if (name === 'mech') {
      // lean: squeeze a column or two out of the side that turns away
      s.banks = [-2, -1, 0, 1, 2].map(b => !b ? s.frames : [0, 1].map(f => {
        const rows = mapRows(d, f).map(r => {
          const a = [...r], n = a.length, cut = Math.abs(b) === 2 ? [2, 6] : [2];
          for (const i of [...cut].reverse()) a.splice(b < 0 ? i : n - 1 - i, 1);
          // the side turning away falls into shade
          const dim = { W: 'L', L: 'G', b: 'B', B: 'U', R: 'r' }, half = a.length >> 1;
          for (let i = 0; i < a.length; i++) if ((b < 0 ? i < half : i >= half) && dim[a[i]] && (Math.abs(b) === 2 || (b < 0 ? i < half - 4 : i >= half + 4))) a[i] = dim[a[i]];
          const pad = '.'.repeat(cut.length); return b < 0 ? pad + a.join('') : a.join('') + pad;
        });
        if (f) rows[21] = rows[21].replace(/DD/g, 'YY');
        // centre the narrowed body again
        const sh = Math.abs(b) === 2 ? 1 : 0;
        return paint(outline(fromRows(rows.map(r => sh ? (b < 0 ? r.slice(1) + '.' : '.' + r.slice(0, -1)) : r), f)));
      }));
    }
    return s;
  };

  // ---------------- model rasteriser (bosses, props, title art, anything unknown) ----------------
  // T = logical px per texel. opt: lines (dark seams between stacked parts), rivets, col(part) -> colour
  const raster = (m, T, opt = {}) => {
    const [x0, y0, x1, y1] = m.box, i0 = Math.floor(x0 / T), j0 = Math.floor(y0 / T), w = Math.max(1, Math.ceil(x1 / T) - i0), h = Math.max(1, Math.ceil(y1 / T) - j0);
    const G = grid(w, h), id = new Int16Array(w * h).fill(-1), thr = .3 * T;
    const parts = m.parts.map((q, k) => ({ q, k })).sort((a, b) => a.q.z - b.q.z || a.k - b.k);
    parts.forEach(({ q }, n) => {
      let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
      for (let i = 0; i < q.p.length; i += 2) { a = Math.min(a, q.p[i]); c = Math.max(c, q.p[i]); b = Math.min(b, q.p[i + 1]); d = Math.max(d, q.p[i + 1]); }
      for (let y = Math.max(0, Math.floor(b / T) - j0 - 1); y <= Math.min(h - 1, Math.ceil(d / T) - j0 + 1); y++)
        for (let x = Math.max(0, Math.floor(a / T) - i0 - 1); x <= Math.min(w - 1, Math.ceil(c / T) - i0 + 1); x++)
          if (sdPoly(q.p, (x + i0 + .5) * T, (y + j0 + .5) * T) < thr) id[y * w + x] = n;
    });
    const at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? -1 : id[y * w + x];
    const base = parts.map(({ q }) => opt.col ? opt.col(q) : nes(m.pal[q.c]));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = id[y * w + x]; if (n < 0) continue;
      const q = parts[n].q, c = base[n];
      let v = c;
      if (opt.lines) { // black seam on the lower plate next to a higher one
        const over = o => o > n && base[o] !== undefined && parts[o].q.z > q.z + 1;
        if (over(at(x - 1, y)) || over(at(x + 1, y)) || over(at(x, y - 1)) || over(at(x, y + 1))) { put(G, x, y, '#000000'); continue; }
      }
      if (at(x, y - 1) !== n || at(x - 1, y) !== n) v = hi(c);
      else if (at(x, y + 1) !== n || at(x + 1, y) !== n) v = lo(c);
      else if (opt.lines && q.c !== 'g' && (at(x, y + 2) !== n || at(x + 2, y) !== n) && (x + y) & 1) v = lo(c); // dithered turn into shadow
      put(G, x, y, v);
    }
    if (opt.rivets) parts.forEach(({ q }, n) => {
      if (q.c === 'g' || q.disc && q.p.length < 16) return;
      let cx = 0, cy = 0; const len = q.p.length / 2; for (let i = 0; i < q.p.length; i += 2) { cx += q.p[i] / len; cy += q.p[i + 1] / len; }
      for (let i = 0; i < q.p.length; i += 2) {
        const dx = cx - q.p[i], dy = cy - q.p[i + 1], l = Math.hypot(dx, dy) || 1, x = Math.floor((q.p[i] + dx / l * T * 3.2) / T) - i0, y = Math.floor((q.p[i + 1] + dy / l * T * 3.2) / T) - j0;
        if (l > T * 6 && at(x, y) === n && at(x + 2, y + 2) === n && at(x - 1, y - 1) === n) { put(G, x, y, '#fcfcfc'); put(G, x + 1, y + 1, '#000000'); put(G, x + 1, y, lo(base[n])); put(G, x, y + 1, lo(base[n])); }
      }
    });
    // glowing parts get a white glint, and are listed so frame 2 can blink them
    const glow = [];
    parts.forEach(({ q }, n) => {
      if (q.c !== 'g') return;
      let first = true;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (id[y * w + x] === n) {
        glow.push([x, y]);
        if (first && at(x + 1, y + 1) === n) { put(G, x + 1, y + 1, '#fcfcfc'); if (at(x + 2, y + 2) === n) put(G, x + 2, y + 1, '#fcfcfc'); first = false; }
      }
    });
    return { G, glow, ox: -i0, oy: -j0 };
  };
  const clone = G => ({ w: G.w, h: G.h, a: G.a.slice() });
  const blink = r => {
    const B = clone(r.G);
    for (const [x, y] of r.glow) { const c = get(B, x, y); if (c && c !== '#000000') put(B, x, y, c === '#fcfcfc' ? '#f8d878' : lo(c) === '#202020' ? c : hi(c)); }
    return B;
  };
  // stamps are small maps placed by model coordinates (centre); 'm' mirrors them
  const stamp = (r, T, rows, x, y, f, mirror) => {
    const S = fromRows(rows, f);
    for (const side of mirror ? [1, -1] : [1]) {
      const i = Math.round(side * x / T + r.ox - S.w / 2), j = Math.round(y / T + r.oy - S.h / 2);
      for (let b = 0; b < S.h; b++) for (let a = 0; a < S.w; a++) { const c = get(S, a, b); if (c) put(r.G, i + a, j + b, c); }
    }
  };
  const EYE = ['.kkk.', 'kZZXk', 'kWZXk', 'kXXXk', '.kkk.'], EYE_S = ['kkkk', 'kWZk', 'kXXk', 'kkkk'], LAMP = ['.kk.', 'kWXk', 'kXXk', '.kk.'],
    BIG = ['..kkkkk..', '.kXXXXXk.', 'kXXWWXXXk', 'kXWWXkXXk', 'kXXXkkkXk', 'kXXXkkkXk', 'kXXXXkXXk', '.kXXXXXk.', '..kkkkk..'],
    TEETH = ['kkkkkkkkkkkkkkkkkkk', 'WWkWWkWWkWWkWWkWWkW', 'LWkLWkLWkLWkLWkLWkL', '.kk.kk.kk.kk.kk.kk.'], VENT = ['kkkkkkk', 'kXkXkXk', 'kXkXkXk', 'kkkkkkk'],
    STRIPE = ['YYkkYYkkYYkkYYkkYYkkYY', 'YkkYYkkYYkkYYkkYYkkYYk', 'kkYYkkYYkkYYkkYYkkYYkk'];
  const DETAIL = {
    mini_gunship: [[LAMP, 28, -10, 1], [VENT, 0, -24], [EYE, 0, 10]],
    mini_crab: [[EYE_S, 8, 15, 1], [['kWkWkWkWk'], 0, 23]],
    mini_eye: [[BIG, 0, 4]],
    boss_compactor: [[EYE, 19, -30, 1], [TEETH, 0, 15], [STRIPE, 0, -48]],
    boss_anchor: [[EYE, 0, 6], [LAMP, 52, -12, 1], [VENT, 0, 30]],
    boss_scorpion: [[EYE_S, 8, 26, 1], [EYE_S, 17, 19, 1], [LAMP, 0, -90]],
    boss_mantis: [[EYE, 18, 30, 1], [['kWk.kWk', '.k...k.'], 0, 56]],
    boss_cryo: [[BIG, 0, -16], [EYE_S, 6, -54, 1], [VENT, 0, 14]],
    boss_furnace: [[EYE, 26, -35, 1], [VENT, 70, -30, 1]],
    boss_valkyrie: [[EYE_S, 0, -8], [['ZZZZZ'], 0, -33]],
    boss_satellite: [[BIG, 0, 0]],
    boss_hive: [[EYE, 19, 34, 1], [EYE_S, 7, 23, 1], [['WW', 'LW', '.L'], 9, 68, 1]],
    boss_omega: [[BIG, 0, -4], [['kZZZk..', '..kXXZk', '....kkk'], 8, -49], [['..kZZZk', 'kZXXk..', 'kkk....'], -8, -49], [LAMP, 55, -52, 1]]
  };
  const modelSprite = name => {
    const m = MODELS[name], big = m.boss || name.startsWith('mini') || m.box[2] - m.box[0] > 60;
    const r = raster(m, P, { lines: big, rivets: big });
    const B = { G: blink(r), ox: r.ox, oy: r.oy }, det = DETAIL[name] || [];
    for (const [rows, x, y, mir] of det) { stamp(r, P, rows, x, y, 0, mir); stamp(B, P, rows, x, y, 1, mir); }
    return pack2([outline(r.G), outline(B.G)], m.boss ? 4 : 6, r.ox + 1, r.oy + 1);
  };
  const sprites = new Map();
  const PICKUP = { bolt: 1, bigbolt: 1, pixel: 1, capsule: 1, repair: 1 };
  const shine = s => {
    const [A, B] = s.frames, frames = [A, A, B, B, A, A, B, B].map((src, i) => { if (i > 3) return src; const c = mkCanvas(src.width, src.height), g = c.getContext('2d'); g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#fcfcfc'; const d = (i + .5) / 4 * (c.width + c.height); for (let y = 0; y < c.height; y++) g.fillRect(Math.round(d - y) - 1, y, 2, 1); return c; });
    return Object.assign(s, { frames, fps: 11 });
  };
  // A joint of a hand-drawn model is cut from the hand-drawn pixels themselves: each texel goes to the joint whose part is on top there
  // (or nearest, for the black outline). Where a joint hides under another, its own parts are filled in so nothing tears open when they move.
  const cutJoint = name => {
    const m = MODELS[name], whole = sprite(m.base), auto = modelSprite(name), mine = new Set(m.parts), all = MODELS[m.base].parts, ox = whole.ox / P, oy = whole.oy / P;
    const owner = (x, y) => { let top = null, near = null, best = 1e9; for (const q of all) { const d = sdPoly(q.p, x, y); if (d < 0 && (!top || q.z >= top.z)) top = q; if (d < best) { best = d; near = q; } } return top || near; };
    const aw = auto.frames[0].width, ah = auto.frames[0].height, ax = auto.ox / P, ay = auto.oy / P;
    const x0 = Math.max(ox, ax), y0 = Math.max(oy, ay), x1 = Math.max(whole.frames[0].width - ox, aw - ax), y1 = Math.max(whole.frames[0].height - oy, ah - ay);
    let keep = null;
    const frames = whole.frames.map((src, f) => {
      const c = mkCanvas(x0 + x1, y0 + y1), g = c.getContext('2d'), W0 = src.width, H0 = src.height;
      if (!keep) { keep = new Uint8Array(W0 * H0); const d = src.getContext('2d').getImageData(0, 0, W0, H0).data; for (let j = 0; j < H0; j++) for (let i = 0; i < W0; i++) if (d[(j * W0 + i) * 4 + 3] || whole.frames.length > 1) keep[j * W0 + i] = mine.has(owner(i + .5 - ox, j + .5 - oy)) ? 1 : 2; }
      // underlay: this joint's flat shape, only where another joint's hand pixels sit on top at rest
      const u = mkCanvas(c.width, c.height), v = u.getContext('2d'); v.drawImage(auto.frames[f % auto.frames.length], x0 - ax, y0 - ay);
      for (let j = 0; j < H0; j++) for (let i = 0; i < W0; i++) if (keep[j * W0 + i] !== 2) v.clearRect(x0 - ox + i, y0 - oy + j, 1, 1);
      g.drawImage(u, 0, 0);
      for (let j = 0; j < H0; j++) for (let i = 0; i < W0; i++) if (keep[j * W0 + i] === 1) g.drawImage(src, i, j, 1, 1, x0 - ox + i, y0 - oy + j, 1, 1);
      return c;
    });
    return { frames, fps: whole.fps, px: P, smooth: false, w: frames[0].width * P, h: frames[0].height * P, ox: x0 * P, oy: y0 * P };
  };
  const sprite = name => { let s = sprites.get(name); if (!s) { const base = MODELS[name].base; s = ART[name] ? handSprite(name) : base && ART[base] ? cutJoint(name) : modelSprite(name); if (PICKUP[name]) s = shine(s); sprites.set(name, s); } return s; };

  // ---------------- enemy bullets ----------------
  // 1 = colour, 2 = light tint, w = white, k = black
  const SHOT = {
    orb: [['.11.', '1ww1', '1w21', '.11.'], ['.22.', '2ww2', '2ww2', '.22.']],
    needle: [['.w.', '.w.', '1w1', '1w1', '1w1', '.1.', '.1.'], ['.w.', '.w.', '2w2', '2w2', '2w2', '.2.', '.1.']],
    big: [['..1111..', '.122221.', '12wwww21', '12wwww21', '12wwww21', '12wwww21', '.122221.', '..1111..'], ['..2222..', '.211112.', '21wwww12', '21wwww12', '21wwww12', '21wwww12', '.211112.', '..2222..']],
    star: [['...1...', '...1...', '..1w1..', '11www11', '..1w1..', '...1...', '...1...'], ['1.....1', '.1...1.', '..1w1..', '..www..', '..1w1..', '.1...1.', '1.....1']],
    ring: [['.1111.', '1wwww1', '1wkkw1', '1wkkw1', '1wwww1', '.1111.'], ['.2222.', '2wwww2', '2wkkw2', '2wkkw2', '2wwww2', '.2222.']],
    shard: [['..w..', '..w..', '.1w1.', '11w11', '11.11', '1...1'], ['..w..', '..w..', '.2w2.', '22w22', '22.22', '2...2']]
  };
  const BCOL = { '#ff2f7d': ['#e40058', '#f8a4c0'], '#12b5f5': ['#0078f8', '#a4e4fc'], '#ffb700': ['#f8b800', '#fce0a8'], '#22c55e': ['#00b800', '#b8f818'], '#9b4dff': ['#6844fc', '#d8b8f8'], '#ff6a13': ['#f83800', '#fca044'] };
  const bullets = new Map();
  const bullet = (type, color) => {
    const key = type + color; let s = bullets.get(key); if (s) return s;
    const [c1, c2] = BCOL[color] || [snap(color), mixHex(snap(color), '#ffffff', .6)].map(snap), ink = { 1: c1, 2: c2, w: '#fcfcfc', k: '#000000' };
    const grids = (SHOT[type] || SHOT.orb).map(rows => {
      const G = grid(rows[0].length, rows.length);
      rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (ink[r[x]]) put(G, x, y, ink[r[x]]); });
      return outline(G);
    });
    const c = grids[0];
    s = { frames: grids.map(paint), fps: 8, px: P, smooth: false, w: c.w * P, h: c.h * P, ox: c.w * P / 2, oy: c.h * P / 2 };
    // drawSprite snaps the origin to the grid, so half-texel centres stay crisp
    s.ox = Math.round(s.ox / P) * P; s.oy = Math.round(s.oy / P) * P;
    bullets.set(key, s); return s;
  };

  // ---------------- explosions: expanding clusters of squares ----------------
  const booms = [];
  const boom = size => {
    if (booms[size]) return booms[size];
    const d = [15, 30, 63][size], N = 10, grids = [], r = rng(31 + size), c = d / 2;
    const puff = Array.from({ length: [7, 11, 17][size] }, (_, i, a) => ({ a: i / [7, 11, 17][size] * TAU + r() * .7, d: .55 + r() * .45, s: .7 + r() * .6 }));
    const block = (G, x, y, s, col) => { s = Math.max(1, Math.round(s)); const x0 = Math.round(x - s / 2), y0 = Math.round(y - s / 2); for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) if (!(s > 2 && (i === 0 || i === s - 1) && (j === 0 || j === s - 1))) put(G, x0 + i, y0 + j, col); };
    // [spread, puff size, core size, colours outer -> inner]
    const F = [[0, 0, .34, ['#f8b800', '#f8d878', '#fcfcfc']], [.22, .25, .46, ['#e45c10', '#f8b800', '#fcfcfc']], [.34, .28, .34, ['#f83800', '#fca044', '#f8d878']],
      [.41, .22, 0, ['#a81000', '#f83800', '#f8b800']], [.44, .14, 0, ['#404040', '#a81000', '#e45c10']], [.45, .07, 0, ['#404040', '#7c7c7c', '#7c7c7c']]];
    for (let f = 0; f < N; f++) {
      const u = f * (F.length - 1) / (N - 1), i0 = Math.floor(u), A = F[i0], Z = F[Math.min(F.length - 1, i0 + 1)], m = u - i0, G = grid(d, d), sp = lerp(A[0], Z[0], m), ps = lerp(A[1], Z[1], m), core = lerp(A[2], Z[2], m), col = F[Math.round(u)][3], turn = f * .09;
      for (let lvl = 0; lvl < 3; lvl++) {
        const k = [1, .66, .34][lvl], shift = lvl * d * .012;
        if (ps) for (const p of puff) block(G, c + Math.cos(p.a + turn) * d * sp * p.d - shift, c + Math.sin(p.a + turn) * d * sp * p.d - shift, d * ps * p.s * k, col[lvl]);
        if (core) { block(G, c, c, d * core * k * 1.1, col[lvl]); block(G, c, c, d * core * k * 1.5 / 1.9, col[lvl]); for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) block(G, c + a * d * core * .4, c + b * d * core * .4, d * core * k * .45, col[lvl]); }
      }
      if (u > 1.2 && u < 4.6) for (let i = 0; i < puff.length; i++) { const p = puff[i], a = p.a + .4, q = d * (.3 + u * .042); block(G, c + Math.cos(a) * q, c + Math.sin(a) * q, size + 1, i & 1 ? '#f8d878' : '#f83800'); }
      grids.push(u < 2.6 ? outline(G) : G);
    }
    const frames = grids.map(paint), dur = [.35, .5, .9][size];
    return booms[size] = { frames, fps: N / dur, px: P, smooth: false, w: d * P, h: d * P, ox: d * P / 2, oy: d * P / 2 };
  };

  // ---------------- live effects, all snapped to the 3px grid ----------------
  const q = v => Math.round(v / P) * P;
  const rc = (g, x, y, w, h) => g.fillRect(q(x), q(y), w, h);
  const light = c => hi(snap(c));
  const spark = (g, x, y, size, color, life, rot) => {
    if (life < .25 && (life * 40 & 1)) return;
    const s = size > 5 && life > .45 ? 2 * P : P;
    g.fillStyle = life > .75 ? '#fcfcfc' : snap(color);
    g.fillRect(Math.round(x / P) * P - (s > P ? P : 0), Math.round(y / P) * P - (s > P ? P : 0), s, s);
  };
  // a fat line of square blocks
  const line = (g, x1, y1, x2, y2, s, step, skip, phase) => {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) / step));
    for (let i = 0; i <= n; i++) { if (skip && ((i + phase) % skip) >= skip / 2) continue; const k = i / n; g.fillRect(q(x1 + (x2 - x1) * k - s / 2), q(y1 + (y2 - y1) * k - s / 2), s, s); }
  };
  const beam = (g, x1, y1, x2, y2, width, color, t) => {
    const c = snap(color), f = Math.floor(t * 16) & 1, W0 = Math.max(P, q(width) + (f ? P : 0));
    const bands = [['#000000', W0 + 2 * P], [c, W0], [hi(c), q(W0 * .62)], ['#fcfcfc', Math.max(P, q(W0 * .28))]];
    const dx = x2 - x1, dy = y2 - y1, vert = Math.abs(dy) >= Math.abs(dx), len = Math.abs(vert ? dy : dx);
    const n = Math.max(1, Math.ceil(len / (2 * P)));
    for (const [col, w] of bands) {
      if (w < P) continue; g.fillStyle = col;
      if (Math.abs(vert ? dx : dy) < 1) { if (vert) rc(g, x1 - w / 2, Math.min(y1, y2), w, q(len)); else rc(g, Math.min(x1, x2), y1 - w / 2, q(len), w); continue; }
      for (let i = 0; i < n; i++) { const k = (i + .5) / n, x = x1 + dx * k, y = y1 + dy * k; if (vert) rc(g, x - w / 2, y - P, w, 2 * P); else rc(g, x - P, y - w / 2, 2 * P, w); }
    }
    // pulses racing down the beam
    g.fillStyle = '#fcfcfc';
    const L = Math.hypot(dx, dy) || 1;
    for (let d = (t * 420) % 48; d < L; d += 48) { const x = x1 + dx * d / L, y = y1 + dy * d / L, w = W0 * .66; if (vert) rc(g, x - w / 2, y, q(w), P); else rc(g, x, y - w / 2, P, q(w)); }
    for (const [x, y] of [[x1, y1]]) { g.fillStyle = f ? '#fcfcfc' : hi(c); const w = q(W0 * 1.3); rc(g, x - w / 2, y - P, w, 2 * P); rc(g, x - P, y - w / 2, 2 * P, w); }
  };
  const bolt = (g, pts, color, t) => {
    const c = snap(color), f = Math.floor(t * 20), pt = [];
    for (let i = 0; i < pts.length; i += 2) {
      pt.push(pts[i], pts[i + 1]);
      if (i + 3 < pts.length) { const h = ((f * 7 + i * 13) % 5 - 2) * P; pt.push((pts[i] + pts[i + 2]) / 2 + h, (pts[i + 1] + pts[i + 3]) / 2 - h * .5); }
    }
    for (const [col, s] of [['#000000', 3 * P], [c, 2 * P], ['#fcfcfc', P]]) { g.fillStyle = col; for (let i = 0; i + 3 < pt.length; i += 2) line(g, pt[i], pt[i + 1], pt[i + 2], pt[i + 3], s, P); }
    g.fillStyle = f & 1 ? '#fcfcfc' : light(color); const x = pt[pt.length - 2], y = pt[pt.length - 1]; rc(g, x - 2 * P, y, 5 * P, P); rc(g, x, y - 2 * P, P, 5 * P);
  };
  const telegraph = (g, x1, y1, x2, y2, width, k) => {
    const flick = Math.floor(k * k * 22) & 1, dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, w = width / 2;
    g.fillStyle = flick ? '#fcfcfc' : '#f83800';
    line(g, x1, y1, x2, y2, k > .6 ? 2 * P : P, P, 8, Math.floor(k * 30));
    g.fillStyle = flick ? '#f8b800' : '#a81000';
    for (const s of [-1, 1]) line(g, x1 + nx * w * s, y1 + ny * w * s, x2 + nx * w * s, y2 + ny * w * s, P, P * 2, k > .6 ? 2 : 4, s > 0 ? 1 : 0);
  };
  const circle = (g, x, y, r, s, gap, test) => {
    const n = Math.max(8, Math.ceil(TAU * r / gap));
    for (let i = 0; i < n; i++) { if (test && !test(i, n)) continue; const a = i / n * TAU; g.fillRect(q(x + Math.cos(a) * r - s / 2), q(y + Math.sin(a) * r - s / 2), s, s); }
  };
  const ring = (g, x, y, r, color, k) => {
    const s = k > .55 ? 2 * P : P;
    g.fillStyle = snap(color); circle(g, x, y, r, s, k > .3 ? s : s * 2.4);
    if (k > .5) { g.fillStyle = '#fcfcfc'; circle(g, x, y, r - s, P, P * 2.5); }
  };
  const flame = (g, x, y, size, t) => {
    const s = Math.floor(t * 20) & 3, f = s & 1, n = Math.max(3, Math.round(size / P) + [0, 2, 1, 3][s]), X = q(x - P), Y = q(y);
    const R = (col, dx, i, w) => { g.fillStyle = col; g.fillRect(X + dx * P, Y + i * P, w * P, P); };
    for (let i = 0; i < n; i++) {
      const k = i / n;
      if (k < .4) { R('#f83800', -1, i, 4); R('#f8d878', 0, i, 2); }
      else if (k < .72) { R('#e45c10', 0, i, 2); }
      else R('#a81000', (i + f) & 1, i, 1);
      if (k < .25) R('#fcfcfc', 0, i, 2);
    }
    R(s & 2 ? '#f8b800' : '#f83800', [-1, 2, 0, 1][s], n + 1 + s, 1);
  };
  const shield = (g, x, y, r, k, t) => {
    const f = Math.floor(t * 12);
    g.fillStyle = k < .35 && f & 1 ? '#f83800' : '#3cbcfc';
    circle(g, x, y, r, P, P, (i, n) => (i + f) % 8 < 2 + k * 5);
    g.fillStyle = '#fcfcfc'; circle(g, x, y, r, P, P, (i, n) => (i - f * 3 + n * 99) % n < 3);
    if (k > .6) { g.fillStyle = '#0000fc'; circle(g, x, y, r - 2 * P, P, 4 * P, i => (i + f) & 1); }
  };

  // ---------------- worlds: black-dominant tile maps ----------------
  const TW = 176, TH = 320; // texels; stretched to 512 x 960 as a 3x grid
  const worlds = new Map();
  const make = () => {
    const c = mkCanvas(TW, TH), g = c.getContext('2d');
    const R = (col, x, y, w = 1, h = 1) => { g.fillStyle = col; y = ((y % TH) + TH) % TH; g.fillRect(x, y, w, h); if (y + h > TH) g.fillRect(x, y - TH, w, h); };
    const stampC = (img, x, y, flip) => {
      y = ((y % TH) + TH) % TH;
      for (const yy of [y, y - TH]) { g.save(); g.translate(x, yy); if (flip) { g.translate(img.width, 0); g.scale(-1, 1); } g.drawImage(img, 0, 0); g.restore(); }
    };
    // an 8x8 tile from string rows with its own three colours
    const tile = (rows, cols, x, y) => { for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) { const v = cols[rows[j][i]]; if (v) R(v, x + i, y + j); } };
    return { c, g, R, stampC, tile };
  };
  const propCache = new Map();
  // scenery sprite in three flat dark tones, picked by part brightness
  const prop = (name, tones, T) => {
    const key = name + tones.join() + T; let p = propCache.get(key);
    if (!p) {
      const m = MODELS[name], lum = c => { const v = hexRgb(c); return v[0] * .3 + v[1] * .6 + v[2] * .1; };
      const ls = m.parts.map(q => lum(m.pal[q.c])), mn = Math.min(...ls), mx = Math.max(...ls);
      const r = raster(m, T, { col: q => tones[q.c === 'g' ? 2 : mx === mn ? 1 : Math.min(2, Math.floor((lum(m.pal[q.c]) - mn) / (mx - mn) * 2.99))] });
      // flatten the automatic highlight and shadow back into the three tones
      r.G.a = r.G.a.map(c => !c ? c : tones.includes(c) ? c : lum(c) > lum(tones[1]) ? tones[2] : tones[0]);
      propCache.set(key, p = paint(outline(r.G)));
    }
    return p;
  };
  const scatter = (W0, names, tones, n, seed, T = 4, sides) => {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const s = prop(names[i % names.length], tones, T * (r() < .3 ? .8 : 1));
      const x = sides ? (i & 1 ? r() * 34 : TW - 34 - r() * 34) : r() * (TW - s.width);
      W0.stampC(s, Math.round(x), Math.round((i + r() * .6) * TH / n), r() < .5);
    }
  };
  const speckle = (W0, r, n, cols, s = 1) => { for (let i = 0; i < n; i++) W0.R(cols[i % cols.length], r() * TW | 0, r() * TH | 0, s, 1); };
  const PLATE = ['11111110', '12222220', '12322320', '12222220', '12222220', '12322320', '12222220', '00000000'];
  const GRATE = ['11111110', '10202020', '10202020', '11111110', '10202020', '10202020', '11111110', '00000000'];
  const BRICK = ['11110111', '12220122', '12220122', '00000000', '01111111', '01222222', '01222222', '00000000'];
  const ICE = ['33333332', '31111112', '31311112', '31111112', '31111112', '31111132', '31111112', '22222222'];
  const BUILD = {
    scrapyard(w, r, names) {
      w.R('#000000', 0, 0, TW, TH);
      // patches of riveted deck plating
      for (let k = 0; k < 26; k++) {
        const x = (r() * 21 | 0) * 8, y = (r() * 40 | 0) * 8, a = 2 + r() * 4 | 0, b = 1 + r() * 4 | 0, cols = k % 3 ? { 0: '#000000', 1: '#401c00', 2: '#202020', 3: '#503000' } : { 0: '#000000', 1: '#202020', 2: '#000000', 3: '#404040' };
        for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) if (r() > .14) w.tile(PLATE, cols, x + i * 8, y + j * 8);
      }
      speckle(w, r, 300, ['#404040', '#503000', '#202020'], 1); speckle(w, r, 50, ['#404040'], 2);
      scatter(w, names, ['#401c00', '#503000', '#404040'], 11, 3);
    },
    harbour(w, r, names) {
      w.R('#001858', 0, 0, TW, TH);
      const wave = ['..11....', '.1..1...', '1....111'];
      for (let y = 0; y < TH; y += 16) for (let x = 0; x < TW; x += 16) { const a = x + (y % 32 ? 8 : 0) + (r() * 4 | 0); if (r() < .85) w.tile(wave, { 1: r() < .2 ? '#0058f8' : '#00237c' }, a, y + (r() * 6 | 0)); }
      // wooden piers down both banks, on posts
      for (const [x0, flip] of [[0, 0], [TW - 24, 1]]) {
        let wide = 3;
        for (let y = 0; y < TH; y += 8) {
          if (y % 40 === 0) wide = 1 + (r() * 3 | 0);
          const x = flip ? TW - wide * 8 - 5 : 5;
          w.R('#000000', x - 1, y, wide * 8 + 2, 8);
          for (let i = 0; i < wide; i++) w.tile(['1111111.', '2222222.', '2222322.', '........', '1111111.', '2322222.', '2222222.', '........'], { 1: '#503000', 2: '#401c00', 3: '#000000' }, x + i * 8, y);
          if (y % 24 === 0) { const px = flip ? x - 3 : x + wide * 8; w.R('#000000', px - 1, y, 5, 6); w.R('#404040', px, y + 1, 3, 4); w.R('#7c7c7c', px, y + 1, 2, 1); }
        }
      }
      scatter(w, ['prop_buoy'], ['#5c0000', '#a81000', '#bcbcbc'], 4, 9, 4.5);
      scatter(w, ['prop_container', 'prop_crates'], ['#202020', '#404040', '#7c7c7c'], 5, 12, 4.5, true);
    },
    canyon(w, r, names) {
      w.R('#000000', 0, 0, TW, TH);
      speckle(w, r, 700, ['#401c00', '#5c0000', '#401c00']);
      for (let i = 0; i < 40; i++) { const x = 40 + r() * 90 | 0, y = r() * TH | 0; w.R('#401c00', x, y, 7, 1); w.R('#401c00', x + 2, y + 1, 7, 1); }
      // brick cliffs: width steps every few rows, loops because the walk returns to where it began
      for (const side of [0, 1]) {
        const ws = []; for (let j = 0; j < 40; j += 4) ws.push(2 + (r() * 4 | 0));
        for (let j = 0; j < 40; j++) {
          const n = ws[j / 4 | 0];
          for (let i = 0; i < n; i++) w.tile(BRICK, { 0: '#000000', 1: i === n - 1 ? '#881400' : '#5c0000', 2: i === n - 1 ? '#5c0000' : '#401c00' }, side ? TW - 8 - i * 8 : i * 8, j * 8);
          const ex = side ? TW - n * 8 - 3 : n * 8; w.R('#202020', ex, j * 8, 3, 8);
        }
      }
      scatter(w, ['prop_rock'], ['#401c00', '#503000', '#881400'], 6, 5, 4.5);
      scatter(w, ['prop_cactus'], ['#003a00', '#005800', '#007800'], 6, 8, 3.2);
    },
    forest(w, r, names) {
      w.R('#000000', 0, 0, TW, TH);
      speckle(w, r, 600, ['#003a00', '#003c30']);
      // a stream winding down the middle
      for (let y = 0; y < TH; y += 4) { const x = 88 + Math.round(Math.sin(y / TH * TAU * 2) * 34 / 4) * 4; w.R('#001858', x - 10, y, 22, 4); w.R('#004058', x - 12, y, 2, 4); w.R('#004058', x + 12, y, 2, 4); if (y % 20 === 0) w.R('#0058f8', x - 5 + (r() * 8 | 0), y + 1, 4, 1); }
      // round canopies, lit from the top left
      const disc = (cx, cy, rad, col) => { for (let y = -rad; y <= rad; y++) { const s = Math.floor(Math.sqrt(rad * rad - y * y) + .5); w.R(col, cx - s, cy + y, s * 2 + 1, 1); } };
      for (let i = 0; i < 70; i++) {
        const left = i % 2, x = Math.round(left ? r() * 46 - 4 : TW - 42 + r() * 46), y = Math.round(i * TH / 70 + r() * 6), rad = 8 + r() * 5 | 0;
        disc(x, y, rad + 1, '#000000'); disc(x, y, rad, '#003c30'); disc(x - 2, y - 2, rad - 4, '#003a00');
        for (let k = 0; k < 9; k++) w.R('#005800', x - 5 + (r() * 7 | 0), y - 6 + (r() * 7 | 0), 2, 1);
      }
      scatter(w, ['prop_fern'], ['#003a00', '#005800', '#007800'], 9, 4, 3.4);
      for (let i = 0; i < 16; i++) { const x = r() * TW | 0, y = r() * TH | 0; w.R('#940084', x - 1, y, 3, 1); w.R('#940084', x, y - 1, 1, 3); w.R('#ac7c00', x, y); }
    },
    ice(w, r, names) {
      w.R('#000000', 0, 0, TW, TH);
      speckle(w, r, 500, ['#00237c', '#404040']);
      for (let k = 0; k < 12; k++) { // ragged snow drifts, one sparse grey
        const cx = r() * TW | 0, cy = k * TH / 12 | 0;
        for (let y = -4; y <= 4; y++) { const h = 16 - y * y + (r() * 14 | 0); for (let x = -h; x <= h; x++) if (!((x + y * 2) & 3)) w.R('#404040', cx + x + y * 3, cy + y); }
        w.R('#7c7c7c', cx - 8, cy - 4, 12, 1);
      }
      for (let k = 0; k < 22; k++) {
        const x = (r() * 21 | 0) * 8, y = (r() * 40 | 0) * 8, a = 1 + r() * 4 | 0, b = 1 + r() * 3 | 0;
        for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) w.tile(ICE, { 1: '#00237c', 2: '#000000', 3: k % 3 ? '#004058' : '#0058f8' }, x + i * 8, y + j * 8);
        for (let i = 0; i < a * 8; i++) if (r() < .7) w.R('#7c7c7c', x + i, y - 1, 1, 1 + (r() * 2 | 0));
      }
      scatter(w, names, ['#004058', '#0058f8', '#7c7c7c'], 8, 6, 4.2);
    },
    foundry(w, r, names) {
      w.R('#000000', 0, 0, TW, TH);
      speckle(w, r, 600, ['#202020', '#401c00']);
      for (let k = 0; k < 16; k++) { const x = (r() * 20 | 0) * 8, y = (r() * 40 | 0) * 8; for (let j = 0; j < 2 + (k & 1); j++) for (let i = 0; i < 2 + (k % 3); i++) w.tile(GRATE, { 0: '#000000', 1: '#404040', 2: '#202020' }, x + i * 8, y + j * 8); }
      // lava cracks: stepped walks with a dim halo and a hot middle
      for (let k = 0; k < 7; k++) {
        let x = 16 + r() * 144 | 0, y = k * TH / 7 | 0; const path = [];
        for (let i = 0; i < 16; i++) { const nx = clamp(x + (r() * 14 - 7 | 0), 4, TW - 5), ny = y + 2 + (r() * 4 | 0); path.push([x, y, nx, ny]); x = nx; y = ny; }
        for (const [s, col] of [[5, '#5c0000'], [3, '#a81000'], [1, '#e45c10']]) for (const [a, b, c, d] of path) {
          const n = Math.max(Math.abs(c - a), Math.abs(d - b), 1);
          for (let i = 0; i <= n; i++) w.R(col, Math.round(lerp(a, c, i / n)) - (s >> 1), Math.round(lerp(b, d, i / n)) - (s >> 1), s, s);
        }
      }
      scatter(w, names, ['#202020', '#404040', '#881400'], 8, 2, 4.2, true);
    },
    clouds(w, r, names) {
      w.R('#001858', 0, 0, TW, TH);
      const cloud = (cx, cy, s, body, rim, shade) => {
        const blobs = [[0, 0, 11], [-12, 4, 8], [12, 4, 8], [-22, 8, 5], [21, 8, 5], [4, -5, 8]];
        const fill = (dx, dy, col, shrink) => { for (const [bx, by, br] of blobs) { const R0 = Math.round(br * s) - shrink; if (R0 < 1) continue; for (let y = -R0; y <= R0; y++) { const yy = Math.round(by * s) + y; if (yy > 9 * s) continue; const h = Math.floor(Math.sqrt(R0 * R0 - y * y) + .5); w.R(col, cx + Math.round(bx * s) - h + dx, cy + yy + dy, h * 2 + 1, 1); } } };
        fill(0, 0, rim, 0); fill(1, 2, body, 0); fill(2, 4, shade, 3);
      };
      for (let i = 0; i < 13; i++) cloud(Math.round(r() * TW), Math.round(i * TH / 13 + r() * 10), .6 + r() * .9, '#00237c', '#0000bc', '#00237c');
      for (let y = 0; y < TH; y += 8) if (r() < .5) w.R('#00237c', r() * TW | 0, y, 10 + (r() * 30 | 0), 1);
      scatter(w, ['prop_tower'], ['#404040', '#7c7c7c', '#ac7c00'], 5, 7, 3.4);
    },
    orbit(w, r, names) {
      w.R('#000000', 0, 0, TW, TH);
      speckle(w, r, 260, ['#404040', '#404040', '#7c7c7c', '#00237c', '#2c0078']);
      for (let i = 0; i < 14; i++) { const x = r() * TW | 0, y = r() * TH | 0; w.R('#7c7c7c', x - 1, y, 3, 1); w.R('#7c7c7c', x, y - 1, 1, 3); w.R('#bcbcbc', x, y); }
      // a banded planet with a ring
      const cx = 126, cy = 120, R0 = 44;
      for (let y = -R0; y <= R0; y++) {
        const h = Math.floor(Math.sqrt(R0 * R0 - y * y) + .5);
        for (let x = -h; x <= h; x++) {
          const lit = -(x * .7 + y * .7) / R0, band = ((y + Math.round(Math.sin(x / 9) * 3) + 100) / 9 | 0) % 2, d = (x + y) & 1;
          const col = lit > .35 || (lit > .15 && d) ? (band ? '#940084' : '#4428bc') : lit > -.25 || (lit > -.45 && d) ? (band ? '#510040' : '#2c0078') : '#000000';
          w.R(col, cx + x, cy + y);
        }
      }
      for (let a = 0; a < 400; a++) { const u = a / 400 * TAU, x = Math.round(cx + Math.cos(u) * 66), y = Math.round(cy + Math.sin(u) * 13 + Math.cos(u) * 12); if (Math.sin(u) > 0 || Math.hypot(x - cx, y - cy) > R0) { w.R('#404040', x, y, 2, 1); if (a % 3) w.R('#4428bc', x, y + 2, 2, 1); } }
      scatter(w, names, ['#202020', '#404040', '#7c7c7c'], 7, 11, 4);
    },
    hive(w, r, names) {
      w.R('#000000', 0, 0, TW, TH);
      // honeycomb: hexagon walls on a 16 x 20 lattice (both divide the loop)
      const hex = (x, y, col, fill) => {
        if (fill) for (let j = 1; j < 14; j++) { const k = j < 4 ? 8 - j * 2 : j > 10 ? (j - 10) * 2 : 1; w.R(fill, x + k, y + j, 16 - k * 2, 1); }
        for (let j = 4; j <= 10; j++) { w.R(col, x, y + j); w.R(col, x + 15, y + j); }
        for (let i = 0; i < 8; i += 2) { const j = 3 - (i >> 1); w.R(col, x + i, y + j, 2, 1); w.R(col, x + 14 - i, y + j, 2, 1); w.R(col, x + i, y + 14 - j, 2, 1); w.R(col, x + 14 - i, y + 14 - j, 2, 1); }
      };
      for (let row = 0; row * 16 < TH; row++) for (let i = -1; i < 12; i++) {
        const k = r(); hex(i * 16 + (row & 1) * 8, row * 16, k < .25 ? '#503000' : '#401c00', k < .07 ? '#510040' : k > .93 ? '#401c00' : null);
        if (k > .96) w.R('#881400', i * 16 + (row & 1) * 8 + 5, row * 16 + 4, 3, 2);
      }
      scatter(w, ['prop_egg'], ['#510040', '#940084', '#007800'], 8, 14, 3.6, true);
      scatter(w, ['prop_cell'], ['#401c00', '#503000', '#ac7c00'], 4, 15, 4.5);
    },
    core(w, r, names) {
      w.R('#000000', 0, 0, TW, TH);
      for (let y = 0; y < TH; y += 16) for (let x = 0; x < TW; x += 2) w.R('#00237c', x, y);
      for (let x = 0; x < TW; x += 16) for (let y = 0; y < TH; y += 2) w.R('#00237c', x, y);
      // circuit traces with solder pads
      for (let k = 0; k < 38; k++) {
        let x = (r() * 22 | 0) * 8 + 4, y = (r() * 40 | 0) * 8 + 4; const col = k % 4 === 0 ? '#2c0078' : '#0000bc';
        const pad = () => { w.R(col, x - 2, y - 2, 5, 5); w.R('#000000', x - 1, y - 1, 3, 3); };
        pad();
        for (let s = 0; s < 3; s++) {
          const len = (1 + r() * 4 | 0) * 8;
          if (s & 1) { const d = r() < .5 ? -1 : 1; for (let i = 1; i <= len; i++) w.R(col, x + i * d, y, 2, 2); x += len * d; } else { w.R(col, x, y, 2, len); y += len; }
        }
        pad();
      }
      scatter(w, ['prop_chip'], ['#00237c', '#0000bc', '#008888'], 6, 16, 3.6, true);
      scatter(w, ['prop_node'], ['#2c0078', '#4428bc', '#940084'], 5, 17, 4);
    }
  };
  // sparse near layer
  const OVER = {
    scrapyard(w, r) { for (let i = 0; i < 3; i++) { const y = i * 107 + 20, x = i & 1 ? TW - 30 : 0; w.R('#000000', x, y - 1, 30, 9); for (let k = 0; k < 30; k += 8) { w.tile(['11111111', '.1....1.', '..1..1..', '...11...', '...11...', '..1..1..', '11111111'], { 1: '#404040' }, x + k, y); } } },
    harbour: null, canyon: null, forest: null,
    ice(w, r) { speckle(w, r, 40, ['#7c7c7c']); },
    foundry: null,
    clouds(w, r) { for (let i = 0; i < 4; i++) { const cx = r() * TW | 0, cy = i * 80 + 30; for (let y = -7; y <= 7; y++) { const h = 24 - y * y / 2.4 | 0; for (let x = -h; x < h; x++) if (((x + y) & 1) && (y & 1)) w.R('#3cbcfc', cx + x, cy + y); } } },
    orbit(w, r) { for (let i = 0; i < 28; i++) { const x = r() * TW | 0, y = r() * TH | 0; w.R('#7c7c7c', x, y, 1, i % 4 ? 1 : 3); } },
    hive: null, core: null
  };
  const up = c => { const o = mkCanvas(512, 960), g = o.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, TW * P, TH * P); return o; };
  const world = i => {
    let v = worlds.get(i); if (v) return v;
    const T = THEMES[i], w = make(); BUILD[T.id](w, rng(101 + i * 7), T.props);
    let over = null; if (OVER[T.id]) { const o = make(); OVER[T.id](o, rng(7 + i)); over = up(o.c); }
    v = { base: up(w.c), over, light: false }; worlds.set(i, v); return v;
  };
  // [count, speed x, speed y, colours, streak length in texels]
  const WEATHER = {
    scrapyard: [18, 8, 34, ['#7c7c7c', '#ac7c00'], 1], harbour: [30, -40, 300, ['#3cbcfc', '#6888fc'], 3], canyon: [32, 190, 46, ['#881400', '#ac7c00'], 2], forest: [16, 10, -14, ['#b8f818', '#58d854'], 1],
    ice: [40, -22, 70, ['#fcfcfc', '#bcbcbc'], 1], foundry: [30, 6, -90, ['#f8b800', '#f83800'], 1], clouds: [12, 14, 420, ['#a4e4fc'], 5], orbit: [22, 0, 190, ['#bcbcbc', '#6888fc'], 2], hive: [22, 7, -22, ['#b8f818', '#ac7c00'], 1], core: [20, 0, 160, ['#00fcfc', '#f878f8'], 3]
  };
  const wxSeeds = (() => { const r = rng(99); return Array.from({ length: 160 }, () => r()); })();
  const weather = (g, i, t) => {
    life(g, i, t);
    const w = WEATHER[THEMES[i].id], [n, vx, vy, cols, len] = w;
    for (let k = 0; k < n; k++) {
      const a = wxSeeds[k * 4], b = wxSeeds[k * 4 + 1], sp = .6 + wxSeeds[k * 4 + 2] * .8;
      if (wxSeeds[k * 4 + 3] < .25 && (Math.floor(t * 6 + k) & 1)) continue;
      const x = ((a * 480 + vx * sp * t + Math.sin(t * 2 + k) * 6) % 480 + 480) % 480, y = ((b * 750 + vy * sp * t) % 750 + 750) % 750 - 15;
      g.fillStyle = cols[k % cols.length];
      g.fillRect(q(x), q(y), vx > 100 ? len * P : P, vx > 100 ? P : len * P);
    }
  };

  // ---------------- attacks ----------------
  const charge = (g, x, y, r, color, k, t) => {
    const c = snap(color), f = Math.floor(t * 16), R0 = r * 2.4 + 12;
    // corner brackets snapping shut round the muzzle
    const b = q(r * (2.5 - 1.4 * k)) + P, L = 3 * P;
    for (const [col, o] of [['#000000', P], [f & 2 ? '#fcfcfc' : c, 0]]) { g.fillStyle = col; for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const X = q(x) + sx * b + o, Y = q(y) + sy * b + o; g.fillRect(sx < 0 ? X : X - L + P, Y, L, P); g.fillRect(X, sy < 0 ? Y : Y - L + P, P, L); } }
    // sparks closing in, more of them and faster as it fills
    const n = 8 + Math.round(8 * k);
    for (let i = 0; i < n; i++) {
      const u = (t * (1.4 + k) + i * .618) % 1, a = (i % 8) * TAU / 8 + (i >> 3) * .39, d = R0 * (1 - u) + 4, X = q(x + Math.cos(a) * d), Y = q(y + Math.sin(a) * d), s = u > .6 ? P : 2 * P;
      if ((f + i) % 5 === 0) continue;
      g.fillStyle = '#000000'; g.fillRect(X + P, Y + P, s, s); g.fillStyle = (f + i) & 1 ? '#fcfcfc' : c; g.fillRect(X, Y, s, s);
    }
    // the ball, growing in whole pixels
    const h = Math.max(1, Math.round((r * (.2 + .75 * k)) / P)) + (f & 1);
    const diamond = (col, m) => { g.fillStyle = col; for (let j = -m; j <= m; j++) { const w = m - Math.abs(j) + (m > 2 ? 1 : 0); g.fillRect(q(x) - Math.min(w, m) * P, q(y) + j * P, (Math.min(w, m) * 2 + 1) * P, P); } };
    diamond('#000000', h + 1); diamond(c, h); diamond(hi(c), Math.max(0, h - 1)); diamond('#fcfcfc', Math.max(0, h - 3));
    if (k > .55) { g.fillStyle = f & 1 ? '#fcfcfc' : c; const l = q(r * 1.5 * k); for (const s of [-1, 1]) { rc(g, x + s * (h + 3) * P, y, l, P); rc(g, x, y + s * (h + 3) * P, P, l); if (s < 0) { rc(g, x - (h + 3) * P - l, y, l, P); rc(g, x, y - (h + 3) * P - l, P, l); } } }
  };
  const inMark = (m, x, y, k = 1) => {
    if (m.shape === 'circle') return (x - m.x) ** 2 + (y - m.y) ** 2 <= (m.r * k) ** 2;
    if (m.shape === 'cone') { const dx = x - m.x, dy = y - m.y; if (dx * dx + dy * dy > (m.r * k) ** 2) return false; let a = Math.atan2(dy, dx) - m.ang; a = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(a) <= m.spread / 2; }
    const ux = m.x2 - m.x1, uy = m.y2 - m.y1, l = Math.hypot(ux, uy) || 1, dx = x - m.x1, dy = y - m.y1, s = (dx * ux + dy * uy) / l, p = (dx * uy - dy * ux) / l; return s >= 0 && s <= l * k && Math.abs(p) <= m.w / 2;
  };
  const markBox = m => m.shape === 'circle' ? [m.x - m.r, m.y - m.r, m.x + m.r, m.y + m.r] : m.shape === 'cone' ? [m.x - m.r, m.y - m.r, m.x + m.r, m.y + m.r] : [Math.min(m.x1, m.x2) - m.w / 2, Math.min(m.y1, m.y2) - m.w / 2, Math.max(m.x1, m.x2) + m.w / 2, Math.max(m.y1, m.y2) + m.w / 2];
  const markMid = m => m.shape === 'circle' ? [m.x, m.y] : m.shape === 'cone' ? [m.x + Math.cos(m.ang) * m.r * .6, m.y + Math.sin(m.ang) * m.r * .6] : [(m.x1 + m.x2) / 2, (m.y1 + m.y2) / 2];
  const BANG = ['...kkk...', '..kYYYk..', '..kYYYk..', '..kYYYk..', '..kYYYk..', '...kYk...', '...kYk...', '....k....', '...kkk...', '..kYYYk..', '...kkk...'];
  const bangs = new Map();
  const bang = col => { let c = bangs.get(col); if (!c) { const G = grid(BANG[0].length, BANG.length); BANG.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') put(G, x, y, r[x] === 'k' ? '#000000' : col); }); bangs.set(col, c = paint(outline(G, '#fcfcfc'))); } return c; };
  const danger = (g, m, k, t, hit) => {
    const S = 4 * P, [x0, y0, x1, y1] = markBox(m), f = Math.floor(t * (4 + 14 * k * k)) & 1;
    const i0 = Math.max(0, Math.floor(x0 / S)), i1 = Math.min(Math.ceil(W / S), Math.ceil(x1 / S)), j0 = Math.max(0, Math.floor(y0 / S)), j1 = Math.min(Math.ceil(H / S), Math.ceil(y1 / S)), nx = i1 - i0 + 2, ny = j1 - j0 + 2;
    const inside = new Uint8Array(nx * ny); for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) inside[j * nx + i] = inMark(m, (i0 + i - 1) * S + S / 2, (j0 + j - 1) * S + S / 2) ? 1 : 0;
    const edge = [], fill = [], done = [];
    for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const n = j * nx + i; if (!inside[n]) continue; const X = (i0 + i - 1) * S, Y = (j0 + j - 1) * S;
      if (!(inside[n - 1] && inside[n + 1] && inside[n - nx] && inside[n + nx])) edge.push(X, Y, (i0 + i + j0 + j) & 1);
      else if (((i0 + i + j0 + j) & 1) === f) (inMark(m, X + S / 2, Y + S / 2, k) ? done : fill).push(X, Y);
    }
    const blocks = (l, size, off, col) => { g.fillStyle = col; g.beginPath(); for (let n = 0; n < l.length; n += 2) g.rect(l[n] + off, l[n + 1] + off, size, size); g.fill(); };
    if (hit) { blocks(fill, S, 0, 'rgba(252,252,252,.8)'); blocks(done, S, 0, 'rgba(252,252,252,.8)'); }
    else { blocks(fill, 2 * P, P, 'rgba(248,56,0,.6)'); blocks(done, 3 * P, 0, `rgba(248,56,0,${.5 + .3 * k})`); }
    // border of solid blocks, alternate ones flashing
    const sets = [[], []]; for (let n = 0; n < edge.length; n += 3) sets[edge[n + 2] ^ f].push(edge[n], edge[n + 1]);
    for (const l of sets) blocks(l, S, P, '#000000');
    blocks(sets[0], 3 * P, 0, hit ? '#fcfcfc' : '#f83800'); blocks(sets[1], 3 * P, 0, hit ? '#f8b800' : k > .6 ? '#fcfcfc' : '#f8b800');
    // the warning sign
    const c = bang(hit ? '#f83800' : f ? '#f8b800' : '#f83800'), [mx, my] = markMid(m), z = P * (k > .35 || hit ? 2 : 1);
    g.imageSmoothingEnabled = false; g.drawImage(c, q(clamp(mx, 24, W - 24) - c.width * z / 2), q(clamp(my, 30, H - 30) - c.height * z / 2), c.width * z, c.height * z);
    if (hit) { g.fillStyle = '#fcfcfc'; const r = Math.min(m.r || m.w || 60, 90); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; for (let d = r * .65; d < r * 1.2; d += 2 * P) rc(g, mx + Math.cos(a) * d - P, my + Math.sin(a) * d - P, 2 * P, 2 * P); } }
  };

  // ---------------- things that move on the ground: little pixel sprites on the scrolling map ----------------
  const films = new Map();
  // film(key, [rows, rows...], colours) -> one canvas per frame, one canvas pixel per art pixel
  const film = (key, frames, cols) => { let v = films.get(key); if (!v) films.set(key, v = frames.map(rows => { const G = grid(Math.max(...rows.map(r => r.length)), rows.length); rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (cols[r[x]]) put(G, x, y, cols[r[x]]); }); return paint(G); })); return v; };
  const FILM = {
    lamp: (on = '#f83800', lit = '#f8d878') => film('lamp' + on, [['.....', '.kkk.', 'kOWOk', 'kOOOk', '.kkk.', '..G..', '..G..', '.GGG.'], ['.....', '.kkk.', 'kDDDk', 'kDDDk', '.kkk.', '..G..', '..G..', '.GGG.'], ['o.o.o', '.kkk.', 'kWWWk', 'oWWWo', '.kkk.', 'o.G.o', '..G..', '.GGG.']], { k: '#000000', O: on, W: lit, D: '#404040', G: '#7c7c7c', o: on }),
    fan: () => film('fan', [0, 1, 2, 3].map(f => Array.from({ length: 13 }, (_, y) => Array.from({ length: 13 }, (_, x) => { const X = x - 6, Y = y - 6, d = Math.hypot(X, Y); if (d > 6.4) return '.'; if (d > 5.2) return 'G'; if (d < 1.4) return 'W'; const a = ((Math.atan2(Y, X) / TAU * 4 + f / 4) % 1 + 1) % 1; return a < .45 ? 'L' : 'k'; }).join(''))), { k: '#000000', G: '#404040', L: '#7c7c7c', W: '#f8b800' }),
    spark: () => film('spark', [['....W....', '....Y....', '..Y.W.Y..', '...YWY...', 'WYWWWWWYW', '...YWY...', '..Y.W.Y..', '....Y....', '....W....'], ['.Y.....Y.', '.........', '...W.W...', '....W....', '...W.W...', '.........', '.Y.....Y.', '.........', '.........'], ['.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........']], { W: '#fcfcfc', Y: '#f8b800' }),
    rat: () => film('rat', [['......GG.', '.GGGGGGRG', 'GGGGGGGGG', 'G.G...G.G'], ['......GG.', 'GGGGGGGRG', '.GGGGGGGG', '..G.G.G..']], { G: '#7c7c7c', R: '#f83800' }),
    wave: () => film('wave', [['..bb......', '.b..b.....', 'b....bbb..', '..........'], ['..........', '.....bb...', '....b..b..', 'bbbb....bb']], { b: '#3cbcfc' }),
    fish: () => film('fish', [['...OO...', '..OOOO..', 'o.OOkO..', 'ooOOOO..', 'o.OOOO..', '...OO...'], ['.....W..', 'W.......', '..W..W..', '.WW.WW..', 'WWWWWWWW', '........']], { O: '#e45c10', o: '#fca044', k: '#000000', W: '#a4e4fc' }),
    duck: () => film('duck', [['....YY..', '...YYkY.', '...YYYOO', 'Y..YYY..', 'YYYYYYY.', '.YYYYY..', 'bbbbbbbb'], ['....YY..', '...YYkY.', '...YYYOO', 'Y..YYY..', 'YYYYYYY.', '.YYYYY..', '.bbbbbb.']], { Y: '#f8b800', k: '#000000', O: '#e45c10', b: '#3cbcfc' }),
    weed: () => film('weed', [['...yy.y..', '.y..yy.y.', 'yy.y..y.y', '.y.yy.yy.', 'y.y..y..y', '.yy.yy.y.', 'y..y..y.y', '.y.yy.y..', '..y..y...'], ['..y.yy...', '.yy.y..y.', 'y..yy.yy.', 'yy.y..y.y', '.y.yy.y.y', 'y..y.yy..', '.yy..y.yy', '..y.yy.y.', '...y..y..']], { y: '#ac7c00' }),
    fire: () => film('fire', [['...R....', '..RR..R.', '..RYR...', '.RYYRR..', '.RYWYR..', 'RYWWYYR.', '.nnnnnn.', 'n..nn..n'], ['....R...', '.R.RR...', '...RYR..', '..RRYYR.', '..RYWYR.', '.RYYWWYR', '.nnnnnn.', 'n..nn..n'], ['........', '...RR...', '..RYR.R.', '.RRYYR..', 'RRYWYRR.', '.RYWWYR.', '.nnnnnn.', 'n..nn..n']], { R: '#f83800', Y: '#f8b800', W: '#fcfcfc', n: '#881400' }),
    vulture: () => film('vulture', [['kk.........kk', '.kkk.....kkk.', '..kkkk.kkkk..', '....kkkkk....', '.....kRk.....', '......k......'], ['.............', '.............', 'kkkkkk.kkkkkk', '..kkkkkkkkk..', '.....kRk.....', '......k......']], { k: '#7c7c7c', R: '#f83800' }),
    bird: () => film('bird', [['W.......W', 'WW.....WW', '.WWW.WWW.', '...WWW...', '....Y....'], ['.........', '.........', '...WWW...', 'WWWWWWWWW', 'W...Y...W']], { W: '#fcfcfc', Y: '#f8b800' }),
    fly: () => film('fly', [['.J.', 'JWJ', '.J.'], ['...', '.J.', '...'], ['...', '...', '...']], { J: '#b8f818', W: '#fcfcfc' }),
    flower: () => film('flower', [['.pp.pp.', 'ppYpYpp', '.pp.pp.', '..E.E..', '.EE.E..', '...EEE.', '...E...'], ['pp.pp..', 'pYpYpp.', 'pp.pp..', '.E.E...', '.E.EE..', '..EEE..', '...E...']], { p: '#f85898', Y: '#f8b800', E: '#00a800' }),
    penguin: () => film('penguin', [['..kkkk..', '.kWkkWk.', '.kkOOkk.', 'kkWWWWkk', 'k.WWWW.k', '..WWWW..', '..kWWk..', '.OO..O..'], ['..kkkk..', '.kWkkWk.', '.kkOOkk.', '.kWWWWk.', 'kkWWWWkk', 'k.WWWW.k', '..kWWk..', '..O..OO.']], { k: '#4428bc', W: '#fcfcfc', O: '#e45c10' }),
    twinkle: () => film('twinkle', [['.....', '.....', '..W..', '.....', '.....'], ['.....', '..b..', '.bWb.', '..b..', '.....'], ['..b..', '..W..', 'bWWWb', '..W..', '..b..']], { W: '#fcfcfc', b: '#3cbcfc' }),
    bubble: () => film('bubble', [['......', '......', '..YY..', '..YY..', '......', '......'], ['......', '.RYYR.', '.YWYY.', '.YYYY.', '.RYYR.', '......'], ['.YYYY.', 'YW..RY', 'Y....Y', 'Y....Y', 'YR..RY', '.YYYY.'], ['Y.RR.Y', '......', 'R....R', 'R....R', '......', 'Y.RR.Y']], { Y: '#f8b800', W: '#fcfcfc', R: '#f83800' }),
    smoke: () => film('smoke', [['.....', '.GG..', 'GLLG.', '.GG..', '.....'], ['..GG.', '.GLLG', 'GLLGG', '.GGG.', '.....'], ['.G..G', 'G.GG.', '.G..G', 'G.G..', '.G.G.'], ['G....', '...G.', '.....', 'G....', '...G.']], { G: '#404040', L: '#7c7c7c' }),
    cloud: () => film('cloud', [['.........LLLL...........', '.......LLWWWWLL.........', '...LLL.LWWWWWWWL.LLL....', '..LWWWLWWWWWWWWWLWWWL...', '.LWWWWWWWWWWWWWWWWWWWLL.', 'LWWWWWWWWWWWWWWWWWWWWWWL', '.bbbbbbbbbbbbbbbbbbbbbb.', '...bb..bbbbbbbb..bbb....']], { W: '#a4e4fc', L: '#fcfcfc', b: '#6888fc' }),
    flag: () => film('flag', [0, 1, 2].map(f => Array.from({ length: 16 }, (_, y) => Array.from({ length: 12 }, (_, x) => { if (x === 0) return y ? 'L' : 'Y'; const o = [0, 1, 0, -1][(Math.floor((x - 1) / 3) + f) % 4] + 1; return y >= o && y < o + 6 ? (y - o === 2 || y - o === 3 ? 'Y' : 'R') : '.'; }).join(''))), { L: '#bcbcbc', Y: '#f8b800', R: '#f83800' }),
    sat: () => film('sat', [['BB.BB...BB.BB', 'BB.BB.L.BB.BB', 'BBbBBLWLBBbBB', 'BB.BB.L.BB.BB', 'BB.BB.R.BB.BB'], ['BB.BB...BB.BB', 'bB.Bb.L.bB.Bb', 'BBbBBLWLBBbBB', 'Bb.bB.L.Bb.bB', 'BB.BB.k.BB.BB']], { B: '#0058f8', b: '#3cbcfc', L: '#bcbcbc', W: '#fcfcfc', R: '#f83800', k: '#000000' }),
    larva: () => film('larva', [['...GGG.GGG.....', 'JJJJGJJJGJJJGG.', 'JJJGJJJGJJJGGkG', '.GG.GGG.GGG.GG.'], ['...............', '...JJGGJJGG....', 'JJJJGJJJGJJJGGk', 'GGGGGGGGGGGGGG.']], { J: '#d8f878', G: '#00a800', k: '#000000' }),
    pod: () => film('pod', [['...MMM...', '.MMmmMM..', '.MmJJmM..', 'MmJWJJmM.', 'MmJJJJmM.', 'MMmJJmMM.', '.MMmmMM..', '..MMMM...'], ['...MMM...', '.MMMMMM..', '.MMmmMM..', 'MMmJJmMM.', 'MMmJJmMM.', 'MMMmmMMM.', '.MMMMMM..', '..MMMM...'], ['...mmm...', '.mmJJmm..', '.mJWWJm..', 'mJWWWWJm.', 'mJWWWWJm.', 'mmJWWJmm.', '.mmJJmm..', '..mmmm...']], { M: '#940084', m: '#d800cc', J: '#b8f818', W: '#fcfcfc' }),
    bee: () => film('bee', [['.WW.....', '.WWW....', '..WkYkY.', '.kYkYkYk', '.kYkYkY.', '..kYkY..'], ['........', '........', '.WWkYkY.', 'WWYkYkYk', '.kYkYkY.', '..kYkY..']], { W: '#a4e4fc', Y: '#f8b800', k: '#404040' }),
    cube: () => film('cube', [['..CCCCCCC', '.C.....CC', 'CCCCCCC.C', 'C.....C.C', 'C.....C.C', 'C.....C.C', 'C.....CC.', 'CCCCCCC..'], ['....CC...', '..CC..CC.', 'CC......C', 'C.CC..CCC', 'C...CC..C', 'C...C...C', '.CC.C.CC.', '...CCC...'], ['CCCCCCC..', 'C.....CC.', 'CCCCCCC.C', '.C.....CC', '.C.....CC', '.C.....CC', '.C.....CC', '..CCCCCCC'], ['...CC....', '.CC..CC..', 'C......CC', 'CCC..CC.C', 'C..CC...C', 'C...C...C', '.CC.C.CC.', '...CCC...']], { C: '#00e8d8' })
  };
  // texels of a finished map that match a test: where water, lava or wiring lives
  const texels = (i, test) => { const b = world(i).base, d = b.getContext('2d').getImageData(0, 0, TW * P, TH * P).data, out = new Uint8Array(TW * TH); for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) { const n = ((y * P + 1) * TW * P + x * P + 1) * 4; out[y * TW + x] = test(d[n], d[n + 1], d[n + 2]) ? 1 : 0; } return out; };
  // well-spread points, optionally only where `ok`
  const spread = (seed, n, gap, ok, x0 = 4, x1 = TW - 4) => { const r = rng(seed), out = []; for (let k = 0; k < n * 40 && out.length < n; k++) { const x = x0 + r() * (x1 - x0) | 0, y = r() * TH | 0; if ((!ok || ok(x, y)) && out.every(p => Math.hypot(p.x - x * P, Math.min(Math.abs(p.y - y * P), 960 - Math.abs(p.y - y * P))) > gap)) out.push({ x: x * P, y: y * P, ph: r() * 20, s: r() }); } return out; };
  const scenes = new Map();
  const scene = i => {
    let v = scenes.get(i); if (v) return v;
    const id = THEMES[i].id, items = [], add = (kind, list, o) => list.forEach(p => items.push({ kind, ...p, ...o })), seed = 600 + i * 13;
    const block = (mask, w, h) => (x, y) => { for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) if (x + k >= TW || !mask[((y + j) % TH) * TW + x + k]) return false; return true; };
    let cycle = null;
    if (id === 'harbour' || id === 'forest') {
      const water = texels(i, (r, g, b) => r < 20 && b > 80 && g < 100), wide = id === 'harbour';
      add('wave', spread(seed, wide ? 34 : 24, wide ? 40 : 26, block(water, wide ? 10 : 6, 4)));
      if (wide) { add('fish', spread(seed + 1, 4, 180, block(water, 12, 8))); add('duck', spread(seed + 2, 3, 220, block(water, 12, 7), 40, 130)); add('lamp', spread(seed + 3, 6, 120, (x) => x < 30 || x > TW - 30), { col: '#f8b800' }); }
      else { add('fly', spread(seed + 1, 26, 46)); add('flower', spread(seed + 2, 10, 70, (x, y) => !water[y * TW + x])); add('bird', spread(seed + 3, 3, 250), { drift: 26 }); }
    } else if (id === 'foundry') {
      const lava = texels(i, (r, g, b) => r > 150 && g < 210 && b < 40);
      // runs of lava texels that share a phase: [x, y, phase, width]
      cycle = []; for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) if (lava[y * TW + x]) { const c = ((y + (x >> 2)) >> 2) % 4; let n = 1; while (x + n < TW && lava[y * TW + x + n] && ((y + ((x + n) >> 2)) >> 2) % 4 === c) n++; cycle.push(x * P, y * P, c, n * P); x += n - 1; }
      add('bubble', spread(seed, 16, 70, (x, y) => lava[y * TW + x])); add('smoke', spread(seed + 1, 7, 140)); add('lamp', spread(seed + 2, 5, 170), { col: '#f83800' });
    } else if (id === 'scrapyard') { add('fan', spread(seed, 6, 150)); add('spark', spread(seed + 1, 8, 110)); add('lamp', spread(seed + 2, 7, 130), { col: '#f83800' }); add('rat', spread(seed + 3, 4, 200, null, 30, 120), { walk: 70 }); }
    else if (id === 'canyon') { add('weed', spread(seed, 4, 200), { roll: 1 }); add('fire', spread(seed + 1, 5, 180, null, 34, 134)); add('vulture', spread(seed + 2, 3, 280, null, 50, 120), { circle: 44 }); add('lamp', spread(seed + 3, 3, 250, null, 30, 140), { col: '#f8b800' }); }
    else if (id === 'ice') { add('lamp', spread(seed, 7, 130), { col: '#f83800' }); add('penguin', spread(seed + 1, 7, 110), { walk: 30 }); add('twinkle', spread(seed + 2, 30, 46)); }
    else if (id === 'clouds') { add('cloud', spread(seed, 7, 130), { par: 1.3, drift: 9 }); add('cloud', spread(seed + 1, 3, 260), { par: 1.7, drift: 18, z: 2 }); add('flag', spread(seed + 2, 6, 140)); add('bird', spread(seed + 3, 4, 200), { drift: 34 }); }
    else if (id === 'orbit') { add('sat', spread(seed, 4, 230), { drift: 7 }); add('twinkle', spread(seed + 1, 22, 60)); add('lamp', spread(seed + 2, 4, 220), { col: '#f83800' }); }
    else if (id === 'hive') { add('larva', spread(seed, 8, 110), { walk: 24 }); add('pod', spread(seed + 1, 11, 90)); add('bee', spread(seed + 2, 8, 100), { circle: 26 }); }
    else {
      const wire = texels(i, (r, g, b) => b > 160 && r < 60 && g < 60 || r > 30 && r < 60 && g < 10 && b > 100);
      const runs = []; for (const x of spread(seed, 40, 30, (x, y) => wire[y * TW + x] && wire[((y + 6) % TH) * TW + x] && wire[((y + 12) % TH) * TW + x])) { let n = 0; while (n < 90 && wire[((x.y / P + n) % TH) * TW + x.x / P]) n++; runs.push({ ...x, len: n * P }); }
      add('pulse', runs); add('cube', spread(seed + 1, 6, 150)); add('lamp', spread(seed + 2, 9, 100), { col: '#00e8d8' });
    }
    items.sort((a, b) => (a.z || 0) - (b.z || 0)); scenes.set(i, v = { items, cycle }); return v;
  };
  const CYCLE = ['#a81000', '#f83800', '#f8b800', '#f83800'];
  function life(g, i, t) {
    const G = typeof Game !== 'undefined' && Game.G, scroll = G ? G.scroll : t * 30, ox = -16 - (G && G.p ? (G.p.x - 240) / 240 : 0) * 12, S = scene(i), id = THEMES[i].id;
    const o = ((scroll % 960) + 960) % 960, sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
    const dr = (c, x, y, flip) => { const w = c.width * P, h = c.height * P; x = Math.round((x - w / 2) * 2) / 2; y = Math.round((y - h / 2) * 2) / 2; if (x > W || x < -w || y > H || y < -h) return; if (flip) { g.save(); g.translate(x + w, y); g.scale(-1, 1); g.drawImage(c, 0, 0, w, h); g.restore(); } else g.drawImage(c, x, y, w, h); };
    // palette cycling in the lava cracks
    if (S.cycle) { const f = Math.floor(t * 7), L = S.cycle; for (let c = 0; c < 4; c += 2) { g.fillStyle = CYCLE[c]; g.beginPath(); for (let n = 0; n < L.length; n += 4) { if ((L[n + 2] + f) % 4 !== c) continue; const y = (L[n + 1] + o) % 960; if (y < H) g.rect(L[n] + ox, y, L[n + 3], P); } g.fill(); } }
    // two layers of stars sliding past at different speeds
    if (id === 'orbit' || id === 'core') for (const [n, v, col, s] of [[34, .35, '#6888fc', 1], [18, .9, '#fcfcfc', 1]]) { g.fillStyle = col; g.beginPath(); for (let k = 0; k < n; k++) { const x = wxSeeds[(k * 2 + n) % 160] * 480, y = (wxSeeds[(k * 2 + n + 1) % 160] * 750 + scroll * v + t * v * 40) % 750 - 10; g.rect(q(x), q(y), P * s, v > .5 ? 2 * P : P); } g.fill(); }
    for (const a of S.items) {
      const wy = a.y + (a.par ? o + scroll * (a.par - 1) : o); let y = ((wy + 100) % 960 + 960) % 960 - 100; if (y > H + 60) continue;
      let x = a.x + ox; const tt = t + a.ph, k = a.kind;
      if (a.drift) x = ((a.x + t * a.drift) % 620 + 620) % 620 - 70 + ox;
      if (k === 'wave') dr(FILM.wave()[Math.floor(t * 2.4 + a.s * 2) & 1], x + (Math.floor(t * 1.2 + a.ph) & 1) * P, y);
      else if (k === 'lamp') { const f = FILM.lamp(a.col, a.col === '#00e8d8' ? '#fcfcfc' : '#f8d878'), u = (tt * 1.6) % 2; dr(f[u < .5 ? 0 : u < 1 ? 2 : u < 1.5 ? 0 : 1], x, y); }
      else if (k === 'fan') dr(FILM.fan()[Math.floor(tt * 14) % 4], x, y);
      else if (k === 'spark') { const u = (tt * .7) % 1; if (u < .45) { dr(FILM.spark()[Math.floor(t * 14) % 2], x, y); g.fillStyle = '#f8b800'; for (let n = 0; n < 4; n++) { const an = n * 1.7 + a.ph, d = u * 70; rc(g, x + Math.cos(an) * d, y + Math.sin(an) * d * .5 + u * u * 60, P, P); } } }
      else if (k === 'rat' || k === 'penguin' || k === 'larva') { const u = tt * (k === 'larva' ? .35 : .55), s = Math.sin(u), sp = k === 'rat' ? 9 : k === 'larva' ? 2.5 : 5; dr(FILM[k]()[Math.floor(t * sp + a.ph) & 1], x + s * a.walk, y - (k === 'penguin' ? (Math.floor(t * sp + a.ph) & 1) * P : 0), Math.cos(u) < 0 && k !== 'penguin'); }
      else if (k === 'fish') { const u = (tt * .4) % 1; if (u < .4) { const v = u / .4; dr(FILM.fish()[0], x + v * 40 - 20, y - Math.sin(v * Math.PI) * 36); } else if (u < .55) dr(FILM.fish()[1], x + 20, y); }
      else if (k === 'duck') dr(FILM.duck()[Math.floor(tt * 2.5) & 1], x + Math.sin(tt * .4) * 30, y + (Math.floor(tt * 2.5) & 1) * P, Math.cos(tt * .4) < 0);
      else if (k === 'weed') { x = ((a.x + t * 62 + a.ph * 40) % 560) - 40 + ox; dr(FILM.weed()[Math.floor(tt * 10) & 1], x, y - Math.abs(Math.sin(tt * 5)) * 15); }
      else if (k === 'fire') { dr(FILM.fire()[Math.floor(tt * 9) % 3], x, y); g.fillStyle = '#f8b800'; const u = (tt * 1.3) % 1; rc(g, x + Math.sin(tt * 3) * 6, y - 14 - u * 26, P, P); }
      else if (k === 'vulture' || k === 'bee') { const sp = k === 'bee' ? 2.6 : .9, c = Math.cos(tt * sp), s = Math.sin(tt * sp * (k === 'bee' ? 1.3 : 1)); dr(FILM[k]()[Math.floor(t * (k === 'bee' ? 14 : 3) + a.ph) & 1], x + c * a.circle, y + s * a.circle * .6, k === 'bee' && Math.sin(tt * sp) < 0); }
      else if (k === 'bird') dr(FILM.bird()[Math.floor(t * 6 + a.ph) & 1], x, y + Math.sin(tt * 2) * 8);
      else if (k === 'fly') { if (Math.sin(tt * 2.6) > -.3) dr(FILM.fly()[Math.floor(tt * 6) & 1], x + Math.sin(tt * .8) * 14, y + Math.cos(tt * 1.1) * 14); }
      else if (k === 'flower') dr(FILM.flower()[Math.floor(tt * 1.8) & 1], x, y);
      else if (k === 'twinkle') { const u = (tt * .9) % 2.2; if (u < 1) dr(FILM.twinkle()[[0, 1, 2, 1, 0][u * 5 | 0]], x, y); }
      else if (k === 'bubble') { const u = (tt * .75) % 1; if (u < .8) dr(FILM.bubble()[u < .25 ? 0 : u < .5 ? 1 : u < .65 ? 2 : 3], x, y); }
      else if (k === 'smoke') for (let n = 0; n < 3; n++) { const u = (tt * .5 + n / 3) % 1; dr(FILM.smoke()[u * 4 | 0], x + Math.sin(u * 6 + n) * 6, y - u * 56); }
      else if (k === 'cloud') dr(FILM.cloud()[0], x, y, a.s < .5);
      else if (k === 'flag') dr(FILM.flag()[Math.floor(tt * 7) % 3], x, y);
      else if (k === 'sat') dr(FILM.sat()[Math.floor(tt * 2) & 1], x, y + Math.sin(tt) * 6);
      else if (k === 'pod') dr(FILM.pod()[[0, 0, 1, 2, 1, 0][Math.floor(tt * 4) % 6]], x, y);
      else if (k === 'cube') dr(FILM.cube()[Math.floor(tt * 6) % 4], x, y);
      else if (k === 'pulse') { const u = (tt * 110) % (a.len + 120); if (u < a.len) { g.fillStyle = '#00fcfc'; rc(g, x, y + u, 2 * P, P * 3); g.fillStyle = '#fcfcfc'; rc(g, x, y + u + 2 * P, 2 * P, P); g.fillStyle = '#008888'; rc(g, x, y + u - 3 * P, 2 * P, P * 2); } }
    }
    // comet now and then
    if (id === 'orbit') { const u = (t % 6) / 1.4; if (u < 1) { const x = 500 - u * 560, y = 60 + u * 260; for (let n = 0; n < 14; n++) { g.fillStyle = n < 2 ? '#fcfcfc' : n < 6 ? '#3cbcfc' : '#0000bc'; rc(g, x + n * 7, y - n * 3.2, n < 2 ? 2 * P : P, n < 2 ? 2 * P : P); } } }
    g.imageSmoothingEnabled = sm;
  }

  // ---------------- HUD ----------------
  const FONT = '8px "Press Start 2P"';
  const glyphs = new Map();
  // one 8x8 character, thresholded to hard pixels, with a 1 texel black outline
  const glyph = (ch, col) => {
    const key = ch + col; let c = glyphs.get(key); if (c) return c;
    const t = mkCanvas(10, 10), g = t.getContext('2d', { willReadFrequently: true });
    g.font = FONT + ', monospace'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; g.fillText(ch, 1, 8);
    const d = g.getImageData(0, 0, 10, 10).data, G = grid(10, 10);
    for (let i = 0; i < 100; i++) if (d[i * 4 + 3] > 110) G.a[i] = col;
    const O = grid(10, 10);
    for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) {
      let v = get(G, x, y);
      if (!v) for (let j = -1; j <= 1 && !v; j++) for (let i = -1; i <= 1; i++) if (get(G, x + i, y + j)) { v = '#000000'; break; }
      put(O, x, y, v);
    }
    c = paint(O);
    if (document.fonts.check(FONT)) glyphs.set(key, c);
    return c;
  };
  const text = (g, str, x, y, size, align = 'left', color = '#ffffff') => {
    str = String(str);
    let s = Math.max(1.5, Math.round(size / 8 * 2) / 2);
    while (s > 1.5 && str.length * 8 * s > 472) s -= .5;
    const w = str.length * 8 * s, col = snap(color), sm = g.imageSmoothingEnabled;
    let px = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    px = Math.round(px * 2) / 2; const py = Math.round((y - 3.5 * s) * 2) / 2;
    g.imageSmoothingEnabled = false;
    for (let i = 0; i < str.length; i++) if (str[i] !== ' ') g.drawImage(glyph(str[i], col), px + (i * 8 - 1) * s, py - s, 10 * s, 10 * s);
    g.imageSmoothingEnabled = sm;
  };
  const bar = (g, x, y, w, h, frac, color) => {
    const c = snap(color), n = Math.max(1, Math.floor((w + 1.5) / 6)), pitch = (w + 1.5) / n, full = Math.ceil(clamp(frac) * n - .001);
    g.fillStyle = '#fcfcfc'; g.fillRect(x - 3, y - 3, w + 6, h + 6); g.fillStyle = '#000000'; g.fillRect(x - 1.5, y - 1.5, w + 3, h + 3);
    for (let i = 0; i < n; i++) {
      const a = Math.round((x + i * pitch) * 2) / 2, b = Math.round((pitch - 1.5) * 2) / 2;
      g.fillStyle = i < full ? c : '#202020'; g.fillRect(a, y, b, h);
      if (i < full) { g.fillStyle = hi(c); g.fillRect(a, y, b, Math.min(3, h / 3)); }
    }
  };
  const PIP = {
    hull: [['.kk.kk.', 'k11k11k', 'k1w111k', 'k11111k', '.k111k.', '..k1k..', '...k...'], '#f83800'],
    bomb: [['....kYk', '...kk..', '.kkLk..', 'k1w11k.', 'k1111k.', 'k1111k.', '.kkkk..'], '#e45c10'],
    shield: [['kkkkkkk', 'k1w111k', 'k1w111k', 'k11111k', '.k111k.', '..k1k..', '...k...'], '#3cbcfc'],
    bolt: [['..kkk..', '.k111k.', 'k1wk11k', 'k1kkk1k', 'k11k11k', '.k111k.', '..kkk..'], '#f8b800'],
    pixel: [['kkkkkkk', 'k11k22k', 'k1wk22k', 'kkkkkkk', 'k33k44k', 'k33k44k', 'kkkkkkk'], '#e40058']
  };
  const pips = new Map();
  const pip = (g, x, y, size, kind, full) => {
    const key = kind + !!full; let c = pips.get(key);
    if (!c) {
      const [rows, col] = PIP[kind] || PIP.pixel, ink = full ? { k: '#000000', w: '#fcfcfc', 1: col, 2: '#3cbcfc', 3: '#f8b800', 4: '#00b800', Y: '#f8b800', L: '#bcbcbc' } : { k: '#7c7c7c', w: '#202020', 1: '#202020', 2: '#202020', 3: '#202020', 4: '#202020', L: '#7c7c7c' };
      const G = grid(7, 7); rows.forEach((r, j) => { for (let i = 0; i < 7; i++) if (ink[r[i]]) put(G, i, j, ink[r[i]]); });
      pips.set(key, c = paint(G));
    }
    const s = Math.max(1, Math.round(size / 7 * 2) / 2), sm = g.imageSmoothingEnabled;
    g.imageSmoothingEnabled = false; g.drawImage(c, Math.round((x - 3.5 * s) * 2) / 2, Math.round((y - 3.5 * s) * 2) / 2, 7 * s, 7 * s); g.imageSmoothingEnabled = sm;
  };
  const panel = (g, x, y, w, h) => {
    x = q(x); y = q(y); w = q(w); h = q(h);
    g.fillStyle = '#000000'; g.fillRect(x, y, w, h);
    g.fillStyle = '#fcfcfc';
    for (const [o, t] of [[P, 1.5], [P * 2, 1.5]]) { g.fillRect(x + o + 1.5, y + o, w - 2 * o - 3, t); g.fillRect(x + o + 1.5, y + h - o - t, w - 2 * o - 3, t); g.fillRect(x + o, y + o + 1.5, t, h - 2 * o - 3); g.fillRect(x + w - o - t, y + o + 1.5, t, h - 2 * o - 3); }
  };

  // ---------------- title screen ----------------
  const titles = new Map();
  const titleArt = (w, h) => {
    const key = w + 'x' + h; let art = titles.get(key); if (art) return art;
    const S = Math.max(3, Math.round(Math.min(w / 190, h / 190))), W0 = Math.ceil(w / S), H0 = Math.ceil(h / S), wide = w > h * 1.05;
    const c = mkCanvas(W0, H0), g = c.getContext('2d'), r = rng(12);
    const R = (col, x, y, a = 1, b = 1) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, a, b); };
    R('#000000', 0, 0, W0, H0);
    for (let i = 0; i < W0 * H0 / 260; i++) R(['#404040', '#7c7c7c', '#2c0078', '#00237c', '#bcbcbc'][i % 5], r() * W0, r() * H0);
    const hx = Math.round(W0 * (wide ? .69 : .5)), hy = Math.round(H0 * (wide ? .66 : .32));
    // the last boss looming behind, in two night tones with burning eyes
    const boss = MODELS.boss_omega, bw = Math.min(W0 * (wide ? .68 : 1.08), H0 * (wide ? 1.05 : .66)), T = (boss.box[2] - boss.box[0]) / bw;
    const sil = raster(boss, T, { col: p => ({ a: '#2c0078', b: '#510040', c: '#510040', d: '#202020', w: '#4428bc', g: '#f83800' })[p.c] });
    const bx = hx, by = Math.max(Math.round(sil.oy + 3), Math.round(H0 * (wide ? .3 : .15)));
    sil.G.a = sil.G.a.map(v => v === '#f87858' || v === '#a81000' ? '#f83800' : v);
    const bc = paint(outline(sil.G, '#000000'));
    g.drawImage(bc, bx - sil.ox - 1, by - sil.oy - 1);
    const eyes = sil.glow.map(([x, y]) => [bx - sil.ox + x, by - sil.oy + y]);
    // skyline in tiles with lit windows, then the ground
    const ground = H0 - Math.round(H0 * .07);
    for (const [col, win, base, lo0, var0, seed] of [['#00237c', '#004058', ground - 6, .1, .2, 3], ['#202020', '#503000', ground, .04, .14, 8]]) {
      const q0 = rng(seed);
      for (let x = -4; x < W0;) {
        const a = 10 + (q0() * 3 | 0) * 4, b = Math.round(H0 * (lo0 + q0() * var0) / 4) * 4, y = base - b;
        R('#000000', x - 1, y - 1, a + 2, b + 8); R(col, x, y, a, b + 8);
        for (let j = y + 3; j < base - 3; j += 5) for (let i = x + 2; i < x + a - 3; i += 4) if (q0() < .42) R(win, i, j, 2, 2);
        if (q0() < .35) { R(col, x + a / 2, y - 6, 1, 6); R('#a81000', x + a / 2, y - 7); }
        x += a + 2;
      }
    }
    for (let x = 0; x < W0; x += 8) for (let y = ground; y < H0; y += 8) { R('#401c00', x, y, 8, 8); R('#881400', x, y, 7, 1); R('#000000', x + 7, y, 1, 8); R('#000000', x, y + 7, 8, 1); R('#000000', x + 3 + ((y - ground) & 8) / 4, y + 3, 2, 1); }
    // the hero, rasterised large with plates, rivets and a little hand detail
    const m = MODELS.mech, mh = Math.min(H0 * (wide ? .46 : .29), W0 * (wide ? .36 : .62)), Tm = (m.box[3] - m.box[1]) / mh;
    const hero = raster(m, Tm, { lines: true, rivets: true });
    const hc = paint(outline(outline(hero.G, '#000000'), '#3cbcfc'));
    const mx = hx - hero.ox - 2, my = hy - hero.oy - 2;
    art = { c, S, W0, H0, hx, hy, hc, mx, my, eyes, mh, Tm, bx, by, bT: T, stars: Array.from({ length: 26 }, () => [r() * W0 | 0, r() * H0 * .7 | 0, r() * 6]) };
    if (titles.size > 4) titles.clear();
    titles.set(key, art); return art;
  };
  const title = (ctx, w, h, t) => {
    const a = titleArt(w, h), S = a.S, sm = ctx.imageSmoothingEnabled;
    ctx.save(); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(a.c, 0, 0, a.W0 * S, a.H0 * S);
    const R = (col, x, y, p = 1, q0 = 1) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x) * S, Math.round(y) * S, p * S, q0 * S); };
    for (const [x, y, ph] of a.stars) { const k = Math.floor(t * 3 + ph) % 6; if (k === 0) { R('#fcfcfc', x - 1, y, 3, 1); R('#fcfcfc', x, y - 1, 1, 3); } else if (k < 3) R('#bcbcbc', x, y); }
    const f = Math.floor(t * 8) & 1;
    for (const [x, y] of a.eyes) R(f ? '#f83800' : '#a81000', x, y);
    // the boss stares: two slanted eyes under the crest and a slit pupil in the core
    const u = v => v / a.bT, open = Math.floor(t * 3) % 9;
    for (const s of [-1, 1]) for (let i = 0; i < u(7); i++) { const x = a.bx + s * (u(2.5) + i), y = a.by + u(-49) - i * .4; R('#000000', x, y - 1, 1, u(4) + 2); if (open) { R('#f8b800', x, y, 1, u(4)); if (i < u(3)) R('#fcfcfc', x, y + 1, 1, u(2)); } }
    R('#000000', a.bx - u(2), a.by + u(-11), u(4), u(14)); R('#f8d878', a.bx - u(6), a.by + u(-9), u(3), u(3));
    // twin jets under the hero
    for (const s of [-1, 1]) {
      const x = Math.round(a.hx + s * 8.5 / a.Tm), y = Math.round(a.hy + 35 / a.Tm), len = Math.round(a.mh * .2) + f * 3, wd = Math.max(3, Math.round(6 / a.Tm));
      for (let i = 0; i < len; i++) { const k = i / len, ww = Math.max(1, Math.round(wd * (1 - k))); R(k < .3 ? '#f8d878' : k < .65 ? '#e45c10' : '#a81000', x - ww / 2, y + i, ww, 1); if (k < .3) R('#fcfcfc', x - ww / 4, y + i, Math.max(1, ww >> 1), 1); }
    }
    ctx.drawImage(a.hc, a.mx * S, (a.my + (Math.floor(t * 2) & 1)) * S, a.hc.width * S, a.hc.height * S);
    // incoming fire and our own, drawn with the game's bullets
    const col = Object.values(BULLET_COLORS), place = (s, x, y) => ctx.drawImage(s.frames[f], Math.round(x / S) * S, Math.round(y / S) * S, s.frames[f].width * S, s.frames[f].height * S);
    for (let i = 0; i < 11; i++) {
      const ang = .15 + i * .29, d = a.mh * S * (.72 + ((i * .37 + t * .12) % .5));
      place(bullet(i & 1 ? 'orb' : 'big', col[i % 3 ? 0 : 2]), a.hx * S + Math.cos(ang) * d * (i & 1 ? 1 : -1), a.hy * S - Math.sin(ang) * d * .7);
    }
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const y = a.hy * S - a.mh * S * .5 - ((t * 260 + i * 70) % 280); place(sprite('shot_pea'), a.hx * S + s * 19 / a.Tm * S - 2 * S, y); }
    ctx.restore(); ctx.imageSmoothingEnabled = sm;
  };

  ERAS[1] = {
    name: '8-bit', fps: 12, px: P, fonts: ['8px "Press Start 2P"', '16px "Press Start 2P"', '20px "VT323"'],
    fontUrl: 'https://fonts.googleapis.com/css2?family=Press+Start+2P&family=VT323&display=swap',
    sprite, bullet, boom, spark, beam, bolt, telegraph, ring, flame, shield, world, weather, title, charge, danger,
    hud: { text, bar, pip, panel }
  };
}
