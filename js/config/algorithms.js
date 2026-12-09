/**
 * Standard CFOP / Roux formulas that the right-hand drill library shows.
 */
export const ACADEMIC_ALGORITHMS = [
  {
    group: 'CFOP · Fundamental Triggers & F2L',
    name: 'Sexy Move (Righty Trigger)',
    tag: 'Trigger',
    desc: 'Core building block of F2L, OLL, and PLL. Repeats every 6 cycles.',
    alg: "R U R' U'"
  },
  {
    group: 'CFOP · Fundamental Triggers & F2L',
    name: 'Sledgehammer',
    tag: 'F2L / OLL',
    desc: 'Inserts an F2L pair while orienting top-layer edges.',
    alg: "R' F R F'"
  },
  {
    group: 'CFOP · Fundamental Triggers & F2L',
    name: 'F2L Right Slot Insert',
    tag: 'F2L',
    desc: 'Pairs and inserts a separated corner-edge pair into Front-Right.',
    alg: "U R U' R' U' F' U F"
  },
  {
    group: 'CFOP · OLL (Orient Last Layer)',
    name: 'OLL 45 — FRURUF (Line to Cross)',
    tag: 'OLL',
    desc: 'Orients top yellow edges from a horizontal bar into a full Yellow Cross.',
    alg: "F R U R' U' F'"
  },
  {
    group: 'CFOP · OLL (Orient Last Layer)',
    name: 'OLL 27 — Sune',
    tag: 'OLL',
    desc: 'Most famous OLL algorithm: twists 3 top corners clockwise.',
    alg: "R U R' U R U2 R'"
  },
  {
    group: 'CFOP · OLL (Orient Last Layer)',
    name: 'OLL 26 — Anti-Sune',
    tag: 'OLL',
    desc: 'Twists 3 top corners counter-clockwise to complete Yellow top.',
    alg: "R U2 R' U' R U' R'"
  },
  {
    group: 'CFOP · PLL (Permute Last Layer)',
    name: 'PLL — T-Permutation',
    tag: 'PLL',
    desc: 'Swaps two adjacent right corners and two opposite edges.',
    alg: "R U R' U' R' F R2 U' R' U' R U R' F'"
  },
  {
    group: 'CFOP · PLL (Permute Last Layer)',
    name: 'PLL — Ua-Permutation (3-Edge Cycle)',
    tag: 'PLL',
    desc: 'Cycles 3 top-layer edges counter-clockwise after corners are solved.',
    alg: "R U' R U R U R U' R' U' R2"
  },
  {
    group: 'Roux · Last Six Edges (LSE)',
    name: 'M-Slice Edge Flip (EO)',
    tag: 'Roux',
    desc: 'Orients bad edges on U/D layers using pure M and U slice turns.',
    alg: "M' U M' U2 M U M"
  }
];
