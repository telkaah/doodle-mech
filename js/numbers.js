// What each item does at each level: damage a second to one enemy and to a group of five, share of falling bullets it stops (%), missiles in orbit, seconds between repairs.
// Written by tools/numbers.js. Do not edit.
const NUMBERS = {
  "pea":[{"one":35,"group":60},{"one":50,"group":95},{"one":75,"group":125},{"one":100,"group":160},{"one":145,"group":245}],
  "gatling":[{"one":60,"group":95},{"one":80,"group":120},{"one":125,"group":200},{"one":150,"group":240},{"one":170,"group":275}],
  "scatter":[{"one":70,"group":105},{"one":105,"group":150},{"one":140,"group":200},{"one":175,"group":260},{"one":220,"group":320}],
  "prism":[{"one":45,"group":95},{"one":70,"group":150},{"one":95,"group":210},{"one":120,"group":280},{"one":210,"group":475}],
  "tesla":[{"one":80,"group":145},{"one":100,"group":245},{"one":120,"group":355},{"one":140,"group":465},{"one":160,"group":530}],
  "saw":[{"one":45,"group":80},{"one":100,"group":135},{"one":115,"group":155},{"one":150,"group":255},{"one":200,"group":385}],
  "rail":[{"one":45,"group":125},{"one":60,"group":160},{"one":130,"group":235},{"one":150,"group":275},{"one":255,"group":440}],
  "missiles":[{"one":25,"group":25},{"one":45,"group":45},{"one":70,"group":70},{"one":95,"group":95},{"one":180,"group":180}],
  "shieldmis":[{"group":25,"orbit":3},{"group":45,"orbit":4},{"group":65,"orbit":5},{"group":90,"stops":5,"orbit":6},{"group":230,"stops":8,"orbit":7}],
  "mortar":[{"one":20,"group":20},{"one":30,"group":30},{"one":40,"group":85},{"one":110,"group":185},{"one":145,"group":295}],
  "fists":[{"one":40,"group":85},{"one":60,"group":130},{"one":75,"group":170},{"one":105,"group":230},{"one":270,"group":560}],
  "ball":[{"group":30,"stops":17},{"group":40,"stops":18},{"group":60,"stops":24},{"group":65,"stops":16},{"group":185,"stops":31}],
  "static":[{},{},{},{},{"group":70}],
  "buzz":[{"one":25,"group":25},{"one":35,"group":35},{"one":45,"group":50},{"one":60,"group":60},{"one":80,"group":80}],
  "patch":[{"repair":30},{"repair":26},{"repair":22},{"repair":18},{"repair":14}],
  "magnus":[{},{},{},{},{}],
  "bulwark":[{"stops":20},{"stops":27},{"stops":27},{"stops":27},{"stops":27}],
  "zapper":[{},{"stops":8},{"stops":10},{"stops":16},{"stops":27}],
  "dozer":[{"one":25,"group":30},{"one":40,"group":45},{"one":55,"group":65},{"one":75,"group":90},{"one":95,"group":120}]};
