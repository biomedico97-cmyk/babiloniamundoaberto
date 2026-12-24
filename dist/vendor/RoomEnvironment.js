import {
  BackSide,
  BoxGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PointLight,
  Scene
} from './three.module.js';

export class RoomEnvironment extends Scene {
  constructor() {
    super();

    const geometry = new BoxGeometry();
    geometry.deleteAttribute('uv');

    const roomMaterial = new MeshStandardMaterial({ side: BackSide });
    const boxMaterial = new MeshStandardMaterial();

    const mainLight = new PointLight(0xffffff, 45, 28, 2);
    mainLight.position.set(0.418, 16.199, 0.300);
    this.add(mainLight);

    const room = new Mesh(geometry, roomMaterial);
    room.position.set(-0.757, 13.219, 0.717);
    room.scale.set(31.713, 28.305, 28.591);
    this.add(room);

    const boxes = [
      { pos: [-10.906, 2.009, 1.846], rot: [0, -0.195, 0], scale: [2.328, 7.905, 4.651] },
      { pos: [-5.607, -0.754, -0.758], rot: [0, 0.994, 0], scale: [1.970, 1.534, 3.955] },
      { pos: [6.167, 0.857, 7.803], rot: [0, 0.561, 0], scale: [3.927, 6.285, 3.687] },
      { pos: [-2.017, 0.018, 6.124], rot: [0, 0.333, 0], scale: [2.002, 4.566, 2.064] },
      { pos: [2.291, -0.756, -2.621], rot: [0, -0.286, 0], scale: [1.546, 1.552, 1.496] },
      { pos: [-2.193, -0.369, -5.547], rot: [0, 0.516, 0], scale: [3.875, 3.487, 2.986] }
    ];
    for (const b of boxes) {
      const m = new Mesh(geometry, boxMaterial);
      m.position.set(...b.pos);
      m.rotation.set(...b.rot);
      m.scale.set(...b.scale);
      this.add(m);
    }

    const lights = [
      { color: 0xffffff, intensity: 4.5, pos: [-16.116, 14.37, 8.208], scale: [0.1, 2.428, 2.739] },
      { color: 0xffd6b0, intensity: 1.8, pos: [-16.109, 18.021, -8.207], scale: [0.1, 2.425, 2.751] },
      { color: 0xffd6b0, intensity: 1.8, pos: [14.904, 12.198, -1.832], scale: [0.15, 4.265, 6.331] },
      { color: 0x9ec4ff, intensity: 1.8, pos: [-0.462, 8.89, 14.520], scale: [4.38, 5.441, 0.088] },
      { color: 0xffffff, intensity: 2.2, pos: [3.235, 11.486, -12.541], scale: [2.5, 2.0, 0.1] },
      { color: 0xffffff, intensity: 4.5, pos: [0.0, 20.0, 0.0], scale: [1.0, 0.1, 1.0] }
    ];
    for (const l of lights) {
      const m = new Mesh(geometry, new MeshBasicMaterial({ color: l.color }));
      m.material.color.multiplyScalar(l.intensity);
      m.position.set(...l.pos);
      m.scale.set(...l.scale);
      this.add(m);
    }
  }

  dispose() {
    const resources = new Set();
    this.traverse(obj => {
      if (obj.isMesh) {
        resources.add(obj.geometry);
        resources.add(obj.material);
      }
    });
    for (const r of resources) r.dispose();
  }
}
