/**
 * Last-layer cases for the OLL / PLL trainer.
 * Every algorithm uses only the moves the app can turn:
 * faces (U D L R F B), slices (M E S) and wide turns (r l f b u d).
 */
export const OLL_CASES = [
  { id: 'OLL-27', num: 27, name: 'Sune', shape: 'Cross · Corners', alg: "R U R' U R U2 R'" },
  { id: 'OLL-26', num: 26, name: 'Anti-Sune', shape: 'Cross · Corners', alg: "R U2 R' U' R U' R'" },
  { id: 'OLL-21', num: 21, name: 'H (Double Sune)', shape: 'Cross · Corners', alg: "R U R' U R U' R' U R U2 R'" },
  { id: 'OLL-22', num: 22, name: 'Pi', shape: 'Cross · Corners', alg: "R U2 R2' U' R2 U' R2' U2 R" },
  { id: 'OLL-23', num: 23, name: 'U (Headlights)', shape: 'Cross · Corners', alg: "R2 D R' U2 R D' R' U2 R'" },
  { id: 'OLL-24', num: 24, name: 'T (Chameleon)', shape: 'Cross · Corners', alg: "r U R' U' r' F R F'" },
  { id: 'OLL-25', num: 25, name: 'L (Bowtie)', shape: 'Cross · Corners', alg: "F' r U R' U' r' F R" },
  { id: 'OLL-45', num: 45, name: 'T-Shape', shape: 'Cross · Edges', alg: "F R U R' U' F'" },
  { id: 'OLL-33', num: 33, name: 'T-Shape 2', shape: 'Cross · Edges', alg: "R U R' U' R' F R F'" },
  { id: 'OLL-44', num: 44, name: 'P-Shape', shape: 'Cross · Edges', alg: "F U R U' R' F'" },
  { id: 'OLL-43', num: 43, name: 'P-Shape 2', shape: 'Cross · Edges', alg: "F' U' L' U L F" },
  { id: 'OLL-32', num: 32, name: 'W-Shape', shape: 'Cross · Edges', alg: "R U B' U' R' U R B R'" },
  { id: 'OLL-31', num: 31, name: 'W-Shape 2', shape: 'Cross · Edges', alg: "R' U' F U R U' R' F' R" },
  { id: 'OLL-28', num: 28, name: 'Square Shape', shape: 'Corners Only', alg: "r U R' U' r' R U R U' R'" },
  { id: 'OLL-57', num: 57, name: 'H (Edges + Corners)', shape: 'Corners Only', alg: "R U R' U' M' U R U' r'" },
  { id: 'OLL-20', num: 20, name: 'Checkers', shape: 'Edges Only', alg: "r U R' U' M2 U R U' R' U' M'" },
  { id: 'OLL-37', num: 37, name: 'F-Blank', shape: 'Corners Only', alg: "F R' F' R U R U' R'" },
  { id: 'OLL-38', num: 38, name: 'W-Blank', shape: 'Corners Only', alg: "R U R' U R U' R' U' R' F R F'" },
  { id: 'OLL-36', num: 36, name: 'W-Blank 2', shape: 'Corners Only', alg: "L' U' L U' L' U L U L F' L' F" },
  { id: 'OLL-34', num: 34, name: 'C-Shape', shape: 'Corners Only', alg: "R U R2 U' R' F R U R U' F'" },
  { id: 'OLL-35', num: 35, name: 'C-Shape 2', shape: 'Corners Only', alg: "R U2 R2 F R F' R U2 R'" },
  { id: 'OLL-46', num: 46, name: 'Small L', shape: 'Corners Only', alg: "R' U' R' F R F' U R" },
  { id: 'OLL-47', num: 47, name: 'Small L 2', shape: 'Corners Only', alg: "F' L' U' L U L' U' L U F" },
  { id: 'OLL-48', num: 48, name: 'Small L 3', shape: 'Corners Only', alg: "F R U R' U' R U R' U' F'" },
  { id: 'OLL-49', num: 49, name: 'Awkward Shape', shape: 'Corners Only', alg: "r U' r2 U r2 U r2 U' r" },
  { id: 'OLL-50', num: 50, name: 'Awkward Shape 2', shape: 'Corners Only', alg: "r' U r2 U' r2 U' r2 U r'" },
  { id: 'OLL-51', num: 51, name: 'Bottle Shape', shape: 'Corners Only', alg: "F U R U' R' U R U' R' F'" },
  { id: 'OLL-52', num: 52, name: 'Bottle Shape 2', shape: 'Corners Only', alg: "R U R' U R U' B U' B' R'" },
  { id: 'OLL-53', num: 53, name: 'Cross Dot', shape: 'Dot', alg: "r' U' R U' R' U R U' R' U2 r" },
  { id: 'OLL-54', num: 54, name: 'Cross Dot 2', shape: 'Dot', alg: "r U R' U R U' R' U R U2 r'" }
];

