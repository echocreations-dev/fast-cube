/**
 * Beginner CFOP lessons shown in the left side menu.
 * Each entry: group, name, desc (short), alg (runnable).
 * Cross is intuitive; we still give a couple of common cases.
 * Last layer uses 2-look OLL (10 -> here 4 essentials) and 2-look PLL.
 */
export const CFOP_LESSONS = [
  // ---------- White Cross ----------
  {
    group: 'White Cross (intuitive)',
    name: 'Cross basics',
    tag: 'Cross',
    desc: 'Build 4 white edges on D, matching F/R/B/L centers. No fixed algorithm: pair each edge with its center, then flip to bottom.',
    alg: ''
  },
  {
    group: 'White Cross (intuitive)',
    name: 'Flip an edge into the cross',
    tag: 'Cross',
    desc: 'When a white edge sits on top, align it above its slot, then rotate the side face to drop it down.',
    alg: "F R U R' U' F'"
  },
  {
    group: 'White Cross (intuitive)',
    name: 'Fix a misplaced cross edge',
    tag: 'Cross',
    desc: 'Take a wrong edge out of the bottom without breaking the solved ones, then insert it correctly.',
    alg: "R U R' U R U2 R'"
  },

  // ---------- F2L ----------
  {
    group: 'F2L (First Two Layers)',
    name: 'Basic right-slot insert',
    tag: 'F2L',
    desc: 'Pair a corner with its edge on top, then insert into the front-right slot.',
    alg: "U R U' R' U' F' U F"
  },
  {
    group: 'F2L (First Two Layers)',
    name: 'Basic left-slot insert',
    tag: 'F2L',
    desc: 'Mirror of the right insert for the front-left slot.',
    alg: "U' L' U L U F U' F'"
  },
  {
    group: 'F2L (First Two Layers)',
    name: 'Sexy move trigger',
    tag: 'Trigger',
    desc: 'Core 4-move trigger used in F2L, OLL and PLL.',
    alg: "R U R' U'"
  },
  {
    group: 'F2L (First Two Layers)',
    name: 'Sledgehammer',
    tag: 'F2L',
    desc: 'Inserts an F2L pair while setting up the top layer.',
    alg: "R' F R F'"
  },
  {
    group: 'F2L (First Two Layers)',
    name: 'Corner in slot, edge on top',
    tag: 'F2L',
    desc: 'Free a trapped corner without losing the paired edge, then insert.',
    alg: "R U' R' U R U R'"
  },

  // ---------- Last Layer: 2-look OLL ----------
  {
    group: 'Last Layer · 2-look OLL',
    name: 'OLL edges — line (bar)',
    tag: 'OLL',
    desc: 'Orient top edges when they form a horizontal bar.',
    alg: "F R U R' U' F'"
  },
  {
    group: 'Last Layer · 2-look OLL',
    name: 'OLL edges — L shape',
    tag: 'OLL',
    desc: 'Orient top edges when they form an L.',
    alg: "F U R U' R' F'"
  },
  {
    group: 'Last Layer · 2-look OLL',
    name: 'OLL corners — Sune',
    tag: 'OLL',
    desc: 'Twist the last 3 corners clockwise.',
    alg: "R U R' U R U2 R'"
  },
  {
    group: 'Last Layer · 2-look OLL',
    name: 'OLL corners — Anti-Sune',
    tag: 'OLL',
    desc: 'Twist the last 3 corners counter-clockwise.',
    alg: "R U2 R' U' R U' R'"
  },

  // ---------- Last Layer: 2-look PLL ----------
  {
    group: 'Last Layer · 2-look PLL',
    name: 'PLL corners — A perm',
    tag: 'PLL',
    desc: 'Cycle 3 top corners, edges already solved.',
    alg: "R' F R' B2 R F' R' B2 R2"
  },
  {
    group: 'Last Layer · 2-look PLL',
    name: 'PLL edges — Ua perm',
    tag: 'PLL',
    desc: 'Cycle 3 top edges counter-clockwise.',
    alg: "R U' R U R U R U' R' U' R2"
  },
  {
    group: 'Last Layer · 2-look PLL',
    name: 'PLL edges — Ub perm',
    tag: 'PLL',
    desc: 'Cycle 3 top edges clockwise.',
    alg: "R2 U R U R' U' R' U' R' U R'"
  },
  {
    group: 'Last Layer · 2-look PLL',
    name: 'PLL — T perm (adjacent swap)',
    tag: 'PLL',
    desc: 'Swap two adjacent corners and two opposite edges.',
    alg: "R U R' U' R' F R2 U' R' U' R U R' F'"
  }
];
