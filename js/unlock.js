// What is open yet once the game is complete (build.js comes first). Every early era adds something: the player buys the era, the new thing comes with it.
// Nobody can get stuck: the same things open one level later without the upgrade, and a defeat opens the next ones early (main.js, endLevel).
const Unlock = {};
{
  const NEWS = { // era step: what it brings. key, name, one line, icon
    1: [['main', 'Arsenal', 'Buy new main guns with bolts.', 'ico_gatling'], ['levels', 'Level replay', 'Play any cleared level again.', 'ico_world']],
    2: [['side', 'Side systems', 'Missiles, shields and more beside your main gun.', 'shot_missile'], ['chassis', 'Chassis', 'More hull, speed, bombs and damage.', 'ico_hull']],
    3: [],
    4: [['bot', 'Helpers', 'Small robots that fly with you.', 'bot_buzz']],
    5: [['mods', 'Field mods', 'Elites drop two. Fly into one, it lasts the level.', 'ico_graze']]
  }, LAST = 5, STEP = {}; for (const n in NEWS) for (const [k] of NEWS[n]) STEP[k] = +n;
  const floor = S => Math.min(...Object.values(S.era));
  Unlock.LAST = LAST;
  Unlock.owed = S => !!S.built && S.cleared > 0 && Object.values(S.era).every(v => !v); // the free first upgrade has been won and not taken yet
  Unlock.stage = S => Math.min(LAST, Math.max(S.stage || 0, floor(S), S.cleared - 1, S.cleared ? 1 : 0));
  // what a save already owns stays in the shop, whatever stage it is at
  Unlock.has = (key, S) => Unlock.stage(S) >= STEP[key] || Object.keys(S.lv || {}).some(id => id !== 'pea' && S.lv[id] && ITEMS[id] && ITEMS[id].kind === key);
  // what the step to era n brings, leaving out what is open already
  Unlock.at = (n, S) => (NEWS[n] || []).filter(() => floor(S) < n && (n === 1 || Unlock.stage(S) < n)).map(([key, name, d, icon]) => ({ key, name, d, icon }));
  const list = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
  Unlock.names = (n, S) => list(Unlock.at(n, S).map(u => u.key !== 'main' && u.key !== 'chassis' ? u.name.toLowerCase() : u.name));
  // "New: ..." for everything that opened between two stages
  Unlock.news = (from, to) => { const l = []; for (let n = from + 1; n <= to; n++) l.push(...NEWS[n].map(u => u[1])); return l.length ? `New: ${list(l.map((n, i) => i && n !== 'Arsenal' && n !== 'Chassis' ? n.toLowerCase() : n))}.` : ''; };
  Unlock.icon = key => NEWS[STEP[key]].find(u => u[0] === key)[3];
  Unlock.when = key => STEP[key] === 1 ? 'Opens when you clear level 1.' : `Opens with ${ERA_NAMES[STEP[key]]}, or when you clear level ${STEP[key] + 1}.`;
  // a tab says "New" until it has been visited
  const TAB = { play: ['levels'], arsenal: ['main', 'side', 'bot'], chassis: ['chassis'] };
  Unlock.tab = (t, S) => !TAB[t] || Unlock.has(TAB[t][0], S);
  Unlock.gate = t => TAB[t][0];
  Unlock.fresh = (t, S) => !!TAB[t] && TAB[t].some(k => Unlock.has(k, S) && !(S.seen.open || {})[k]);
  Unlock.newest = (t, S) => TAB[t].find(k => Unlock.has(k, S) && !(S.seen.open || {})[k]);
  Unlock.visit = (t, S) => { for (const k of TAB[t] || []) if (Unlock.has(k, S)) (S.seen.open = S.seen.open || {})[k] = 1; };
  Unlock.all = S => { S.built = 1; S.stage = LAST; S.seen = { ...S.seen, open: Object.fromEntries(Object.keys(STEP).map(k => [k, 1])) }; };
}
