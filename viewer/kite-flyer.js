import * as THREE from 'three';

// The silhouette is drawn in millimetres in the plane of a paper cutout.
export function createKiteFlyer(parent) {
  const figure = new THREE.Group();
  figure.scale.setScalar(0.001);
  parent.add(figure);

  function cutout(shape, color, layer) {
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({
      color, side: THREE.DoubleSide, roughness: 0.9,
    }));
    mesh.position.z = layer;
    mesh.castShadow = layer === 0;
    figure.add(mesh);
  }
  function polygon(color, layer, points) {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    cutout(shape, color, layer);
  }
  function oval(color, layer, x, y, rx, ry) {
    const shape = new THREE.Shape();
    shape.absellipse(x, y, rx, ry, 0, 2 * Math.PI, false, 0);
    cutout(shape, color, layer);
  }

  const ink = '#453b36';
  const skin = '#d99a72';
  const shirt = '#4e7a81';
  const shorts = '#526171';

  polygon(ink, 0, [[-8, 0], [-8, 3], [-6, 5], [-3, 16], [-6, 18], [-8, 15],
    [-11, 17], [-8, 23], [-5, 28], [-2, 29], [-5, 33], [-5, 38], [-2, 42],
    [3, 42], [6, 39], [6, 35], [8, 33], [6, 31], [5, 29], [3, 28], [6, 25],
    [10, 29], [12, 32], [15, 32], [16, 29], [14, 26], [7, 19], [4, 21],
    [4, 14], [6, 4], [10, 3], [10, 0], [3, 0], [1, 4], [-1, 12], [-2, 4], [-3, 0]]);
  polygon(skin, 0.13, [[-5, 4], [-2, 15], [1, 15], [0, 11], [-3, 3]]);
  polygon(skin, 0.14, [[1, 15], [3, 15], [5, 4], [3, 3], [2, 6]]);
  polygon(shorts, 0.20, [[-3.5, 19], [3.5, 19], [4, 13], [0.7, 12.7], [-0.6, 15], [-1.8, 12.8], [-4.2, 13.4]]);
  polygon(skin, 0.18, [[5, 24], [7, 21], [13.9, 27.1], [14.8, 29.4],
    [14.0, 30.9], [12.7, 30.8], [10.8, 28.1]]);
  polygon(shirt, 0.24, [[-2.7, 28.5], [2.8, 28], [6.8, 24], [5.2, 21.5],
    [3.5, 22.2], [3.7, 17.4], [-3.7, 17.4], [-4.8, 22.7], [-7, 19],
    [-9, 20], [-6.6, 25]]);
  oval(skin, 0.26, 0.8, 34.7, 4.8, 5.7);
  polygon(skin, 0.26, [[4, 34], [6.8, 33], [4, 31.5]]);
  polygon(ink, 0.37, [[-4.4, 34], [-4.4, 38.8], [-2, 41], [2.8, 41], [5.2, 38.8],
    [5.1, 37.1], [1.5, 38], [-1.1, 36.2], [-2.1, 34]]);
  oval(ink, 0.38, 3.6, 34.4, 0.48, 0.58);

  const string = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#574b47' }));
  const stringPoints = new Float32Array(13 * 3);
  const stringPosition = new THREE.BufferAttribute(stringPoints, 3);
  string.geometry.setAttribute('position', stringPosition);
  parent.add(string);

  return function renderFlyer(pose, kiteTie) {
    const half = pose.book_angle_deg * Math.PI / 360;
    const pageNormal = new THREE.Vector3(-Math.cos(half), 0, Math.sin(half));
    const across = new THREE.Vector3(0, 1, 0);
    const hinge = new THREE.Vector3(...pose.landmarks_m.flyer_hinge);
    const up = new THREE.Vector3(...pose.landmarks_m.flyer_brace_tip).sub(hinge).normalize();
    const face = new THREE.Vector3().crossVectors(across, up);
    figure.position.copy(hinge).addScaledVector(pageNormal, 0.00025).addScaledVector(face, 0.0002);
    figure.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, up, face));

    const hand = figure.localToWorld(new THREE.Vector3(13.7, 29.8, 0.5));
    const tie = new THREE.Vector3(...kiteTie);
    const sample = new THREE.Vector3();
    const lift = up.dot(pageNormal);
    for (let i = 0; i < stringPosition.count; i++) {
      const t = i / (stringPosition.count - 1);
      sample.lerpVectors(hand, tie, t).addScaledVector(pageNormal, -0.006 * lift * t * (1 - t));
      stringPosition.setXYZ(i, sample.x, sample.y, sample.z);
    }
    stringPosition.needsUpdate = true;
    string.geometry.computeBoundingSphere();
  };
}
