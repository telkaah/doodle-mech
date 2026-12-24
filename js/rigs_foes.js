// Ordinary enemies, elites, the player's mech and the helper bots: joints, animation and enemy fire.
{
  const P = Math.PI, { DOWN, C } = PAT, sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min;

  // Eased copies of the things that jump (keys give full speed at once). Kept on the entity, advanced by pose time.
  const smooth = (e, t, now) => {
    let s = e.sm; if (!s || t < s.t || t - s.t > .5) return (e.sm = { t, ...now });
    const k = 1 - Math.exp(-(t - s.t) * 13); for (const c in now) s[c] += (now[c] - s[c]) * k; s.t = t; return s;
  };
  // [stage, k, act] of the newest running move of that name
  const doing = (e, name) => { const l = e.acts || []; for (let i = l.length - 1; i >= 0; i--) if (l[i].name === name) return [...RIG.stage(l[i]), l[i]]; return null; };
  // how far into a move the body is: rises through the wind-up, stays through hit and hold, falls in the rest
  const amount = d => !d ? 0 : d[0] === 'wind' ? d[1] : d[0] === 'rest' ? 1 - d[1] : 1;
  // turn both sides the same way on screen (a plain p('x', ...) mirrors them)
  const same = (p, j, o) => { p(j + '+', o); p(j + '-', { ...o, r: o.r === undefined ? 0 : -o.r, x: o.x === undefined ? 0 : -o.x }); };
  // rotation that makes a joint pointing down the screen point along (x, y)
  const down = (x, y) => -Math.atan2(x, y);
  const shoot = (at, color, wind, w, s, lit, r = 6, more) => ({ wind, hit: .07, rest: .24, w, s, lit, charge: [{ at, color, r }], ...more });

  // ================= the player's mech =================
  rig('mech', {
    joints: {
      hips: { at: [0, 6], parts: [8], z: 7 }, leg: { at: [7, 11], in: 'hips', parts: [0, 1], z: 3 }, shin: { at: [8, 19], in: 'leg', parts: [2, 3], z: 6 }, foot: { at: [8.5, 32], in: 'shin', parts: [4, 5], z: 5 },
      wing: { at: [10, 5], parts: [6, 7], z: 4 }, fin: { at: [11, 8], in: 'wing', z: 2 },
      arm: { at: [17, -8], parts: [11, 12], z: 11 }, gun: { at: [18.5, -8], in: 'arm', parts: [9, 10], z: 8 }, shoulder: { at: [12, -9], parts: [14, 15, 16, 17], z: 18 },
      head: { at: [0, -8], parts: [21, 22], z: 21 }, antenna: { at: [3, -15], in: 'head', parts: [19, 20], z: 22 }
    },
    extra(k) {
      k.j('fin'); k.m('b', 2, [10, 6, 22, 13, 25, 20, 19, 18, 10, 12]); // second wing blade, shows when the binders open
      k.j('gun'); k.B('g', 9, 18.5, -30.5, 4, 2.4);                     // muzzle lens
    },
    points: { jet: ['foot', 8.5, 36], muzzle: ['gun', 18.5, -31] },
    idle(p, t, e) {
      const s = smooth(e, t, { x: clamp((e.vx || 0) / 265, -1.2, 1.2), y: clamp((e.vy || 0) / 265, -1.2, 1.2), f: e.focus ? 1 : 0, w: e.firing ? 1 : 0 });
      const x = s.x, side = min(1, abs(x)), up = min(1, max(0, -s.y)), dn = min(1, max(0, s.y)), f = s.f, bank = e.bank || 0, b = sin(t * 2.6);
      p('body', { y: b * 1.1, ry: bank * .12, r: x * .035 });
      // legs hang loose and trail behind the movement, tuck up when flying backwards
      same(p, 'leg', { r: x * .2 + sin(t * 1.7) * .035 }); same(p, 'shin', { r: x * .2 + sin(t * 1.7 - 1) * .05 }); same(p, 'foot', { r: x * .12 + sin(t * 1.7 - 2) * .06 });
      p('leg', { r: -.3 * dn + .03 + sin(t * 2.6 - .5) * .025, sy: -.12 * dn + .06 * up, x: -.8 * f }); p('shin', { r: .42 * dn - .02, sy: -.14 * dn + .05 * up, y: -2 * dn }); p('foot', { r: -.14 * dn + .1 * up, y: -1.5 * dn });
      p('hips', { x: -x * 1.2, y: sin(t * 2.6 - .7) * .5 });
      // wing binders: wide open going sideways or forward, folded away when focused
      const open = clamp(side * .75 + up + .12 - f * 1.2, -1, 1.15);
      p('wing', { r: -.5 * open + .12 * f + sin(t * 3.4) * .045, sx: .1 * open - .14 * f, x: open > 0 ? open : open * 2 }); p('fin', { r: .42 * max(0, open) + sin(t * 3.4 - 1) * .07 - .1 * f });
      p(x > 0 ? 'wing-' : 'wing+', { r: -.18 * side }); p(x > 0 ? 'wing+' : 'wing-', { sx: -.12 * side });
      // arms: swing, spread when backing off, pull in tight when focused
      p('arm', { r: -.14 * dn + .09 * up + sin(t * 2.6 + 1) * .04, x: -2.4 * f + .6 * s.w, y: sin(t * 2.6 - 1.1) * .7 - 1.5 * f }); same(p, 'arm', { r: x * .06 }); p('gun', { y: -2.5 * f - s.w, r: sin(t * 2.6 + 2) * .02 });
      p('shoulder', { y: sin(t * 2.6 - .9) * .7 + .8 * f, r: -.08 * up + .05 * f, x: -f }); if (side > .05) p(x > 0 ? 'shoulder-' : 'shoulder+', { y: -1.5 * side });
      // head looks where it is going; antenna whips after it
      p('head', { x: x * 1.8 + sin(t * .9) * .5, r: x * .09 + sin(t * .7) * .06, y: sin(t * 2.6 - 1.4) * .5 + .6 * f, g: f * .45 });
      same(p, 'antenna', { r: -x * .22 + sin(t * 6.3) * .045 }); p('antenna', { r: sin(t * 5 + 1) * .04 + .22 * up, sy: .06 * sin(t * 2.6) - .1 * up });
      // cannons kick, one after the other
      const k = e.kick || 0; if (k > 0) { const a = (e.shotN || 0) % 2 ? '+' : '-', o = a === '+' ? '-' : '+'; p('gun' + a, { y: 5.5 * k, g: k }); p('arm' + a, { y: 2 * k, r: -.07 * k }); p('shoulder' + a, { y: 1.2 * k, s: .06 * k }); p('gun' + o, { y: 1.2 * k }); p('head', { y: .7 * k }); p('wing' + a, { r: .06 * k }); }
      // hit (or bombing): everything flies apart for a moment, then pulls back together
      const h = e.inv > 1.25 && e.inv < 2.4 ? min(1, (e.inv - 1.25) * 1.8) : 0;
      if (h) { p('arm', { r: -.55 * h + sin(t * 31) * .14 * h }); p('leg', { r: -.25 * h + sin(t * 37) * .1 * h }); p('wing', { r: -.45 * h }); p('head', { r: sin(t * 29) * .18 * h, y: -2 * h }); p('shoulder', { y: -2.5 * h, r: -.18 * h }); p('shin', { r: .25 * h }); }
      if (e.hull === 1) { p('head', { r: sin(t * 43) * .05 }); p('antenna+', { r: .5 + sin(t * 19) * .1 }); p('arm-', { y: 1.5 + sin(t * 23) * .5 }); }
    }
  });

  // ================= helper bots =================
  const botBase = (p, t, e) => { const s = smooth(e, t, { x: clamp((e.vx || 0) / 200, -1, 1) }), x = s.x; p('body', { r: x * .28, ry: x * .5, y: sin(t * 3.1) * .7 }); return x; };
  rig('bot_buzz', {
    joints: { wing: { at: [3, 0], parts: [0, 1], z: 3 }, gun: { at: [0, -5], parts: [2], z: 6 }, eye: { at: [0, -2], parts: [5] } },
    points: { muzzle: ['gun', 0, -14] },
    idle(p, t, e) { botBase(p, t, e); const k = e.kick || 0, f = sin(t * 29); p('wing', { sx: -.22 * abs(f), r: f * .2, y: f }); p('gun', { y: 4 * k, sx: .2 * k, g: k }); p('body', { y: 1.8 * k }); p('eye', { s: .12 * sin(t * 5) + .3 * k, g: k }); }
  });
  rig('bot_patch', {
    joints: { arm: { at: [5, 0], parts: [0, 1, 5, 6], z: 3 }, cross: { at: [0, 0], parts: [3, 4], z: 11 } },
    idle(p, t, e) { botBase(p, t, e); const k = e.kick || 0; same(p, 'arm', { r: sin(t * 3.4) * .22 }); p('arm', { x: sin(t * 6.8) * .8 + 4 * k }); p('cross', { s: .14 * max(0, sin(t * 4.2)) ** 3 + .5 * k, r: k * P, g: k }); p('body', { s: .12 * k }); }
  });
  rig('bot_magnus', {
    joints: { prong: { at: [2, 7], z: 8 } }, drop: [0, 1, 2],
    extra(k) { k.j('prong'); k.m('a', 8, [0, 3, 4, 1, 4, -9, 10, -9, 10, 3, 5, 10, 0, 10]); k.B('w', 10, 7, -9, 6, 5); k.j('body'); k.d('b', 9, 0, 6, 5); },
    idle(p, t, e) { botBase(p, t, e); const k = e.kick || 0, q = sin(t * 4.5); p('prong', { r: q * .13 - .25 * k, y: -1.5 * k, g: .35 * max(0, sin(t * 9)) ** 4 }); p('body', { s: .03 * sin(t * 9) }); }
  });
  rig('bot_bulwark', {
    joints: { shield: { at: [0, 4], parts: [1, 2], z: 10 } },
    idle(p, t, e) { const x = botBase(p, t, e), k = e.kick || (e.cd > 0 && e.cd < .35 ? min(1, e.cd * 5) : 0); p('shield', { r: sin(t * 2.3) * .16 + x * .2, y: -1.2 + sin(t * 4.6) - 1 + 6 * k, sy: -.15 * k, sx: .12 * k, g: k }); p('body', { y: 2.5 * k }); }
  });
  rig('bot_zapper', {
    joints: { leg: { at: [3, 3], parts: [0, 1], z: 4 }, coil: { at: [0, -3], parts: [3, 4], z: 12 } },
    points: { muzzle: ['coil', 0, -13] },
    idle(p, t, e) { botBase(p, t, e); const k = e.kick || 0; p('leg', { r: sin(t * 3.7) * .2 - .35 * k, y: sin(t * 3.7 - 1) * .5 }); p('coil', { r: sin(t * 2.4) * .2, x: sin(t * 41) * .5 * k, sy: .06 * sin(t * 7) + .35 * k, g: max(k, .5 * max(0, sin(t * 6.5)) ** 6) }); p('body', { y: 2 * k, sx: .1 * k, sy: -.1 * k }); }
  });
  rig('bot_dozer', {
    joints: { tread: { at: [9, 1], parts: [0, 1], z: 4 }, blade: { at: [0, -8], parts: [3], z: 11 }, eye: { at: [0, 3], parts: [5] } },
    idle(p, t, e) { const x = botBase(p, t, e), go = e.free ? 1 : 0, back = e.home > 0 && !go ? min(1, e.home) : 0; same(p, 'tread', { y: sin(t * (go ? 60 : 17)) * (.6 + go) }); p('tread-', { y: sin(t * (go ? 60 : 17) + 2) * .5 }); p('blade', { y: -go * 3 + back * 3 + sin(t * 3.1 - 1) * .7, r: x * .1 + sin(t * 1.9) * .05, sx: .12 * go, g: go * .6 }); p('eye', { s: .2 * sin(t * 6) + .3 * go, g: go }); }
  });

  // ================= ordinary enemies =================
  const look = (p, j, e, k = 2.2) => same(p, j, { x: (e.lx || 0) * k, y: ((e.ly ?? 1) - .7) * k });
  rig('drone', {
    joints: { wing: { at: [7, 0], parts: [0, 1, 2, 3], z: 4 }, fang: { at: [3, 8], parts: [5, 6], z: 7 }, eye: { at: [0, 3], parts: [7] } },
    points: { mouth: ['eye', 0, 8] },
    idle(p, t, e) { const l = e.lean || 0; p('body', { y: sin(t * 3.2) * 1.2, r: l * .2, ry: l * .5 }); p('wing', { r: sin(t * 7) * .2, sx: .05 * sin(t * 7 + 1.6) }); p('fang', { r: sin(t * 4.3) * .28, y: sin(t * 8.6) * .5 }); p('eye', { x: (e.lx || 0) * 3, y: ((e.ly ?? 1) - .6) * 2, s: sin(t * 2.1) * .08 }); },
    moves: { shoot: shoot('mouth', C.pink, .35, { wing: { r: -.55, x: 1 }, fang: { r: -.55, y: 2 }, eye: { s: .4 }, body: { s: .1, y: -3 } }, { wing: { r: .4 }, fang: { r: .3, y: -2 }, eye: { s: -.2 }, body: { y: 3 } }, ['eye']) }
  });
  rig('dart', {
    joints: { fin: { at: [4, -4], parts: [0, 1], z: 4 }, tail: { at: [0, -11], parts: [4], z: 6 } },
    // fins shake while it lines up, then sweep back flat for the dive
    idle(p, t, e) { const s = smooth(e, t, { d: e.lock ? 1 : 0, a: !e.lock && e.t > .45 ? 1 : 0 }), d = s.d, a = s.a; p('body', { x: sin(t * 47) * a * .9, ry: e.lock ? 0 : (e.lean || 0) * .5, sy: .14 * d - .08 * a }); p('fin', { r: -.45 * a + .5 * d + sin(t * (9 + 22 * d)) * .11, sx: -.2 * d }); p('tail', { sy: .5 * a + 1.3 * d + .35 * sin(t * 33), y: -2 * d, g: max(a, d) * (.6 + .4 * sin(t * 40)) }); }
  });
  rig('wasp', {
    joints: { wing: { at: [4, -3], parts: [0, 1], z: 3 }, hind: { at: [4, 2], parts: [2, 3], z: 3 }, tail: { at: [0, 0], parts: [4, 5, 6, 10], z: 8 }, head: { at: [0, 3], parts: [7, 8, 9], z: 10 } },
    points: { mouth: ['head', 0, 12] },
    idle(p, t, e) { const l = e.lean || 0, f = sin(t * 33 + (e.seed || 0)); p('body', { y: sin(t * 4.1) * 1.3, r: l * .25, ry: l * .5 }); p('wing', { r: f * .3, sx: -.12 * abs(f) }); p('hind', { r: -sin(t * 33 + 2) * .34, sx: -.12 * abs(cos(t * 33)) }); p('tail', { sy: sin(t * 5) * .05, r: sin(t * 2.7) * .12 - l * .2 }); p('head', { r: (e.lx || 0) * .2, y: sin(t * 4.1 - 1) * .6 }); },
    moves: { shoot: shoot('mouth', C.yellow, .35, { wing: { r: -.6 }, hind: { r: -.3 }, tail: { sy: -.22, y: 4 }, head: { y: -4, s: .12 } }, { wing: { r: .45 }, hind: { r: .3 }, tail: { sy: .2, y: -3 }, head: { y: 5 } }, ['head']) }
  });
  rig('tank', {
    joints: { cleat: { at: [14, 0], parts: [2, 3, 4, 5, 6, 7], z: 5 }, turret: { at: [0, -1], parts: [9, 11], z: 12 }, barrel: { at: [0, 8], in: 'turret', parts: [10], z: 13 } },
    points: { muzzle: ['barrel', 0, 24] },
    idle(p, t, e) { p('cleat', { y: (t * 34) % 11 - 5.5 }); p('body', { y: sin(t * 26) * .35 }); p('turret', { r: down(e.lx || 0, e.ly ?? 1) }); p('barrel', { y: sin(t * 2.2) * .8 }); },
    moves: {
      shoot: shoot('muzzle', C.orange, .4, { barrel: { y: 3 }, turret: { s: .12 } }, { barrel: { y: -7 }, turret: { s: -.04 } }, ['turret', 'barrel'], 7),
      recoil: { wind: 0, hit: .04, rest: .09, s: { barrel: { y: -6 }, turret: { s: .06 } } }
    }
  });
  rig('spinner', {
    joints: { outer: { at: [0, 0], parts: [0], z: 4 }, inner: { at: [0, 0], parts: [1], z: 6 }, core: { at: [0, 0], parts: [3] } },
    points: { core: ['core', 0, 0] },
    idle(p, t) { p('body', { s: sin(t * 3) * .03 }); p('outer', { r: (-t * 3.1) % (P * 2), s: sin(t * 2.3) * .05 }); p('inner', { r: (t * 2.2) % (P * 2), s: sin(t * 2.3 + 2) * .08 }); p('core', { r: -t % (P * 2), s: sin(t * 5) * .1 }); },
    moves: { shoot: shoot('core', C.violet, .4, { outer: { s: -.22 }, inner: { s: -.1 }, core: { s: .45 } }, { outer: { s: .28 }, inner: { s: .18 }, core: { s: .2 } }, ['core', 'inner'], 8, { live(p, t) { p('core', { s: .15 * sin(t * 57) }); p('outer', { r: (-t * 3) % (P * 2) }); } }) }
  });
  rig('bomber', {
    joints: { wing: { at: [8, 0], parts: [0, 1, 2, 3, 4, 5], z: 4 }, prop: { at: [23, -4], in: 'wing', z: 11 }, door: { at: [3, 8], z: 12 }, bay: { at: [0, 8], parts: [8, 9], z: 13 } },
    extra(k) { k.j('prop'); k.m('w', 11, [21.8, -13, 24.2, -13, 23.6, -4, 24.2, 5, 21.8, 5, 22.4, -4]); k.j('door'); k.m('b', 12, [0, 3, 4.5, 4.5, 4.5, 11.5, 0, 13]); },
    points: { bay: ['bay', 0, 14] },
    idle(p, t, e) { const l = e.lean || 0; p('body', { y: sin(t * 1.8) * 1.2, r: l * .1 + sin(t * .9) * .03, ry: l * .4 }); p('wing', { r: sin(t * 1.8 - 1) * .05 }); p('prop', { r: (t * 21) % (P * 2) }); p('door', { x: max(0, sin(t * 1.3)) * 1.5 }); p('bay', { s: sin(t * 3.6) * .05 }); },
    moves: { shoot: shoot('bay', C.orange, .45, { door: { x: 7 }, bay: { s: .45, y: 2 }, wing: { r: -.14 }, body: { y: -4 } }, { door: { x: 8 }, bay: { s: -.2, y: 7 }, wing: { r: .14 }, body: { y: -8, s: .05 } }, ['bay'], 9) }
  });
  rig('jelly', {
    joints: { inner: { at: [5, -3], parts: [0, 1], z: 2 }, outer: { at: [11, -3], parts: [2, 3], z: 2 }, core: { at: [0, 8], parts: [7] } },
    points: { core: ['core', 0, 0] },
    idle(p, t, e) { const l = e.lean || 0, q = sin(t * 3); p('body', { sx: q * .08, sy: -q * .09, y: cos(t * 3) * 1.5, r: l * .2 });
      // the four tentacles wave one after the other
      p('outer-', { r: sin(t * 3) * .3 + l * .2 }); p('inner-', { r: sin(t * 3 - 1.1) * .26 - l * -.2, sy: .12 * sin(t * 3 - 1) }); p('inner+', { r: sin(t * 3 - 2.2) * .26 - l * .2, sy: .12 * sin(t * 3 - 2) }); p('outer+', { r: sin(t * 3 - 3.3) * .3 - l * .2 }); p('core', { s: .12 * sin(t * 6), y: q }); },
    moves: { shoot: shoot('core', C.cyan, .4, { body: { sx: .2, sy: -.22, y: 2 }, inner: { r: -.45, sy: -.2 }, outer: { r: -.6, sy: -.2 }, core: { s: .6 } }, { body: { sx: -.14, sy: .2, y: -4 }, inner: { r: .3, sy: .25 }, outer: { r: .5, sy: .25 }, core: { s: -.1 } }, ['core'], 8) }
  });
  rig('sniper', {
    joints: { fin: { at: [6, -6], parts: [0, 1], z: 5 }, barrel: { at: [0, 0], parts: [3, 4], z: 11 }, eye: { at: [0, -3], parts: [5] } },
    points: { muzzle: ['barrel', 0, 27] },
    idle(p, t, e) {
      const l = e.lean || 0; p('body', { y: sin(t * 2) * 1, ry: l * .4, r: l * .08 }); p('fin', { r: sin(t * 2.6) * .1 });
      // the barrel swings onto its target, then draws back along its own axis before the shot and jumps forward
      const g = e.aim, r = g === undefined || g === null ? down((e.lx || 0) * .8, e.ly ?? 1) : g - DOWN, d = doing(e, 'shoot'), k = doing(e, 'recoil');
      const slide = sin(t * 1.6) * 1.6 - (d ? (d[0] === 'wind' ? 7 * min(1, d[1] * 1.4) : d[0] === 'hit' ? 7 - 10 * d[1] : 0) : 0) - (k ? 5 * (k[0] === 'rest' ? 1 - k[1] : 1) : 0);
      p('barrel', { r, x: -sin(r) * slide, y: cos(r) * slide }); p('eye', { x: -sin(r) * 2, y: (cos(r) - 1) * 2, s: .5 * amount(d) + .08 * sin(t * 4) });
    },
    moves: {
      shoot: shoot('muzzle', C.cyan, .7, { fin: { r: -.35 } }, { fin: { r: .25 } }, ['eye', 'barrel'], 6),
      recoil: { wind: 0, hit: .03, rest: .06, s: { fin: { r: .12 } }, lit: ['eye'] }
    }
  });
  rig('mine', {
    joints: { spike: { at: [0, 0], parts: [0], z: 3 }, core: { at: [0, 0], parts: [2] } },
    idle(p, t, e) {
      const G = typeof Game !== 'undefined' && Game.G, near = G ? clamp(1 - (Math.hypot(G.p.x - e.x, G.p.y - e.y) - 50) / 250, 0, 1) : .2;
      if (e.pt === undefined || t < e.pt) { e.pt = t; e.pp = t * 3; } e.pp += (t - e.pt) * (3 + near * 17); e.pt = t; // beats faster the closer you are
      const b = max(0, sin(e.pp)) ** 3; p('body', { s: b * (.04 + .08 * near) }); p('spike', { s: -.08 + b * (.12 + .2 * near), r: sin(t * 1.3) * .2 }); p('core', { s: b * (.25 + .5 * near), g: b * (.3 + .7 * near) });
    }
  });
  rig('splitter', {
    joints: { half: { at: [1, 12], parts: [0, 1, 2, 3, 5, 6], z: 9 }, spine: { at: [0, 0], parts: [4], z: 4 } },
    // breathes apart, and strains harder the closer it is to bursting
    idle(p, t, e) { const h = e.max ? clamp(1 - e.hp / e.max) : 0, q = (.5 + .5 * sin(t * (3 + h * 9))), l = e.lean || 0; p('body', { y: sin(t * 2.4) * .8, ry: l * .4, r: l * .1 }); p('half', { x: q * (1 + h * 2.5), r: q * (.07 + h * .12) }); same(p, 'half', { y: sin(t * 3) * .7 }); p('spine', { sx: q * .7 + h, sy: -.05 * q, g: h * (.5 + .5 * sin(t * 22)) }); }
  });
  rig('splitling', {
    joints: { fin: { at: [4, 0], parts: [0, 1], z: 4 }, eye: { at: [0, 2], parts: [3] } },
    idle(p, t, e) { p('body', { s: sin(t * 9) * .05, ry: (e.lean || 0) * .4 }); p('fin', { r: sin(t * 16) * .38 }); look(p, 'eye', e, 1.5); p('eye', { s: .1 * sin(t * 7) }); }
  });
  rig('weaver', {
    joints: { oar: { at: [8, 1], parts: [0, 1], z: 3 }, hind: { at: [6, 6], parts: [2, 3], z: 5 }, face: { at: [0, 2], parts: [5, 6, 7], z: 12 } },
    points: { mouth: ['face', 0, 10] },
    idle(p, t, e) { const l = e.lean || 0, f = e.side < 0 ? 1 : -1; p('body', { y: sin(t * 6 + 1.4) * 1.5, r: l * .14, ry: l * .35 }); p('oar', { r: sin(t * 6) * .34, sx: cos(t * 6) * .08 }); p('hind', { r: sin(t * 6 - 1.2) * .34 }); same(p, 'oar', { r: f * .06 }); p('face', { x: (e.lx || 0) * 2, y: sin(t * 6 - 2) * .5 }); },
    moves: { shoot: shoot('mouth', C.pink, .26, { face: { s: .35, y: -1 } }, { face: { s: -.1, y: 3 } }, ['face'], 5, { hit: .04, rest: .12 }) }
  });
  rig('snakehead', {
    joints: { horn: { at: [10, -6], parts: [0, 1], z: 4 }, jaw: { at: [6, 12], z: 6 }, eye: { at: [0, 2], parts: [4, 5] } },
    extra(k) { k.j('jaw'); k.m('c', 6, [4, 12, 10, 10, 8, 20, 5, 16]); k.b('g', 5, 0, 12, 9, 6); },
    points: { mouth: ['body', 0, 19] },
    idle(p, t, e) { p('body', { r: sin(t * 5) * .08, ry: (e.lean || 0) * .3 }); p('horn', { r: sin(t * 3.3) * .14 }); const bite = max(0, sin(t * 2.6)) ** 2; p('jaw', { r: -.12 - .28 * bite, y: 1 + 2.5 * bite }); look(p, 'eye', e); },
    moves: { shoot: shoot('mouth', C.green, .4, { body: { y: -5, s: .08 }, jaw: { r: -.6, y: 7 }, horn: { r: -.4 }, eye: { s: .15 } }, { body: { y: 5 }, jaw: { r: .15, y: 3 }, horn: { r: .3 } }, ['jaw', 'eye'], 7) }
  });
  rig('snakebody', {
    joints: { spike: { at: [8, 0], parts: [0, 1], z: 4 }, core: { at: [0, 0], parts: [3, 4], z: 11 } },
    points: { core: ['core', 0, 0] },
    // a ripple runs down the chain
    idle(p, t, e) { const w = t * 6 - (e.idx || 0) * .9; p('body', { x: sin(w) * 2.4, r: cos(w) * .16 }); same(p, 'spike', { r: sin(w - .9) * .35 }); p('spike', { sx: .15 * sin(w - 1.6) }); p('core', { x: sin(w - 1.2) * .9, s: .09 * sin(w) }); },
    moves: { shoot: shoot('core', C.green, .25, { body: { s: .22 }, core: { s: .5 }, spike: { x: 3, r: -.3 } }, { body: { s: -.12 }, core: { s: -.1 }, spike: { x: -2 } }, ['core'], 6) }
  });
  rig('courier', {
    joints: { wing: { at: [10, -1], parts: [0, 1], z: 4 }, gem: { at: [0, 0], parts: [3, 4], z: 12 } },
    idle(p, t, e) { const f = sin(t * 11), l = e.lean || 0; p('body', { y: -f * 2, r: l * .18, ry: l * .45 }); p('wing', { r: f * .55, sx: -.12 * abs(cos(t * 11)) }); p('gem', { s: .09 * sin(t * 4.5), g: .5 * max(0, sin(t * 4.5)) ** 4 }); }
  });

  // ---------- enemy fire ----------
  FIRE.drone = function* (e, a) { yield .2 + Math.random(); while (true) { yield* a.move(e, 'shoot'); a.fan(a.from(e, 'mouth'), a.lv > 6 ? 5 : a.lv > 1 ? 3 : 1, .15 + a.lv * .05, 150, 'orb', C.pink); yield 1.65; } };
  FIRE.wasp = function* (e, a) { yield .45 + Math.random() * .6; while (true) { yield* a.move(e, 'shoot'); a.fan(a.from(e, 'mouth'), a.lv > 4 ? 5 : 3, .5, 145, 'needle', C.yellow); yield 1.65; } };
  FIRE.tank = function* (e, a) { yield .4; while (true) { yield* a.move(e, 'shoot'); for (let i = 0; i < 3; i++) { a.fan(a.from(e, 'muzzle'), 1, 0, 175 + i * 20, 'shard', C.orange); a.act(e, 'recoil'); yield .14; } yield 1.7; } };
  FIRE.spinner = function* (e, a) { yield .6; let t = 0; while (true) { yield* a.move(e, 'shoot', { hold: 2.86 }); for (let i = 0; i < 26; i++) { a.ring(a.from(e, 'core'), 2 + (a.lv > 4), 125, 'orb', C.violet, t += .3); yield .11; } yield .7; } };
  FIRE.bomber = function* (e, a) { yield .55; while (true) { yield* a.move(e, 'shoot'); const q = a.from(e, 'bay'); a.shot(q.x, q.y, a.aim(q), 95, 'big', C.orange, { boom: { t: 1.2, n: 10, v: 125, type: 'orb', color: C.yellow } }); yield 2.05; } };
  FIRE.jelly = function* (e, a) { yield .6 + Math.random(); while (true) { yield* a.move(e, 'shoot'); a.ring(a.from(e, 'core'), 9, 85, 'ring', C.cyan, Math.random()); yield 2.2; } };
  FIRE.sniper = function* (e, a) { yield 1; while (true) { const g = e.aim = a.aim(e); a.laser(e, { ang: g, w: 3, warn: .7, life: 0, on: 'muzzle' }); yield* a.move(e, 'shoot', { hold: .28 }); for (let i = 0; i < 4; i++) { const q = a.from(e, 'muzzle'); a.shot(q.x, q.y, g, 330, 'needle', C.cyan); a.act(e, 'recoil'); yield .07; } e.aim = null; yield 1.7; } };
  FIRE.weaver = function* (e, a) { while (true) { if (e.x > 20 && e.x < W - 20) { yield* a.move(e, 'shoot'); const q = a.from(e, 'mouth'); a.shot(q.x, q.y, DOWN, 55, 'star', C.pink, { ac: 60, max: 190 }); yield .04; } else yield .3; } };
  FIRE.snakehead = function* (e, a) { yield 1; while (true) { yield* a.move(e, 'shoot'); a.fan(a.from(e, 'mouth'), 5, .9, 140, 'orb', C.green); yield 1.6; } };
  FIRE.snakebody = function* (e, a) { yield 1.75 + e.idx * .22; while (true) { yield* a.move(e, 'shoot'); a.fan(a.from(e, 'core'), 1, 0, 130, 'orb', C.green); yield 3.15; } };

  // ================= mini bosses =================
  rig('mini_gunship', {
    joints: {
      wing: { at: [14, -8], parts: [0, 1, 7, 8, 9, 10], z: 5 }, rotor: { at: [28, -10], in: 'wing', z: 10.5 }, pod: { at: [42, 0], in: 'wing', parts: [2, 3, 4, 5], z: 9 },
      door: { at: [5, -4], z: 12.5 }, bay: { at: [0, -3], z: 11.5 }, turret: { at: [0, 10], parts: [12, 13], z: 14 }
    },
    extra(k) {
      k.j('rotor'); k.m('w', 10.5, [26.9, -18, 29.1, -18, 28.6, -10, 29.1, -2, 26.9, -2, 27.4, -10]);
      k.j('bay'); k.b('g', 11.5, 0, -3, 11, 9);
      k.j('door'); k.m('b', 12.5, [0, -9, 7.5, -8, 7.5, 2, 0, 3]);
      k.j('turret'); k.B('d', 13, 3.4, 20, 3.4, 13); k.B('c', 14, 3.4, 26, 4.4, 3);
    },
    hits: [[0, -16, 18], [0, 8, 14], [29, -10, 15, 'wing'], [42, 6, 11, 'pod']],
    points: { muzzle: ['turret', 0, 28], gun: ['pod', 42, 21], bay: ['bay', 0, -3] },
    idle(p, t, e) {
      const l = e.lean || 0, lx = e.lx || 0, ly = e.ly ?? 1, going = max(amount(doing(e, 'ring')), amount(doing(e, 'intro'))), g = amount(doing(e, 'guns'));
      p('body', { y: sin(t * 2) * 2, r: l * .08, ry: l * .42 }); p('wing', { r: sin(t * 2 - 1) * .035 });
      p('rotor', { r: (t * 17 + going * going * 9) % (P * 2) });
      same(p, 'pod', { r: down(lx, ly) * (.3 + .6 * g) }); p('pod', { y: sin(t * 2 - 2) * 1.4, r: sin(t * 3.1) * .05 * (1 - g) });
      p('turret', { r: down(lx, ly) }); p('bay', { s: .05 * sin(t * 5) });
    },
    moves: {
      intro: { wind: 1.1, hit: .15, rest: .5, w: { wing: { r: .3, sx: -.3 }, pod: { y: -14, r: -.5 }, body: { s: -.08 } }, s: { wing: { r: -.08, sx: .06 }, pod: { y: 5, r: .2 }, body: { s: .07 }, door: { x: 6 } }, lit: ['turret'], sfx: 'servo', hitSfx: 'roar', shake: 5 },
      // pods pull back and swing onto you, then hammer in turns
      guns: { wind: .55, hit: .08, hold: .8, rest: .35, w: { pod: { y: -10, s: .14 }, wing: { r: -.1 }, body: { y: -5 } }, s: { pod: { y: 2 } }, lit: ['pod'], charge: [{ at: 'gun', color: '#ffb700', r: 8 }], sfx: 'charge', live(p, t) { p('pod+', { y: -abs(sin(t * 19.6)) * 5 }); p('pod-', { y: -abs(cos(t * 19.6)) * 5 }); } },
      // nose turret draws in and swells, then punches out
      fan: { wind: .45, hit: .07, rest: .25, w: { turret: { y: -7, s: .3 }, body: { y: -4, s: -.03 } }, s: { turret: { y: 6, s: .05 }, body: { y: 4 } }, lit: ['turret'], charge: [{ at: 'muzzle', color: '#ff2f7d', r: 12 }], sfx: 'charge' },
      // wings cup, pods splay out, rotors scream
      ring: { wind: .65, hit: .1, hold: .15, rest: .45, w: { wing: { r: .22, sx: -.14 }, pod: { r: -.8, x: 4 }, rotor: { s: .45 }, body: { s: -.07 } }, s: { wing: { r: -.16, sx: .08 }, pod: { r: -1.3, x: 5 }, rotor: { s: .3 }, body: { s: .12 } }, lit: ['rotor', 'bay'], charge: [{ at: 'bay', color: '#12b5f5', r: 18 }], sfx: 'charge', hitSfx: 'zap' },
      // belly hatch slides open over the marked lane and the bombs go
      bomb: { wind: 1, hit: .1, hold: .45, rest: .5, w: { door: { x: 8 }, bay: { s: .5 }, wing: { r: -.2 }, pod: { y: -8 }, body: { y: -10, s: -.04 } }, s: { door: { x: 9 }, bay: { s: .8, y: 6 }, wing: { r: .12 }, body: { y: 7 } }, lit: ['bay'], charge: [{ at: 'bay', color: '#ff6a13', r: 13 }], sfx: 'servo', hitSfx: 'missile', shake: 4, live(p, t) { p('bay', { s: .3 * sin(t * 30) }); } }
    }
  });
  MINIS.mini_gunship = function* (e, a) {
    yield* a.move(e, 'intro'); yield .2;
    let n = 0; while (true) {
      yield* a.move(e, 'guns');
      for (let i = 0; i < 5; i++) { for (const n of ['gun-', 'gun+']) { const q = a.from(e, n); a.shot(q.x, q.y, a.aim(q), 190, 'needle', C.yellow); } yield .16; }
      a.go(e, 110 + Math.random() * 260, 110 + Math.random() * 60);
      for (let i = 0; i < 3; i++) { yield* a.move(e, 'fan', { wind: i ? .26 : .5 }); a.fan(a.from(e, 'muzzle'), 7, 1.5, 135 + i * 22, 'orb', C.pink); } yield .15;
      yield* a.move(e, 'ring'); a.ring(a.from(e, 'bay'), 16, 115, 'orb', C.cyan); yield .3;
      if (n++ % 2) continue; // a bombing run every other round
      const x = clamp(a.px(), 70, W - 70); a.go(e, x, 115, 4); yield .5;
      a.mark({ shape: 'lane', x1: x, y1: 140, x2: x, y2: 700, w: 74, t: 1, hit: .16, fx: 'boom' }); yield* a.move(e, 'bomb'); yield .5;
    }
  };

  // Pinchy: the claws are rebuilt with a thumb that snaps, and a piston that stretches for the slam
  rig('mini_crab', {
    joints: {
      leg1: { at: [20, -11], parts: [0, 1], z: 4 }, leg2: { at: [21, 1], parts: [2, 3], z: 4.1 }, leg3: { at: [19, 11], parts: [4, 5], z: 4.2 },
      arm: { at: [22, 15], parts: [6, 7], z: 6 }, claw: { at: [34, 24], in: 'arm', z: 9 }, thumb: { at: [34, 25], in: 'claw', z: 9.5 }, rod: { at: [40, 30], in: 'claw', z: 2 },
      eye: { at: [8, 14], parts: [12, 13, 14, 15], z: 15 }, mouth: { at: [0, -5], parts: [16], z: 16 }
    },
    drop: [8, 9],
    extra(k) {
      k.j('claw'); k.m('a', 9, [31, 21, 48, 18, 54, 32, 44, 45, 45, 32, 39, 29, 33, 28]);
      k.j('thumb'); k.m('a', 9.5, [30, 22, 37, 25, 38, 33, 35, 43, 27, 32]);
      k.j('rod'); k.B('w', 2, 40, -7, 8, 74);
    },
    hits: [[0, -4, 24], [41, 31, 13, 'claw']],
    points: { claw: ['claw', 43, 42], mouth: ['mouth', 0, 8] },
    idle(p, t, e) {
      const l = e.lean || 0, run = min(1, abs(e.vx || 0) / 90), f = 4.5 + run * 11 + amount(doing(e, 'intro')) * 9;
      p('rod', { sy: -.95 });
      p('body', { y: sin(t * 2.4) * 1.5, r: l * .09, ry: l * .3 });
      // legs step one after another, the two sides out of phase
      for (let i = 0; i < 3; i++) { const j = 'leg' + (i + 1); p(j + '+', { r: sin(t * f - i * 1.9) * (.11 + run * .14), x: cos(t * f - i * 1.9) * run * 1.5 }); p(j + '-', { r: sin(t * f - i * 1.9 + P) * (.11 + run * .14), x: cos(t * f - i * 1.9 + P) * run * 1.5 }); }
      p('arm+', { r: sin(t * 1.7) * .1 }); p('arm-', { r: sin(t * 1.7 + 2) * .1 });
      p('thumb+', { r: -.28 * max(0, sin(t * 3.1)) ** 4 }); p('thumb-', { r: -.28 * max(0, sin(t * 3.1 + 2.5)) ** 4 });
      for (const s of ['eye+', 'eye-']) p(s, { x: (e.lx || 0) * 3 * (s === 'eye-' ? -1 : 1), y: sin(t * 3 + (s === 'eye-' ? 1.5 : 0)) * 1.2 });
      p('mouth', { sy: sin(t * 7) * .15 });
    },
    moves: {
      intro: { wind: 1, hit: .12, hold: .25, rest: .5, w: { arm: { r: -1.1 }, claw: { r: -.3, s: .12 }, thumb: { r: .6 }, eye: { y: 6, s: .2 }, body: { y: -8, s: -.05 } }, s: { arm: { r: -.6 }, thumb: { r: -.25 }, eye: { y: 3 }, body: { s: .06 } }, lit: ['eye', 'claw'], sfx: 'servo', hitSfx: 'slam', shake: 6, live(p, t) { p('thumb', { r: max(0, sin(t * 26)) * .6 }); } },
      // claws open wide at you and chatter while they spit
      spray: { wind: .55, hit: .08, hold: 1.2, rest: .4, w: { arm: { r: -.55 }, claw: { r: -.15, y: -4 }, thumb: { r: .8 }, body: { y: -6 } }, s: { arm: { r: -.25 }, claw: { r: .1, y: 4 }, thumb: { r: .45 }, body: { y: 3 } }, lit: ['claw', 'thumb'], charge: [{ at: 'claw', color: '#ff6a13', r: 9 }], sfx: 'charge', live(p, t) { p('thumb', { r: sin(t * 48) * .22 }); p('claw+', { y: -abs(sin(t * 24)) * 5 }); p('claw-', { y: -abs(cos(t * 24)) * 5 }); } },
      // both claws go up, the mouth plate gapes and lobs
      lob: { wind: .55, hit: .08, hold: .1, rest: .4, w: { arm: { r: -.95 }, thumb: { r: .35 }, mouth: { sy: 1.6, sx: .25, y: 3 }, body: { y: -9, s: -.05 } }, s: { arm: { r: -1.2 }, mouth: { sy: .8, y: 8 }, body: { y: 8, s: .07 } }, lit: ['mouth'], charge: [{ at: 'mouth', color: '#ffb700', r: 14 }], sfx: 'charge', hitSfx: 'punch' },
      // one claw goes high and shudders, then shoots down its piston onto the marked spot
      slam: { wind: .9, hit: .1, hold: .28, rest: .6, w: { 'arm*': { r: -1, y: -8 }, 'claw*': { r: -.3, s: .3, z: 24 }, 'thumb*': { r: .85 }, 'arm!': { r: .15 }, body: { r: .1, x: -5, y: -5 }, eye: { y: 3 } }, s: { 'claw*': { x: 26, y: 156, s: .3 }, 'rod*': { sy: 1.85, r: -.17 }, 'thumb*': { r: -.2 }, body: { r: -.08, y: 9 } }, lit: ['eye'], sfx: 'servo', hitSfx: 'slam', shake: 8 },
      // claws cocked wide, then a clap across the front
      snap: { wind: .6, hit: .09, hold: .12, rest: .45, w: { arm: { r: -1.3 }, claw: { r: -.4, s: .15 }, thumb: { r: .9 }, body: { y: -5 } }, s: { arm: { r: .6 }, claw: { r: .35, x: -5 }, thumb: { r: -.3 }, body: { y: 7 } }, lit: ['claw', 'thumb'], charge: [{ at: 'claw', color: '#ff2f7d', r: 10 }], sfx: 'servo', hitSfx: 'slam', shake: 5 }
    }
  });
  MINIS.mini_crab = function* (e, a) {
    yield* a.move(e, 'intro'); yield .3;
    let s = 1, n = 0; while (true) {
      a.go(e, 240 + s * 130, 120); s = -s;
      if (n++ % 2) { for (let k = 0; k < 2; k++) { yield* a.move(e, 'snap', { wind: k ? .45 : .6 }); for (const c of ['claw-', 'claw+']) a.fan(a.from(e, c), 5, 1.1, 150 + k * 20, 'shard', C.orange); yield .15; } }
      else { yield* a.move(e, 'spray'); for (let i = 0; i < 9; i++) { const l = a.from(e, 'claw-'), r = a.from(e, 'claw+'); a.shot(l.x, l.y, DOWN + .5 - i * .1, 165, 'shard', C.orange); a.shot(r.x, r.y, DOWN - .5 + i * .1, 165, 'shard', C.orange); yield .13; } }
      yield* a.move(e, 'lob', { wind: .45 }); for (let i = 0; i < 3; i++) { const q = a.from(e, 'mouth'); a.shot(q.x, q.y, DOWN + (i - 1) * .5, 110, 'big', C.yellow, { boom: { t: .9, n: 8, v: 130, type: 'orb', color: C.pink } }); } yield .35;
      const side = a.px() > e.x ? 1 : -1; a.mark({ r: 52, t: .9, on: e, dx: side * 68, dy: 190 }); yield* a.move(e, 'slam', { side }); yield .1; a.ring({ x: e.x + side * 68, y: e.y + 190 }, 9, 120, 'orb', C.yellow); yield .4;
    }
  };

  // The Overseer: six spikes, an iris that follows you, and lids
  const SP = [0, 1, 2, 3, 4, 5], eyeJoints = {};
  for (const i of SP) eyeJoints['sp' + i] = { at: [0, 0], parts: [i], z: 4 };
  const all = o => Object.fromEntries(SP.map(i => ['sp' + i, o])), spikes = SP.map(i => 'sp' + i), shut = k => ({ lidt: { sy: 4.6 * k }, lidb: { sy: 4.6 * k } });
  rig('mini_eye', {
    joints: { ...eyeJoints, iris: { at: [0, 3], parts: [8, 9], z: 14 }, lidt: { at: [0, -18], z: 19 }, lidb: { at: [0, 20], z: 19 } },
    extra(k) {
      k.j('lidt'); k.p('a', 19, [-21, -14.6, -18, -16.6, -11, -17.9, 0, -18.4, 11, -17.9, 18, -16.6, 21, -14.6, 10, -14.5, 0, -14.1, -10, -14.5]); k.p('b', 19.5, [-21, -14.6, -10, -14.5, 0, -14.1, 10, -14.5, 21, -14.6, 10, -13.8, 0, -13.4, -10, -13.8]);
      k.j('lidb'); k.p('a', 19, [-21, 16.6, -18, 18.6, -11, 19.9, 0, 20.4, 11, 19.9, 18, 18.6, 21, 16.6, 10, 16.5, 0, 16.1, -10, 16.5]); k.p('b', 19.5, [-21, 16.6, -10, 16.5, 0, 16.1, 10, 16.5, 21, 16.6, 10, 15.8, 0, 15.4, -10, 15.8]);
    },
    hits: [[0, 0, 31], ...SP.map(i => [cos(i / 6 * TAU + .26) * 38, sin(i / 6 * TAU + .26) * 38, 7, 'sp' + i])],
    points: { pupil: ['iris', 0, 4] },
    idle(p, t, e) {
      const g = e.aim, x = g === undefined || g === null ? e.lx || 0 : cos(g), y = g === undefined || g === null ? e.ly ?? 1 : sin(g), l = e.lean || 0;
      p('body', { y: sin(t * 1.9) * 2.5, s: sin(t * 3.8) * .02, ry: l * .3 });
      for (const i of SP) p('sp' + i, { s: sin(t * 3 - i * 1.047) * .09, r: sin(t * 1.3 + i * .6) * .08 });
      p('iris', { x: x * 6.5, y: y * 5 - 1, s: sin(t * 2.7) * .05, sx: -abs(x) * .08 });
      const b = (t + 1) % 3.4, c = b < .22 ? sin(b / .22 * P) : 0; if (c && !(e.acts || []).length) { p('lidt', { sy: 4.6 * c }); p('lidb', { sy: 4.6 * c }); }
    },
    moves: {
      intro: { wind: 1.1, hit: .14, hold: .2, rest: .6, w: { ...all({ s: -.24, r: -.7 }), ...shut(1), body: { s: -.08 } }, s: { ...all({ s: .34, r: .2 }), iris: { s: .25 }, body: { s: .08 } }, lit: ['iris'], sfx: 'servo', hitSfx: 'roar', shake: 6 },
      // spikes draw in, then stab out and turn for as long as it sprays
      bloom: { wind: .65, hit: .1, hold: 4, rest: .5, w: { ...all({ s: -.2, r: -.45 }), ...shut(.45), iris: { s: -.3 }, body: { s: -.07 } }, s: { ...all({ s: .26 }), iris: { s: .2 }, body: { s: .05 } }, lit: [...spikes], charge: [{ at: 'pupil', color: '#9b4dff', r: 12 }], sfx: 'charge', live(p, t) { for (const i of SP) p('sp' + i, { r: (t * 1.5) % (P * 2), s: .07 * sin(t * 11 - i * 2.1) }); p('iris', { s: .1 * sin(t * 19) }); } },
      // squints down to a slit, iris tightening, then glares wide: the beam
      glare: { wind: .8, hit: .08, hold: .5, rest: .5, w: { lidt: { sy: 2.7 }, lidb: { sy: 2.7 }, iris: { s: -.4 }, ...all({ r: .5, s: -.08 }), body: { s: -.05, y: -6 } }, s: { iris: { s: .35 }, ...all({ r: -.1, s: .3 }), body: { s: .1, y: 4 } }, lit: ['iris'], charge: [{ at: 'pupil', color: '#ff2f7d', r: 10 }], sfx: 'charge', live(p, t) { p('iris', { x: sin(t * 70), s: .06 * sin(t * 50) }); p('body', { x: sin(t * 63) * 1.2 }); } },
      // screws the eye shut, spikes wind back, then everything bursts out at once
      burst: { wind: .65, hit: .1, hold: .15, rest: .5, w: { ...shut(1), ...all({ r: -.9, s: -.18 }), body: { s: -.16 } }, s: { ...all({ r: .25, s: .42 }), iris: { s: .4 }, body: { s: .16 } }, lit: [...spikes], sfx: 'charge', hitSfx: 'zap', shake: 5 },
      blink: { wind: .16, hit: .08, hold: .1, rest: .2, w: shut(1), s: shut(1) }
    }
  });
  MINIS.mini_eye = function* (e, a) {
    yield* a.move(e, 'intro'); yield .3;
    let t = 0; while (true) {
      yield* a.move(e, 'bloom', { wind: .55 }); for (let i = 0; i < 40; i++) { a.ring(e, 4, 120, 'orb', i % 2 ? C.violet : C.pink, t += .17); yield .1; }
      a.act(e, 'blink'); yield .1; a.go(e, 120 + Math.random() * 240, 130); yield .4;
      const g = e.aim = a.aim(e); a.laser(e, { ang: g, w: 18, warn: .8, life: .5, on: 'pupil' }); yield* a.move(e, 'glare'); yield .5; e.aim = null;
      yield* a.move(e, 'burst'); a.ring(e, 20, 140, 'star', C.cyan); yield .1;
    }
  };
}
