// Counts visits to the public page with GoatCounter: one count when the game is opened, one when a first level is started.
// No cookies, nothing about the player or their save is sent. Only pack.py adds this file, and it only runs on the public address.
// SITE is the name chosen at goatcounter.com (SITE.goatcounter.com). Empty: nothing is counted.
{
  const SITE = 'upgradeupgradeupgrade', HOME = 'telkaah.github.io', KEY = 'doodle-mech-nocount';
  let off = false;
  try { // open the page once with #nocount to leave your own visits out in this browser, and with #count to be counted again
    if (location.hash === '#nocount') localStorage.setItem(KEY, '1'); if (location.hash === '#count') localStorage.removeItem(KEY);
    off = !!localStorage.getItem(KEY);
  } catch { off = location.hash === '#nocount'; }
  if (SITE && !off && location.hostname === HOME && !navigator.webdriver) {
    const send = (p, t, event) => { const q = new URLSearchParams({ p, t, r: document.referrer, s: [screen.width, screen.height, devicePixelRatio || 1].join(), rnd: Math.random().toString(36).slice(2) }); if (event) q.set('e', 'true'); new Image().src = `https://${SITE}.goatcounter.com/count?${q}`; };
    send('/doodle-mech/', 'Game opened');
    const wait = setInterval(() => { if (window.DM && DM.mode === 'play') { clearInterval(wait); send('started-playing', 'Started playing', true); } }, 1000);
  }
}
