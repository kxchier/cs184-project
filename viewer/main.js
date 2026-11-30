import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { buildButterflyMesh } from './butterfly-mesh.js';
import { bookPages } from '../geometry/geometry-validity.js';
import { buildButterflyShowcase, setShowcaseOpening } from './butterfly-showcase.js';
import { butterflyState, tolerances, butterflyMaterialFields, butterflyMaterialPresets, validateButterflyMaterial } from './butterfly-state.js';
import { solve, validate } from './model.js';
import { buildMesh, relax, sampleMarkers, defaultMaterial, defaultSolver, makeReport, reportCSV } from './flexible.js';

const viewport = document.querySelector('#viewport');
const status = document.querySelector('#status');

async function start() {
  const response = await fetch('./configs/baseline.json');
  if (!response.ok) throw new Error(`Configuration request failed: ${response.status}`);
  const config = await response.json();
  validate(config);
  const g = config.geometry;
  const size = Math.max(g.attachment_length_m, g.ridge_length_m);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#ffffff');
  const camera = new THREE.PerspectiveCamera(42, 1, size / 100, size * 100);
  camera.up.set(0, 0, 1);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.setAttribute('aria-label', '3D book pages and triangular V-fold panels');
  viewport.appendChild(renderer.domElement);
  const labels = new CSS2DRenderer();
  Object.assign(labels.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
  viewport.appendChild(labels.domElement);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = size * 0.5;
  controls.maxDistance = size * 15;
  let activeGeometry = 'triangle';
  let triangleView, showcase;
  const butterflyViews = new Map();
  const showcaseTarget = new THREE.Vector3(0, .058, .090).multiplyScalar(size / .1);
  const showcaseOffset = new THREE.Vector3(0, .32, .115).multiplyScalar(size / .1);
  const butterflyTarget = new THREE.Vector3(0, size * 0.55, size * 0.20);
  const butterflyOffset = new THREE.Vector3(0, size * 3, size * 0.9);
  let butterflyBounds, butterflyPresetPosition;
  function setModeCamera(position, target) {
    // Clear residual orbit and pan damping before applying a different mode's pose.
    controls.enableDamping = false;
    controls.update();
    camera.position.copy(position);
    controls.target.copy(target);
    controls.enableDamping = true;
    controls.update();
  }
  function fitButterflyCamera() {
    if (!butterflyBounds) {
      // Fit the opening range once so angle and solver changes never move the camera.
      butterflyBounds = Array.from({ length: 13 }, (_, i) => i * 15).flatMap(angle => {
        const { reference } = buildButterflyMesh(config, angle);
        const wings = Array.from({ length: reference.length / 3 }, (_, i) => reference.slice(3*i, 3*i+3));
        return [...bookPages(config, angle).flat(), ...wings].map(point =>
          new THREE.Vector3(...point).sub(butterflyTarget));
      });
    }

    butterflyPresetPosition = fitCamera(butterflyTarget, butterflyOffset, butterflyBounds);
  }
  function fitCamera(target, offset, bounds) {
    const back = offset.clone().normalize();
    const right = camera.up.clone().cross(back).normalize();
    const up = back.clone().cross(right);
    // Reserve 8% of each half-frame; a point toward the camera has less available depth.
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV() / 2)) * 0.92;
    const halfWidth = halfHeight * camera.aspect;
    let distance = offset.length();
    for (const point of bounds) {
      const towardCamera = point.dot(back);
      distance = Math.max(distance, towardCamera + Math.max(
        Math.abs(point.dot(right)) / halfWidth,
        Math.abs(point.dot(up)) / halfHeight,
        camera.near,
      ));
    }
    setModeCamera(target.clone().addScaledVector(back, distance), target);
    return camera.position.clone();
  }
  let showcasePresetPosition;
  function fitShowcaseCamera() {
    // Fit the full range once so dragging never moves the camera.
    const angle = Number(butterflyAngle.value);
    const box = new THREE.Box3();
    for (let sample = 0; sample <= 180; sample += 15) {
      setShowcaseOpening(showcase, sample);
      box.expandByObject(showcase);
    }
    setShowcaseOpening(showcase, angle);
    const bounds = [];
    for (const x of [box.min.x, box.max.x]) {
      for (const y of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) bounds.push(new THREE.Vector3(x, y, z).sub(showcaseTarget));
      }
    }
    showcasePresetPosition = fitCamera(showcaseTarget, showcaseOffset, bounds);
  }
  function resetCamera() {
    if (activeGeometry === 'showcase') {
      fitShowcaseCamera();
      return;
    }
    if (activeGeometry === 'butterfly') {
      fitButterflyCamera();
      return;
    }
    camera.position.set(size * 1.8, -size * 2.8, size * 3.4);
    controls.target.set(0, size * 0.35, size * 0.25);
    controls.update();
  }
  resetCamera();
  document.querySelector('#reset').addEventListener('click', resetCamera);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x808890, 1.5));
  const light = new THREE.DirectionalLight(0xffffff, 1.2);
  light.position.set(size, -size, size * 3);
  scene.add(light);

  function surface(color, panel = false) {
    const geometry = new THREE.BufferGeometry();
    const material = new THREE.MeshStandardMaterial({
      color, side: THREE.DoubleSide, roughness: 0.85,
      // Depth bias separates coplanar panel/page drawing at 180° without moving landmarks.
      polygonOffset: true, polygonOffsetFactor: panel ? -2 : 1,
      polygonOffsetUnits: panel ? -2 : 1,
    });
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);
    return mesh;
  }
  function setSurface(mesh, points, indices) {
    mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
    mesh.geometry.setIndex(indices);
    mesh.geometry.computeVertexNormals();
    mesh.geometry.computeBoundingSphere();
  }
  function line(color, radius) {
    // Thin cylinders keep ideal hinge lines readable from different camera angles.
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 8),
      new THREE.MeshBasicMaterial({ color }));
    scene.add(mesh);
    return mesh;
  }
  function setLine(mesh, a, b) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const direction = end.clone().sub(start);
    mesh.position.copy(start).add(end).multiplyScalar(0.5);
    mesh.scale.y = direction.length();
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  }
  const pages = [surface('#e4e8eb'), surface('#edf0f2')];
  const panels = [surface('#879ca6', true), surface('#b3bdc4', true)];
  const hinges = [line('#687984', size * 0.004), line('#687984', size * 0.004), line('#687984', size * 0.004)];
  const freeEdges = [line('#637985', size * 0.002), line('#7e8d97', size * 0.002)];
  const overlay = panels.map(() => {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({color:'#677c89',wireframe:true,transparent:true,opacity:0.35,depthTest:false}));
    scene.add(mesh); return mesh;
  });
  const curves = [0,1,2].map(() => {const curve=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:'#52616b'}));scene.add(curve);return curve;});
  function setCurve(curve, ids, x) {
    curve.geometry.setAttribute('position',new THREE.Float32BufferAttribute(ids.flatMap(id=>x.slice(id*3,id*3+3)),3));
    curve.geometry.computeBoundingSphere();
  }
  const spine = line('#9caab3', size * 0.003);
  setLine(spine, [0, -size * 0.35, 0], [0, size * 1.45, 0]);

  function label(text, className) {
    const element = document.createElement('div');
    element.className = className;
    element.textContent = text;
    return new CSS2DObject(element);
  }
  const landmarks = [
    ['spine_origin', 'O · spine origin'], ['left_wing_tip', 'L · left wing tip'],
    ['right_wing_tip', 'R · right wing tip'], ['ridge_tip', 'C · ridge tip'],
    ['left_interior', 'IL · left interior'], ['right_interior', 'IR · right interior'],
    ['left_free_midpoint', 'FL · left free midpoint'], ['right_free_midpoint', 'FR · right free midpoint'],
  ].map(([key, name]) => {
    const marker = new THREE.Mesh(new THREE.SphereGeometry(size * 0.009, 16, 12),
      new THREE.MeshBasicMaterial({ color: '#52616b' }));
    const tag = label(name.split(' · ')[0], 'landmark');
    tag.element.title = name;
    marker.add(tag);
    scene.add(marker);
    const row = document.createElement('tr');
    row.innerHTML = `<td>${name.split(' · ')[0]}</td><td></td><td></td><td></td>`;
    document.querySelector('#coordinates').appendChild(row);
    return { key, marker, row };
  });
  // A small fixed-frame triad uses the same world axes as the exported data.
  const triadOrigin = new THREE.Vector3(-size * 1.2, -size * 0.4, 0);
  const referenceAxes = [];
  for (const [direction, color, name] of [
    [[1, 0, 0], 0x81939e, '+x'], [[0, 1, 0], 0x81939e, '+y spine'], [[0, 0, 1], 0x81939e, '+z up'],
  ]) {
    const dir = new THREE.Vector3(...direction);
    const arrow = new THREE.ArrowHelper(dir, triadOrigin, size * 0.3, color, size * 0.04, size * 0.02);
    scene.add(arrow);
    const tag = label(name, 'axis');
    tag.position.copy(triadOrigin).addScaledVector(dir, size * 0.36);
    scene.add(tag);
    referenceAxes.push(arrow, tag);
  }
  document.querySelector('#geometry').textContent =
    `a = ${g.attachment_length_m} m · h = ${g.ridge_length_m} m · β = ${g.crease_angle_deg}°`;
  const slider = document.querySelector('#angle');
  const exact = document.querySelector('#exact-angle');
  let generation=0, currentReport=null;
  const modelMode=document.querySelector('#model-mode');
  const triangleModelOptions = [...modelMode.options];
  const butterflyModelOptions = [
    new Option('Beautiful showcase', 'showcase'),
    new Option('Rigid simulation', 'rigid'),
    new Option('Flexible simulation', 'flexible'),
  ];
  const solverStatus=document.querySelector('#solver-status');
  const geometryMode = document.querySelector('#geometry-mode');
  const overlayControl = document.querySelector('#reference-overlay');
  const butterflyAngle = document.querySelector('#butterfly-angle');
  const butterflyLevel = document.querySelector('#butterfly-level');
  const triangleBaselineControl = document.querySelector('#triangle-baseline-overlay');
  const butterflyGravity = document.querySelector('#butterfly-gravity');
  const butterflyContact = document.querySelector('#butterfly-contact');
  const showcaseInfo = document.querySelector('#showcase-info');
  const materialControls = document.querySelector('#butterfly-material-controls');
  const contactModel = document.querySelector('#butterfly-contact-model');
  const contactNote = document.querySelector('#butterfly-contact-note');
  const materialType = document.querySelector('#butterfly-material');
  const customMaterial = document.querySelector('#butterfly-custom-material');
  const materialValues = document.querySelector('#butterfly-material-values');
  const materialFields = Object.entries(butterflyMaterialFields).map(([key, field]) => {
    const input = document.querySelector('#' + field.input);
    input.min = field.min;
    input.max = field.max;
    input.value = butterflyMaterialPresets.baseline[key];
    return { key, input, unit: field.unit };
  });
  let lastCustom = butterflyMaterialPresets.baseline;

  function materialSnapshot() {
    const custom = materialType.value === 'custom';
    const values = custom
      ? Object.fromEntries(materialFields.map(({ key, input }) => [key, input.valueAsNumber]))
      : butterflyMaterialPresets[materialType.value];
    const snapshot = validateButterflyMaterial(values);
    if (custom) lastCustom = snapshot;
    return snapshot;
  }

  const butterflyOpening = document.querySelector('#butterfly-opening');
  const butterflyAngleValue = document.querySelector('#butterfly-angle-value');
  const simulationUI = ['#reference-label', '#solver-status']
    .map(id => document.querySelector(id));
  const triangleUI = ['#triangle-angle', '#triangle-details'].map(id => document.querySelector(id));
  const butterflyUI = ['#butterfly-controls', '#butterfly-diagnostics'].map(id => document.querySelector(id));
  const triangleObjects = new THREE.Group();
  triangleObjects.add(...pages, ...panels, ...hinges, ...freeEdges, ...overlay, ...curves, ...landmarks.map(item => item.marker));
  const butterflyObjects = new THREE.Group();
  const butterflyReference = new THREE.Group();
  const triangleBaseline = new THREE.Group();
  triangleBaseline.visible = triangleBaselineControl.checked;
  scene.add(triangleObjects, butterflyObjects, butterflyReference, triangleBaseline);
  const baselineMaterial = new THREE.LineDashedMaterial({
    color: '#623b79', dashSize: size * 0.055, gapSize: size * 0.035, depthTest: false, depthWrite: false,
  });
  // Butterfly-only palette. Keep page and wing surfaces opaque and the fold lines depth-tested.
  const butterflyPageMaterial = new THREE.MeshStandardMaterial({
    color: '#f0f2f3', side: THREE.DoubleSide, roughness: 0.85,
    polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2,
  });
  const butterflyWingMaterials = ['#bc7656', '#d59a68'].map(color => new THREE.MeshStandardMaterial({
    color, side: THREE.DoubleSide, roughness: 0.85,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  }));
  const boundaryMaterial = new THREE.LineBasicMaterial({ color: '#663e31' });
  const attachmentMaterial = new THREE.LineBasicMaterial({ color: '#2e5a66' });
  const ridgeMaterial = new THREE.LineBasicMaterial({ color: '#593629' });
  const confirmedMaterial = new THREE.PointsMaterial({ color: '#b92424', size: size * 0.055, depthTest: false });
  const candidateMaterial = new THREE.PointsMaterial({ color: '#b87800', size: size * 0.04, depthTest: false });
  const modeSettings = { triangle: null, butterfly: { overlay: false } };
  let butterflyModel = 'showcase';

  function updateShowcaseOpening() {
    if (!showcase) return;
    setShowcaseOpening(showcase, Number(butterflyAngle.value));
  }
  const exports=[document.querySelector('#export-json'),document.querySelector('#export-csv')];
  function renderMesh(mesh,positions) {
    const points=Array.from({length:positions.length/3},(_,i)=>positions.slice(i*3,i*3+3));
    panels.forEach((panel,i)=>setSurface(panel,points,mesh.triangles.filter(t=>t.panel===i).flatMap(t=>t.ids)));
    const p=sampleMarkers(mesh,positions);
    [p.left_wing_tip,p.right_wing_tip].forEach((tip,i)=>setLine(hinges[i],p.spine_origin,tip));
    hinges[2].visible=false;freeEdges.forEach(edge=>edge.visible=false);
    setCurve(curves[0],mesh.ridge,positions);
    mesh.maps.forEach((map,side)=>setCurve(curves[side+1],Array.from({length:mesh.resolution+1},(_,i)=>map.get(`${i},${mesh.resolution-i}`)),positions));
    for(const {key,marker,row} of landmarks) {
      marker.position.set(...p[key]);
      p[key].forEach((v,i)=>row.cells[i+1].textContent=v.toFixed(5));
    }
  }
  function clearButterfly() {
    for (const group of [butterflyObjects, butterflyReference, triangleBaseline]) {
      for (const object of [...group.children]) {
        group.remove(object);
        object.geometry.dispose();
      }
    }
    butterflyContact.textContent = '';
  }

  function butterflyPrimitive(group, slot, Type, material, points, indices) {
    let object = group.children[slot];
    if (!object) {
      object = new Type(new THREE.BufferGeometry(), material);
      group.add(object);
    }
    let position = object.geometry.getAttribute('position');
    if (!position || position.array.length !== points.length) {
      object.geometry.dispose();
      object.geometry = new THREE.BufferGeometry();
      position = new THREE.Float32BufferAttribute(points, 3);
      object.geometry.setAttribute('position', position);
      if (indices) object.geometry.setIndex(indices);
    } else {
      position.array.set(points);
      position.needsUpdate = true;
    }
    if (indices) object.geometry.computeVertexNormals();
    object.geometry.computeBoundingSphere();
    object.visible = true;
    return object;
  }

  function renderButterfly({ mesh, positions, pages: pagePoints, contactRecords }) {
    let slot = 0;
    for (const [panel, wingMaterial] of butterflyWingMaterials.entries()) {
      butterflyPrimitive(butterflyObjects, slot++, THREE.Mesh, butterflyPageMaterial,
        pagePoints[panel].flat(), [0, 1, 2, 0, 2, 3]);
      const indices = mesh.triangles.filter(face => face.panel === panel).flatMap(face => face.ids);
      butterflyPrimitive(butterflyObjects, slot++, THREE.Mesh, wingMaterial, positions, indices);
      butterflyPrimitive(butterflyReference, panel, THREE.Mesh, overlay[panel].material, mesh.reference, indices);
    }

    function drawChain(ids, material, Type = THREE.Line) {
      butterflyPrimitive(butterflyObjects, slot++, Type, material, ids.flatMap(id => positions.slice(3*id, 3*id+3)));
    }
    mesh.boundaries.forEach(ids => drawChain(ids, boundaryMaterial, THREE.LineLoop));
    mesh.attachments.forEach(ids => drawChain(ids, attachmentMaterial));
    drawChain(mesh.ridge, ridgeMaterial);

    for (const [confirmed, material] of [[true, confirmedMaterial], [false, candidateMaterial]]) {
      const points = contactRecords.filter(hit => (hit.confidence === 'confirmed') === confirmed)
        .flatMap(hit => hit.points_m.flat());
      if (points.length) {
        const witnesses = butterflyPrimitive(butterflyObjects, slot++, THREE.Points, material, points);
        witnesses.material = material;
        witnesses.renderOrder = confirmed ? 11 : 10;
      }
    }
    for (const object of butterflyObjects.children.slice(slot)) object.visible = false;
  }

  function renderTriangleBaseline(angle) {
    const { spine_origin, left_wing_tip, right_wing_tip, ridge_tip } = solve(config, angle).landmarks_m;
    const chains = [[spine_origin, left_wing_tip, ridge_tip, right_wing_tip, spine_origin], [spine_origin, ridge_tip]];
    for (const [slot, points] of chains.entries()) {
      const outline = butterflyPrimitive(triangleBaseline, slot, THREE.Line, baselineMaterial, points.flat());
      let distances = outline.geometry.getAttribute('lineDistance');
      if (!distances) {
        outline.computeLineDistances();
      } else {
        let distance = 0;
        points.forEach((point, i) => {
          if (i) distance += Math.hypot(...point.map((v, k) => v - points[i - 1][k]));
          distances.setX(i, distance);
        });
        distances.needsUpdate = true;
      }
      outline.renderOrder = 5;
    }
  }

  let butterflyFrame, butterflyTimer, butterflyWorker;
  function cancelButterflyUpdate() {
    cancelAnimationFrame(butterflyFrame);
    clearTimeout(butterflyTimer);
    butterflyWorker?.terminate();
    butterflyWorker = null;
  }

  function updateButterfly() {
    const token = ++generation;
    cancelButterflyUpdate();
    const selection = {
      angle: Number(butterflyAngle.value), level: Number(butterflyLevel.value),
      gravity: butterflyGravity.checked, flexible: modelMode.value === 'flexible',
    };
    materialControls.hidden = !selection.flexible;
    const contactRequested = selection.flexible && contactModel.value === 'page';
    const pageContact = contactRequested && selection.angle >= 90;
    const fallbackLabel = contactRequested && !pageContact ? 'Unconstrained flexible fallback · ' : '';
    contactNote.hidden = !contactRequested;
    if (pageContact) selection.contact = 'page';
    customMaterial.hidden = materialType.value !== 'custom';
    if (selection.flexible) {
      try {
        selection.material = materialSnapshot();
        materialValues.textContent = 'Rounded coefficients: ' + materialFields.map(({ key, unit }) =>
          `${Number(selection.material[key].toPrecision(7))} ${unit}`).join(' · ');
        if (materialType.value === 'uniform') {
          materialValues.textContent += '. Gravity-on solves may reach the iteration limit, particularly with the refined mesh.';
        }
      } catch (error) {
        clearButterfly();
        materialValues.textContent = '';
        solverStatus.classList.add('unconverged');
        solverStatus.textContent = error.message;
        butterflyContact.textContent = 'No equilibrium calculated for these material inputs.';
        return;
      }
    }
    solverStatus.classList.remove('unconverged');
    const pendingStatus = fallbackLabel + 'Flexible solve pending · rigid preview';
    solverStatus.textContent = selection.flexible ? pendingStatus : 'Updating rigid geometry…';
    butterflyContact.textContent = fallbackLabel + 'Checking current angle…';
    function show(state, pending = false) {
      renderButterfly(state);
      renderTriangleBaseline(state.selection.angle);
      const { solver } = state;
      solverStatus.classList.toggle('unconverged', !pending && solver.status === 'failed');
      solverStatus.textContent = pending ? 'Flexible solve pending · rigid preview'
        : solver.status === 'failed'
          ? `UNCONVERGED — showing rigid reference. ${solver.reason ?? 'Solve failed.'}`
          : solver.status === 'converged'
            ? `Converged static equilibrium · ${solver.iterations} iterations · residual ${solver.residual_N_m2.toExponential(2)} N/m²`
            : 'Rigid geometric reference · no material simulation';
      butterflyContact.textContent = pending ? 'Preview only · awaiting equilibrium diagnostics' :
        (solver.status === 'failed' ? 'Rigid reference: ' : '') + state.contactStatus +
        (state.complete && state.confirmed && state.uncertain ? ' · Unresolved contact candidate' : '');
      if (pageContact && !pending) {
        if (Number.isFinite(solver.residual_N_m2)) {
          solverStatus.textContent = (solver.status === 'converged' ? 'Converged page-contact equilibrium'
            : `UNCONVERGED — showing rigid reference. ${solver.reason ?? 'Solve failed.'}`) +
            ` · ${solver.iterations} iterations · combined residual ${solver.residual_N_m2.toExponential(2)} N/m²`;
        }
        const crossings = state.contactRecords.filter(hit => hit.multiplier === 1 &&
          hit.confidence === 'confirmed' && hit.label.startsWith('Transverse page crossing')).length;
        const uncertainty = !state.complete ? 'Geometric check unavailable'
          : state.uncertain ? 'Unresolved contact candidate or tolerance disagreement'
          : 'No unresolved boundary candidates detected';
        const otherViolation = state.confirmed && !crossings ? ' Other geometric violation detected.' : '';
        butterflyContact.textContent = (solver.status === 'failed' ? 'Rigid reference: ' : '') +
          `Maximum finite-page penetration: ${(1000 * state.pageDepth_m).toFixed(6)} mm. ` +
          `Confirmed transverse page-face pairs: ${crossings}${state.complete ? '' : ' (incomplete check)'}. ` +
          `${uncertainty}.${otherViolation}`;
      }
      if (!pageContact && !pending && solver.status === 'converged') {
        // A point below a page need not produce a surface-intersection witness.
        const { positions, pages: [page] } = state;
        const [edgeX, minY, edgeZ] = page[1];
        const radius = Math.hypot(edgeX, edgeZ);
        let below = 0;
        for (let i = 0; i < positions.length; i += 3) {
          const x = Math.abs(positions[i]), y = positions[i + 1], z = positions[i + 2];
          const radial = (x * Math.abs(edgeX) + z * edgeZ) / radius;
          const clearance = (z * Math.abs(edgeX) - x * edgeZ) / radius;
          if (radial >= 0 && radial <= radius && y >= minY && y <= page[2][1]) {
            below = Math.max(below, -clearance);
          }
        }
        if (below > tolerances.distance_m) {
          const crossing = state.contactRecords.some(hit =>
            hit.confidence === 'confirmed' && hit.label.startsWith('Transverse page crossing'));
          const secondary = crossing ? 'Confirmed transverse page crossing detected.'
            : state.complete && !state.confirmed && !state.uncertain
              ? 'Intersection checks found no confirmed crossing witnesses.'
              : `${butterflyContact.textContent}.`;
          const uncertainty = crossing && state.uncertain ? ' Unresolved contact candidate also reported.' : '';
          butterflyContact.textContent =
            `Below-page geometry detected: up to ${(1000 * below).toFixed(3)} mm below the page. ${secondary}${uncertainty}`;
        }
      }
      if (fallbackLabel) {
        solverStatus.textContent = fallbackLabel + solverStatus.textContent;
        butterflyContact.textContent = fallbackLabel + butterflyContact.textContent;
      }
    }
    let previewShown = false;
    function failed(message) {
      if (token !== generation) return;
      cancelButterflyUpdate();
      if (previewShown) {
        for (const object of butterflyObjects.children) {
          object.visible = object.material === butterflyPageMaterial;
        }
        for (const group of [butterflyReference, triangleBaseline]) {
          for (const object of group.children) object.visible = false;
        }
      } else {
        clearButterfly();
      }
      solverStatus.textContent = fallbackLabel + `Butterfly update failed — ${message}`;
      solverStatus.classList.add('unconverged');
      butterflyContact.textContent = fallbackLabel + 'Geometric check unavailable';
    }
    butterflyFrame = requestAnimationFrame(() => {
      if (token !== generation) return;
      try {
        if (selection.flexible) {
          const mesh = buildButterflyMesh(config, selection.angle, selection.level);
          show({ mesh, positions: mesh.reference, pages: bookPages(config, selection.angle),
            selection, contactRecords: [], solver: { status: 'reference' } }, true);
          previewShown = true;
        } else {
          show(butterflyState(config, selection));
        }
      } catch (error) {
        failed(error.message);
      }
    });
    if (!selection.flexible) return;
    butterflyTimer = setTimeout(() => {
      if (token !== generation) return;
      try {
        butterflyWorker = new Worker(new URL('./butterfly-worker.js', import.meta.url), { type: 'module' });
        butterflyWorker.onmessage = ({ data }) => {
          if (token !== generation) return;
          if (data.error) {
            failed(data.error);
          } else {
            cancelButterflyUpdate();
            show(data.state);
          }
        };
        butterflyWorker.onerror = event => {
          failed(event.message || 'Flexible solver worker unavailable');
        };
        butterflyWorker.postMessage({ config, selection });
      } catch (error) {
        failed(error.message);
      }
    }, 100);
  }

  function updateSelectedGeometry() {
    if (activeGeometry === 'butterfly') updateButterfly();
    else if (activeGeometry === 'triangle') update(Number(exact.value));
  }

  function selectGeometry(nextGeometry) {
    if (nextGeometry === activeGeometry) return;
    generation++;
    cancelButterflyUpdate();
    currentReport = null;
    exports.forEach(button => { button.disabled = true; });
    if (activeGeometry === 'triangle') {
      triangleView = { position: camera.position.clone(), target: controls.target.clone() };
      modeSettings.triangle = { model: modelMode.value, overlay: overlayControl.checked };
      modelMode.replaceChildren(...butterflyModelOptions);
      modelMode.value = butterflyModel;
    }
    if (activeGeometry !== 'triangle') {
      const showingShowcase = activeGeometry === 'showcase';
      const preset = showingShowcase ? showcasePresetPosition : butterflyPresetPosition;
      const target = showingShowcase ? showcaseTarget : butterflyTarget;
      const tolerance = size * 1e-8;
      if (preset && camera.position.distanceTo(preset) < tolerance &&
          controls.target.distanceTo(target) < tolerance) {
        butterflyViews.delete(activeGeometry);
      } else {
        butterflyViews.set(activeGeometry, { position: camera.position.clone(), target: controls.target.clone() });
      }
    }
    if (activeGeometry !== 'showcase') {
      modeSettings[activeGeometry].overlay = overlayControl.checked;
    } else {
      scene.remove(showcase);
      const materials = new Set();
      showcase.traverse(object => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) materials.add(object.material);
      });
      for (const material of materials) material.dispose();
      showcase = null;
    }
    activeGeometry = nextGeometry;
    const triangle = activeGeometry === 'triangle';
    const butterfly = activeGeometry === 'butterfly';
    const showingShowcase = activeGeometry === 'showcase';
    if (triangle) {
      setModeCamera(triangleView.position, triangleView.target);
    } else {
      if (showingShowcase) {
        showcase = buildButterflyShowcase(size, bookPages(config, 90));
        scene.add(showcase);
        updateShowcaseOpening();
      }
      const view = butterflyViews.get(activeGeometry);
      if (view) setModeCamera(view.position, view.target);
      else resetCamera();
    }
    if (!showingShowcase) {
      overlayControl.checked = modeSettings[activeGeometry].overlay;
    }
    simulationUI.forEach(control => { control.hidden = showingShowcase; });
    referenceAxes.forEach(axis => { axis.visible = !showingShowcase; });
    showcaseInfo.hidden = !showingShowcase;
    butterflyOpening.hidden = triangle;
    triangleUI.forEach(group => { group.hidden = !triangle; });
    butterflyUI.forEach(group => { group.hidden = !butterfly; });
    triangleObjects.visible = triangle;
    butterflyReference.visible = butterfly && overlayControl.checked;
    renderer.domElement.setAttribute('aria-label', {
      triangle: '3D book pages and triangular V-fold panels',
      butterfly: '3D book pages and butterfly V-fold wings',
      showcase: 'Illustrative 3D paper butterfly with adjustable book opening',
    }[activeGeometry]);
    clearButterfly();
    solverStatus.classList.remove('unconverged');
    solverStatus.textContent = '';
    // The slider holds the accepted angle; the exact field can contain an unfinished draft.
    if (triangle) exact.value = slider.value;
    updateSelectedGeometry();
  }

  geometryMode.addEventListener('change', () => {
    const triangle = geometryMode.value === 'triangle';
    if (triangle === (activeGeometry === 'triangle')) return;
    if (triangle) {
      modelMode.replaceChildren(...triangleModelOptions);
      modelMode.value = modeSettings.triangle.model;
    }
    const next = triangle ? 'triangle' : butterflyModel === 'showcase' ? 'showcase' : 'butterfly';
    selectGeometry(next);
  });

  async function update(angle) {
    const token=++generation;
    currentReport=null;exports.forEach(button=>button.disabled=true);
    try {
      const resolution=Number(document.querySelector('#resolution').value);
      const mesh=buildMesh(config,angle,resolution);
      const material={...defaultMaterial,mass_per_area_kg_m2:Number(document.querySelector('#mass').value),
        bending_stiffness_N_m:Number(document.querySelector('#bending').value),stretching_modulus_N_m:Number(document.querySelector('#stretching').value)};
      const gravity=document.querySelector('#gravity').checked?[0,0,-9.81]:[0,0,0];
      for(const id of ['mass','bending','stretching']) {
        const input=document.querySelector('#'+id);
        if(input.value===''||!input.validity.valid) throw Error('Enter valid material settings.');
      }
      const half=angle*Math.PI/360;
      for(const [i,sign] of [[0,-1],[1,1]]) {
        const x=sign*size*1.3*Math.sin(half),z=size*1.3*Math.cos(half);
        setSurface(pages[i],[[0,-size*.35,0],[x,-size*.35,z],[x,size*1.45,z],[0,size*1.45,0]],[0,1,2,0,2,3]);
        setSurface(overlay[i],Array.from({length:mesh.reference.length/3},(_,j)=>mesh.reference.slice(j*3,j*3+3)),mesh.triangles.filter(t=>t.panel===i).flatMap(t=>t.ids));
        overlay[i].visible=document.querySelector('#reference-overlay').checked;
      }
      slider.value=angle;exact.value=angle;document.querySelector('#angle-value').textContent=`${angle}°`;
      renderMesh(mesh,mesh.reference);
      let result={positions:mesh.reference,iterations:0,residual_N_m2:0,converged:true,reason:'prescribed_geometry'};
      const flexible=modelMode.value==='flexible';let computationMs=0;
      if(flexible) {
        solverStatus.textContent='Solving at a fixed angle…';
        const iterator=relax(mesh,material,defaultSolver,gravity);
        let step;
        do {
          const start=performance.now();step=iterator.next();computationMs+=performance.now()-start;
          if(!step.done) {
            solverStatus.textContent=`Solving · ${step.value.iteration} iterations · residual ${step.value.residual_N_m2.toExponential(2)} N/m²`;
            await new Promise(resolve=>setTimeout(resolve,0));
            if(token!==generation)return;
          }
        }while(!step.done);
        result=step.value;renderMesh(mesh,result.positions);
      }
      if(token!==generation)return;
      currentReport=makeReport(config,angle,mesh,material,defaultSolver,result,computationMs,gravity);
      if(!flexible) {
        currentReport.model='rigid_ideal_hinges';currentReport.material={};currentReport.solver_settings=null;
        currentReport.convergence={converged:null,reason:'not_applicable_prescribed_geometry',iterations:0,residual_N_m2:null};
        solverStatus.textContent='Rigid geometric baseline · no material simulation';
      } else {
        solverStatus.textContent=`${result.converged?'Converged numerical equilibrium':'UNCONVERGED — '+result.reason} · ${result.iterations} iterations · residual ${result.residual_N_m2.toExponential(2)} N/m² · ${computationMs.toFixed(0)} ms. Max displacement ${(currentReport.diagnostics.max_displacement_m*1000).toFixed(2)} mm; max edge strain ${(currentReport.diagnostics.max_abs_edge_strain*100).toFixed(2)}%. Uncalibrated; no contact handling.`;
      }
      solverStatus.classList.toggle('unconverged',flexible&&!result.converged);
      exports.forEach(button=>button.disabled=false);
    }catch(error) {if(token===generation) {solverStatus.textContent=error.message;solverStatus.classList.add('unconverged');}}
  }
  modelMode.addEventListener('change', () => {
    if (activeGeometry === 'triangle') {
      updateSelectedGeometry();
      return;
    }
    butterflyModel = modelMode.value;
    const next = butterflyModel === 'showcase' ? 'showcase' : 'butterfly';
    if (next === activeGeometry) updateSelectedGeometry();
    else selectGeometry(next);
  });
  for (const id of ['mass', 'bending', 'stretching', 'resolution', 'gravity']) {
    document.querySelector('#'+id).addEventListener('change', () => {
      if (activeGeometry === 'triangle') update(Number(exact.value));
    });
  }
  contactModel.addEventListener('change', () => {
    if (activeGeometry === 'butterfly' && modelMode.value === 'flexible') updateButterfly();
  });
  materialType.addEventListener('change', () => {
    if (materialType.value === 'custom') {
      for (const { key, input } of materialFields) input.value = lastCustom[key];
    }
    if (activeGeometry === 'butterfly' && modelMode.value === 'flexible') updateButterfly();
  });
  for (const { input } of materialFields) {
    input.addEventListener('input', () => {
      if (activeGeometry === 'butterfly' && modelMode.value === 'flexible' && materialType.value === 'custom') {
        updateButterfly();
      }
    });
  }
  butterflyAngle.addEventListener('input', () => {
    butterflyAngleValue.value = `${butterflyAngle.value}°`;
    if (activeGeometry === 'showcase') updateShowcaseOpening();
    else if (activeGeometry === 'butterfly') updateButterfly();
  });
  for (const control of [butterflyLevel, butterflyGravity]) {
    control.addEventListener('change', () => {
      if (activeGeometry === 'butterfly') updateButterfly();
    });
  }
  triangleBaselineControl.addEventListener('change', () => {
    triangleBaseline.visible = triangleBaselineControl.checked;
  });
  overlayControl.addEventListener('change', event => {
    if (activeGeometry === 'butterfly') butterflyReference.visible = event.target.checked;
    else if (activeGeometry === 'triangle') overlay.forEach(mesh => mesh.visible = event.target.checked);
  });
  function download(format) {
    if(activeGeometry !== 'triangle' || !currentReport)return;
    const blob=new Blob([format==='json'?JSON.stringify(currentReport,null,2):reportCSV([currentReport])],{type:format==='json'?'application/json':'text/csv'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`vfold-${modelMode.value}-${exact.value}.${format}`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  exports[0].addEventListener('click',()=>download('json'));exports[1].addEventListener('click',()=>download('csv'));
  slider.addEventListener('input', () => {
    if (activeGeometry === 'triangle') update(Number(slider.value));
  });
  exact.addEventListener('input', () => {
    if (activeGeometry === 'triangle' && exact.value !== '' && exact.validity.valid) update(Number(exact.value));
  });
  update(90);
  function resize() {
    const { width, height } = viewport.getBoundingClientRect();
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const poseTolerance = size * 1e-8;
    if (activeGeometry === 'butterfly' && butterflyPresetPosition &&
        camera.position.distanceTo(butterflyPresetPosition) < poseTolerance &&
        controls.target.distanceTo(butterflyTarget) < poseTolerance) {
      fitButterflyCamera();
    }
    if (activeGeometry === 'showcase' && showcasePresetPosition &&
        camera.position.distanceTo(showcasePresetPosition) < poseTolerance &&
        controls.target.distanceTo(showcaseTarget) < poseTolerance) {
      fitShowcaseCamera();
    }
    renderer.setSize(width, height);
    labels.setSize(width, height);
  }
  new ResizeObserver(resize).observe(viewport);
  resize();
  renderer.domElement.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    status.textContent = 'Graphics context lost. Reload the page to restore the viewer.';
  });
  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, camera);
    labels.render(scene, camera);
  });
  status.textContent = '';
}

start().catch(error => {
  console.error(error);
  status.textContent = `Viewer could not start: ${error.message}. Run npm install, serve with npm start, and use a WebGL-enabled browser.`;
});
