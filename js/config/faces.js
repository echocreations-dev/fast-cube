/**
 * Face and notation definitions for the 3x3 cube.
 * Colors follow the classic Western scheme: F green, B blue, U yellow, D white, R red, L orange.
 */
export const FACES = [
  { id: 'F', name: 'Front', colorName: 'Green', hex: '#10b981', threeColor: 0x10b981, axis: 'z', layer: 1, cwDir: -1, normal: new THREE.Vector3(0, 0, 1) },
  { id: 'B', name: 'Back', colorName: 'Blue', hex: '#2563eb', threeColor: 0x2563eb, axis: 'z', layer: -1, cwDir: 1, normal: new THREE.Vector3(0, 0, -1) },
  { id: 'U', name: 'Up', colorName: 'Yellow', hex: '#facc15', threeColor: 0xfacc15, axis: 'y', layer: 1, cwDir: -1, normal: new THREE.Vector3(0, 1, 0) },
  { id: 'D', name: 'Down', colorName: 'White', hex: '#ffffff', threeColor: 0xf8fafc, axis: 'y', layer: -1, cwDir: 1, normal: new THREE.Vector3(0, -1, 0) },
  { id: 'R', name: 'Right', colorName: 'Red', hex: '#ef4444', threeColor: 0xef4444, axis: 'x', layer: 1, cwDir: -1, normal: new THREE.Vector3(1, 0, 0) },
  { id: 'L', name: 'Left', colorName: 'Orange', hex: '#f97316', threeColor: 0xf97316, axis: 'x', layer: -1, cwDir: 1, normal: new THREE.Vector3(-1, 0, 0) }
];