export const PLL_CASES = [
  { id: 'PLL-Aa', num: 'Aa', name: 'A (a) Perm', shape: 'Corners', alg: "R' F R' B2 R F' R' B2 R2" },
  { id: 'PLL-Ab', num: 'Ab', name: 'A (b) Perm', shape: 'Corners', alg: "R B' R F2 R' B R F2 R2" },
  { id: 'PLL-E', num: 'E', name: 'E Perm', shape: 'Corners', alg: "R' U' R' D' R U' R' D R U R' D' R U R' D R2" },
  { id: 'PLL-T', num: 'T', name: 'T Perm', shape: 'Corners + Edges', alg: "R U R' U' R' F R2 U' R' U' R U R' F'" },
  { id: 'PLL-F', num: 'F', name: 'F Perm', shape: 'Corners + Edges', alg: "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R" },
  { id: 'PLL-Ja', num: 'Ja', name: 'J (a) Perm', shape: 'Corners + Edges', alg: "R' U L' U2 R U' R' U2 R L" },
  { id: 'PLL-Jb', num: 'Jb', name: 'J (b) Perm', shape: 'Corners + Edges', alg: "R U R' F' R U R' U' R' F R2 U' R'" },
  { id: 'PLL-Ra', num: 'Ra', name: 'R (a) Perm', shape: 'Corners + Edges', alg: "R U' R' U' R U R D R' U' R D' R' U2 R'" },
  { id: 'PLL-Rb', num: 'Rb', name: 'R (b) Perm', shape: 'Corners + Edges', alg: "R2 F R U R U' R' F' R U2 R' U2 R" },
  { id: 'PLL-Ua', num: 'Ua', name: 'U (a) Perm', shape: 'Edges', alg: "R U' R U R U R U' R' U' R2" },
  { id: 'PLL-Ub', num: 'Ub', name: 'U (b) Perm', shape: 'Edges', alg: "R2 U R U R' U' R' U' R' U R'" },
  { id: 'PLL-H', num: 'H', name: 'H Perm', shape: 'Edges', alg: "M2 U M2 U2 M2 U M2" },
  { id: 'PLL-Z', num: 'Z', name: 'Z Perm', shape: 'Edges', alg: "M2 U M2 U M' U2 M2 U2 M' U2" },
  { id: 'PLL-V', num: 'V', name: 'V Perm', shape: 'Corners + Edges', alg: "R' U R' U' y R' F' R2 U' R' U R' F R F" },
  { id: 'PLL-Y', num: 'Y', name: 'Y Perm', shape: 'Corners + Edges', alg: "F R U' R' U' R U R' F' R U R' U' R' F R F'" },
  { id: 'PLL-Na', num: 'Na', name: 'N (a) Perm', shape: 'Corners + Edges', alg: "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'" },
  { id: 'PLL-Nb', num: 'Nb', name: 'N (b) Perm', shape: 'Corners + Edges', alg: "R' U R U' R' F' U' F R U R' F R' F' R U' R" },
  { id: 'PLL-Ga', num: 'Ga', name: 'G (a) Perm', shape: 'Corners + Edges', alg: "R2 U R' U R' U' R U' R2 U' D R' U R D'" },
  { id: 'PLL-Gb', num: 'Gb', name: 'G (b) Perm', shape: 'Corners + Edges', alg: "R' U' R U D' R2 U R' U R U' R U' R2 D" },
  { id: 'PLL-Gc', num: 'Gc', name: 'G (c) Perm', shape: 'Corners + Edges', alg: "R2 U' R U' R U R' U R2 U D' R U' R' D" },
  { id: 'PLL-Gd', num: 'Gd', name: 'G (d) Perm', shape: 'Corners + Edges', alg: "R U R' U' D R2 U' R U' R' U R' U R2 D'" }
];
