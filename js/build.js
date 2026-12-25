// The first phase: the game itself is unfinished, and the player adds it part by part. One pixel buys one part. Beating the first boss
// drops enough for whatever is still missing; with every part in place the save is `built` and the eras open (unlock.js, upgrade.js).
const Build = {};
{
  Build.GROUPS = { 'Look and sound': ['sound', 'music', 'world', 'booms'], 'Your mech': ['dash', 'bomb', 'pods', 'settings'], 'The level': ['score', 'foes', 'long', 'boss'] };
  Build.PARTS = {
    sound: { name: 'Sound', d: 'Guns, hits and warnings', icon: 'ico_sound' }, music: { name: 'Music', d: 'A tune for every level', icon: 'ico_static' }, world: { name: 'Background', d: 'A scrapyard to fly over', icon: 'ico_world' }, booms: { name: 'Explosions', d: 'Enemies go out with a bang', icon: 'ico_effects' },
    dash: { name: 'Dash', d: 'Go straight through bullets', icon: 'ico_thruster' }, bomb: { name: 'Bombs', d: 'Clear the whole screen', icon: 'ico_bomb' }, pods: { name: 'Super weapons', d: 'Shoot the gold pod', icon: 'ico_golden' }, settings: { name: 'Settings', d: 'Volume and difficulty', icon: 'ico_menus' },
    score: { name: 'Score', d: 'Points, chains and a progress bar', icon: 'ico_hud' }, foes: { name: 'More enemies', d: 'Four new kinds', icon: 'ico_enemies' }, long: { name: 'Longer level', d: 'Twice the flight', icon: 'ico_slow' }, boss: { name: 'Boss', d: 'Waits at the end', icon: 'boss_compactor' }
  };
  const ALL = Object.keys(Build.PARTS);
  Build.has = (k, S) => !!(S.built || (S.base && S.base[k]));
  Build.left = S => S.built ? [] : ALL.filter(k => !S.base[k]);
  Build.version = S => S.built ? '1.0' : (Math.min(.99, Math.max(.01, 1 - Build.left(S).length / ALL.length))).toFixed(2);
  Build.add = (k, S) => { if (Build.has(k, S) || S.pixels < 1) return false; S.pixels--; S.base[k] = 1; return true; };
  Build.done = S => { if (!S.built && S.cleared > 0 && !Build.left(S).length) S.built = 1; return !!S.built; };
  Build.PAY = 6; // a cleared flight pays at least this much, so two flights cover every part
  Build.prize = (S, inHand) => Math.max(4, Build.left(S).length - inHand); // what the boss drops: enough for all that is missing
  // the level: about 20 seconds, twice that with the Longer level part
  Build.waves = S => {
    const h = k => Build.has(k, S), a = h('foes') ? ['drone v5 2.4', 'tyre a2 3', 'grabber h2 3.2', 'drone b4 2', 'tank l2 3.4', 'baler c1 3.4'] : ['drone v5 2.4', 'drone a4 2.2', 'drone l4 2.4', 'drone b4 2.2', 'drone v7 2.6'];
    const b = !h('long') ? [] : h('foes') ? ['drone v7 2.6', 'tyre b3 3', 'grabber h3 3.2', 'tank l3 3.4'] : ['drone l6 2.4', 'drone a5 1', 'drone b5 2.6', 'drone v9 3']; if (h('pods')) a.splice(2, 0, 'pod 1'); return [...a, ...b];
  };
}
