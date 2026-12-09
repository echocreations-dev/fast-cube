/**
 * Academic curricula for the three training methods: CFOP, Beginner (LBL) and Roux.
 */
export const CURRICULA = {
  CFOP: {
    name: 'CFOP (Fridrich)',
    stages: [
      {
        id: 'CROSS',
        code: '1. Cross',
        title: 'White Cross (Bottom)',
        desc: 'Align all 4 white edge pieces on D face matching F, R, B, L centers.',
        formula: "F R' D' R F2"
      },
      {
        id: 'F2L',
        code: '2. F2L',
        title: 'First Two Layers (4 Pairs)',
        desc: 'Pair bottom-layer corners with middle-layer edges simultaneously.',
        formula: "U R U' R' U' F' U F"
      },
      {
        id: 'OLL',
        code: '3. OLL',
        title: 'Orient Last Layer (Yellow Top)',
        desc: 'Make the entire top U-face solid Yellow using OLL algorithms.',
        formula: "F R U R' U' F'"
      },
      {
        id: 'PLL',
        code: '4. PLL',
        title: 'Permute Last Layer',
        desc: 'Cycle top-layer corners and edges into solved positions without disturbing Yellow.',
        formula: "R U R' U' R' F R2 U' R' U' R U R' F'"
      }
    ]
  },
  LBL: {
    name: 'Beginner (Layer-by-Layer)',
    stages: [
      {
        id: 'CROSS',
        code: '1. White Cross',
        title: 'Bottom Cross',
        desc: 'Form a plus (+) on the White bottom face aligned with side centers.',
        formula: "F2 U R' L F2"
      },
      {
        id: 'CORNERS',
        code: '2. First Layer',
        title: 'White Corners (Righty Alg)',
        desc: 'Insert the 4 white corners using the fundamental 4-move trigger.',
        formula: "R U R' U'"
      },
      {
        id: 'EDGES',
        code: '3. Second Layer',
        title: 'Middle Layer Edges',
        desc: 'Insert non-yellow edges left or right into the equator layer.',
        formula: "U R U' R' U' F' U F"
      },
      {
        id: 'LL',
        code: '4. Last Layer',
        title: 'Yellow Cross, Corners & Edges',
        desc: 'Orient top yellow cross, position corners (Niklas), and finish.',
        formula: "R U R' U R U2 R'"
      }
    ]
  },
  ROUX: {
    name: 'Roux Blockbuilding',
    stages: [
      {
        id: 'FB',
        code: '1. First Block',
        title: 'Left 1×2×3 Block',
        desc: 'Build a 1×2×3 block on the bottom-left (DL) face.',
        formula: "L' U' L F' L F"
      },
      {
        id: 'SB',
        code: '2. Second Block',
        title: 'Right 1×2×3 Block',
        desc: 'Build the opposite 1×2×3 block on DR using R, r, M, U moves.',
        formula: "R U R' U' R U R'"
      },
      {
        id: 'CMLL',
        code: '3. CMLL',
        title: 'Corners of Last Layer',
        desc: 'Solve top 4 corners simultaneously while ignoring M-slice.',
        formula: "R U2 R' U' R U' R'"
      },
      {
        id: 'LSE',
        code: '4. LSE (M-Slice)',
        title: 'Last Six Edges',
        desc: 'Orient and permute the remaining 6 edges using only M and U.',
        formula: "M' U M' U2 M U M"
      }
    ]
  }
};
