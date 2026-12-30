import { ACESFilmicToneMapping, DirectionalLight, PCFSoftShadowMap, PMREMGenerator, WebGLRenderer, type Scene } from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/** Studio light shared by the live stage and the catalogue pictures, so both show the same object. */
export function studio(canvas: HTMLCanvasElement, scene: Scene, preserve = false) {
  const gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: preserve, powerPreference: "high-performance" });
  gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = 0.95; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFSoftShadowMap;
  const pm = new PMREMGenerator(gl), room = new RoomEnvironment(), env = pm.fromScene(room, 0.03);
  scene.environment = env.texture; scene.environmentIntensity = 0.42; pm.dispose(); room.dispose();
  const key = new DirectionalLight("#fff4e6", 2.5); key.position.set(-4, 9, 6); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6; key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 24 });
  const rim = new DirectionalLight("#dfe9ff", 1.1); rim.position.set(6, 4, -5);
  scene.add(key, rim);
  return { gl, dispose() { env.dispose(); gl.dispose(); } };
}
