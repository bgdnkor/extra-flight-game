/**
 * Camera rig (Chase View & Cockpit View) and 3D-to-2D perspective projection.
 */
import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';

export const CAMERA_FOV = 690;

export function createCameraFromAircraft(aircraft, shake = 0, cameraMode = 'chase') {
  const sinY = Math.sin(aircraft.heading);
  const cosY = Math.cos(aircraft.heading);
  const sinP = Math.sin(aircraft.pitch);
  const cosP = Math.cos(aircraft.pitch);

  const isCockpit = cameraMode === 'cockpit';
  const chaseBack = isCockpit ? -18 : 148;
  const chaseUp = isCockpit ? 12 : 44;
  const shakeX = shake > 0 ? Math.sin(aircraft.time * 57) * shake * 5 : 0;
  const shakeY = shake > 0 ? Math.cos(aircraft.time * 63) * shake * 4 : 0;

  const camPitch = isCockpit ? aircraft.pitch * 0.92 : aircraft.pitch * 0.68 - 0.055;
  const camRoll = isCockpit ? aircraft.roll * 0.72 : aircraft.roll * 0.36;

  return {
    mode: cameraMode,
    x: aircraft.x - sinY * cosP * chaseBack + shakeX,
    y: aircraft.y - sinP * chaseBack + chaseUp + shakeY,
    z: aircraft.z - cosY * cosP * chaseBack,
    yaw: aircraft.heading,
    pitch: camPitch,
    roll: camRoll,
    fov: isCockpit ? 740 : CAMERA_FOV,
    cx: CANVAS_WIDTH * 0.5,
    cy: isCockpit ? CANVAS_HEIGHT * 0.45 : CANVAS_HEIGHT * 0.44,
    sinY,
    cosY,
    sinP: Math.sin(camPitch),
    cosP: Math.cos(camPitch),
    sinR: Math.sin(camRoll),
    cosR: Math.cos(camRoll),
  };
}

export function worldToCameraSpace(camera, wx, wy, wz) {
  const dx = wx - camera.x;
  const dy = wy - camera.y;
  const dz = wz - camera.z;

  const rx = dx * camera.cosY - dz * camera.sinY;
  const rz = dx * camera.sinY + dz * camera.cosY;

  const py = dy * camera.cosP - rz * camera.sinP;
  const pz = dy * camera.sinP + rz * camera.cosP;

  const fx = rx * camera.cosR + py * camera.sinR;
  const fy = -rx * camera.sinR + py * camera.cosR;

  return { x: fx, y: fy, z: pz };
}

export function projectWorldToScreen(camera, wx, wy, wz) {
  const cam = worldToCameraSpace(camera, wx, wy, wz);
  if (cam.z <= 12) return null;
  const scale = camera.fov / cam.z;
  return {
    x: camera.cx + cam.x * scale,
    y: camera.cy - cam.y * scale,
    scale,
    depth: cam.z,
    visible: cam.z > 12,
  };
}

export function computeHorizonLine(camera) {
  const horizonOffsetY = Math.tan(camera.pitch) * camera.fov;
  return {
    cx: camera.cx,
    cy: camera.cy + horizonOffsetY,
    roll: camera.roll,
  };
}

export function projectDirectionToScreen(camera, azimuth, elevation) {
  const wx = camera.x + Math.sin(azimuth) * Math.cos(elevation) * 5000;
  const wy = camera.y + Math.sin(elevation) * 5000;
  const wz = camera.z + Math.cos(azimuth) * Math.cos(elevation) * 5000;
  return projectWorldToScreen(camera, wx, wy, wz);
}
