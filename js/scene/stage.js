/**
 * Three.js scene, camera, renderer, orbit controls and studio lighting.
 */
import { state } from '../core/state.js';
import { dom } from '../core/dom.js';

export const scene = new THREE.Scene();

export const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
export const DEFAULT_CAM_DISTANCE = 9.0;
camera.position.set(5.4, 4.6, 5.7);
camera.lookAt(0, 0, 0);

export const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputEncoding = THREE.sRGBEncoding;
// Linear tone mapping keeps the sticker colors saturated.
// ACES filmic made every face look pale.
renderer.toneMapping = THREE.LinearToneMapping;
renderer.toneMappingExposure = 1.0;
dom.canvasContainer.appendChild(renderer.domElement);

export const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.enablePan = false;
controls.minDistance = 4.6;
controls.maxDistance = 30.0;
// Full 360-degree free spherical rotation in all directions (top, bottom, sides)
controls.minPolarAngle = 0;
controls.maxPolarAngle = Math.PI;
controls.minAzimuthAngle = -Infinity;
controls.maxAzimuthAngle = Infinity;
controls.autoRotate = state.autoRotate;
controls.autoRotateSpeed = 0.85;

// Light budget stays near 1.0 on the lit faces: more light washes colors out.
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x8fa6c4, 0.55);
hemiLight.position.set(0, 10, 0);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xffffff, 0.52);
keyLight.position.set(7, 11, 8);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xdfeaff, 0.26);
fillLight.position.set(-8, -4, -6);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffffff, 0.18);
rimLight.position.set(-4, 8, -9);
scene.add(rimLight);
