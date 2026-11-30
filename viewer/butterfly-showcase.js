import * as THREE from 'three';

// Coordinates are expressed in units of the book's reference length.
const upper = [
  [.015, 1.02],
  [.22, 1.45, .76, 1.89, 1.12, 1.80],
  [1.45, 1.72, 1.28, 1.35, 1.05, 1.17],
  [.82, .98, .43, .93, .015, .94],
];
const lower = [
  [.015, .93],
  [.22, .91, .43, 1.00, .72, .94],
  [1.04, .87, .91, .63, .72, .53],
  [.46, .38, .19, .58, .015, .72],
];

// The spine is +y. Each page rotates rigidly; the paper display uses a
// continuous ruled morph above those pages, with fixed tab edges.
export function setShowcaseOpening(group, angle) {
  const half = angle * Math.PI / 360;
  const across = Math.sin(half);
  const pageHeight = angle === 180 ? 0 : Math.cos(half);
  const rise = angle === 0 || angle === 180 ? 0 : Math.sin(2 * half);
  const { size } = group.userData;
  for (const object of group.children) {
    const { reference, page } = object.userData;
    const position = object.geometry.attributes.position;
    // At closure the coincident covers occlude the folded zero-thickness stack.
    object.visible = angle !== 0 || page === 0;
    for (let i = 0; i < position.count; i++) {
      const j = i * 3;
      const x = reference[j], y = reference[j + 1], z = reference[j + 2];
      const width = Math.abs(x);
      const radial = width * Math.SQRT2;
      const tabRadius = .36 * size;
      const packed = Math.min(width, tabRadius) * Math.SQRT2 + Math.max(0, width - tabRadius) * .62;
      const radius = page === undefined ? packed + rise * (radial - packed) : radial;
      const clearance = page === undefined ? Math.max(0, z - width) : 0;
      position.setXYZ(i, Math.sign(x) * across * radius,
        y + .32 * (1 - rise) * clearance, pageHeight * radius + rise * clearance);
    }
    position.needsUpdate = true;
    if (object.isMesh) object.geometry.computeVertexNormals();
    object.geometry.boundingBox = null;
    object.geometry.boundingSphere = null;
  }
}

export function buildButterflyShowcase(size, pages) {
  const group = new THREE.Group();
  group.name = 'Butterfly Showcase';
  group.userData.size = size;
  const paper = color => new THREE.MeshStandardMaterial({
    color, side: THREE.DoubleSide, roughness: .88,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  });
  const upperPaper = paper('#ec976b');
  const lowerPaper = paper('#ce615c');
  const bodyPaper = paper('#653a43');
  const tabPaper = paper('#ddac88');
  const pagePapers = [paper('#f5ead6'), paper('#fff5e2')];
  for (const material of pagePapers) material.polygonOffsetFactor = material.polygonOffsetUnits = 4;
  const edge = new THREE.LineBasicMaterial({ color: '#9b514e' });
  const crease = new THREE.LineBasicMaterial({ color: '#bf6456' });
  const antenna = new THREE.LineBasicMaterial({ color: '#653a43' });
  const pageEdge = new THREE.LineBasicMaterial({ color: '#b8a691' });
  const vector = p => new THREE.Vector3(...p).multiplyScalar(size);

  function sheet(points, indices, material) {
    const geometry = new THREE.BufferGeometry().setFromPoints(points.map(vector));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, material));
  }

  function line(points, material, closed = false) {
    const geometry = new THREE.BufferGeometry().setFromPoints(points.map(vector));
    group.add(closed ? new THREE.LineLoop(geometry, material) : new THREE.Line(geometry, material));
  }

  for (const [i, page] of pages.entries()) {
    const points = page.map(p => p.map(c => c / size));
    sheet(points, [0, 1, 2, 0, 2, 3], pagePapers[i]);
    line(points, pageEdge, true);
    group.children.at(-2).userData.page = i;
    group.children.at(-1).userData.page = i;
  }

  function outlinePath([start, ...segments]) {
    const shape = new THREE.Shape();
    shape.moveTo(...start);
    for (const segment of segments) shape.bezierCurveTo(...segment);
    shape.closePath();
    return shape;
  }

  const bodyFoot = [0, .88, .52];
  const bodyFold = [0, .91, .99];
  const bodyHead = [0, .86, 1.38];
  for (const side of [-1, 1]) {
    // A shallow fold sweeps each sheet away from the centerline in depth.
    const surface = (x, z, lift = 0) => {
      // Keep the lower lobe above the page with a smooth lift in the displayed contour.
      const clearance = z - x - .025;
      const height = x + .025 + (clearance + Math.hypot(clearance, .09)) / 2;
      return [side * x, .82 - .49 * x + .13 * Math.min(x, .33) + .34 * (z - 1) + lift, height];
    };
    for (const [outline, material] of [[upper, upperPaper], [lower, lowerPaper]]) {
      const shape = outlinePath(outline);
      const geometry = new THREE.ShapeGeometry(shape, 10);
      const pos = geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        const point = vector(surface(pos.getX(i), pos.getY(i)));
        pos.setXYZ(i, point.x, point.y, point.z);
      }
      geometry.computeVertexNormals();
      group.add(new THREE.Mesh(geometry, material));
      // Join the straight wing root to a segment of the faceted body spine.
      const [x, z] = outline[0];
      const endZ = outline.at(-1).at(-1);
      const rootEnd = outline === upper ? bodyHead : bodyFoot;
      sheet([surface(x, z), surface(x, endZ), rootEnd, bodyFold],
        outline === upper ? [0, 1, 3, 0, 3, 2] : [0, 1, 2, 0, 2, 3], material);
      line(shape.getPoints(10).slice(0, -1).map(({ x, y }) => surface(x, y)), edge, true);
    }

    const score = new THREE.QuadraticBezierCurve(
      new THREE.Vector2(.07, .99), new THREE.Vector2(.50, 1.16), new THREE.Vector2(.90, 1.50),
    );
    line(score.getPoints(16).map(({ x, y }) => surface(x, y, .003)), crease);

    // Outer tab edges lie on the 90-degree pages (z = |x|).
    const tab = [bodyFoot, [0, .8875, .6375], [side * .36, 1.01, .36], [side * .36, .84, .36]];
    sheet(tab, [0, 1, 2, 0, 2, 3], tabPaper);
    line(tab, edge, true);

    const feeler = new THREE.QuadraticBezierCurve3(
      vector(bodyHead), vector([side * .055, .89, 1.53]), vector([side * .21, .89, 1.57]),
    );
    const geometry = new THREE.BufferGeometry().setFromPoints(feeler.getPoints(16));
    group.add(new THREE.Line(geometry, antenna));
  }

  // A faceted spine covers the wing roots and joins the two support tabs.
  const body = [bodyFoot, [-.043, .79, .69], [-.049, .82, 1.27],
    bodyHead, [.049, .82, 1.27], [.043, .79, .69], bodyFold];
  sheet(body, [0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0, 6], bodyPaper);
  for (const object of group.children) {
    object.userData.reference = object.geometry.attributes.position.array.slice();
  }
  return group;
}
