import { materialPresets } from './materials.js';
import { linkageCSV, linkageTravelM, solveLinkage } from './linkage.js';
import { createLinkageView } from './linkage-view.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { solve, validate } from './model.js';
import { buildMesh, relax, sampleMarkers, defaultMaterial, defaultSolver, makeReport, reportCSV, measureTipDihedral, measureCornerOpenings, measureCreases, hasCreaseCapability, registeredFlexibleModels } from './flexible.js';

import { validateBoxes } from './boxes.js';
import { validatePyramid } from './pyramid.js';
import { validateEiffel } from './eiffel.js';
import { validateBird } from './bird.js';
import { validateFins } from './fins.js';
import { validateHouse, smokeTravel, houseMesh } from './house.js';
import { foldKeyAngle, signedAngleDifference, dihedralArc } from './fold-controls.js';

const viewport = document.querySelector('#viewport');
const status = document.querySelector('#status');

async function start() {
  const response = await fetch('./configs/baseline.json');
  if (!response.ok) throw new Error(`Configuration request failed: ${response.status}`);
  const config = await response.json();
  validate(config);
  const butterflyResponse = await fetch('./configs/butterfly.json');
  if(!butterflyResponse.ok)throw Error('Could not load butterfly configuration');
  const butterflyConfig = await butterflyResponse.json();
  validate(butterflyConfig);
  const boxesResponse = await fetch('./configs/boxes.json');
  if(!boxesResponse.ok)throw Error('Could not load box configuration');
  const boxesConfig = await boxesResponse.json();
  validateBoxes(boxesConfig);
  const pyramidResponse = await fetch('./configs/pyramid.json');
  if(!pyramidResponse.ok)throw Error('Could not load box pyramid configuration');
  const pyramidConfig = await pyramidResponse.json();
  validatePyramid(pyramidConfig);
  const eiffelResponse = await fetch('./configs/eiffel.json');
  if(!eiffelResponse.ok)throw Error('Could not load Eiffel Tower configuration');
  const eiffelConfig = await eiffelResponse.json();
  validateEiffel(eiffelConfig);
  const birdResponse = await fetch('./configs/bird.json');
  if(!birdResponse.ok)throw Error('Could not load bird configuration');
  const birdConfig = await birdResponse.json();
  validateBird(birdConfig);
  const finsResponse = await fetch('./configs/fins.json');
  if(!finsResponse.ok)throw Error('Could not load fins configuration');
  const finsConfig = await finsResponse.json();
  validateFins(finsConfig);
  const houseResponse = await fetch('./configs/house.json');
  if(!houseResponse.ok)throw Error('Could not load house configuration');
  const houseConfig = await houseResponse.json();
  validateHouse(houseConfig);
  const configs = {triangle:config, butterfly:butterflyConfig, boxes:boxesConfig, pyramid:pyramidConfig, eiffel:eiffelConfig, fins:finsConfig, bird:birdConfig, house:houseConfig};
  // The bird keeps the bottom page flat and turns only the top page.
  const bottomFixed = type => configs[type]?.frame==='spine_y_bottom_page_fixed_z_up';
  // Box-like geometries share tabs, fold lines and the corner-opening comparison.
  const boxLike = type => type==='boxes'||type==='pyramid'||type==='eiffel'||type==='fins'||type==='bird'||type==='house';
  const displayName = {triangle:'V-fold', butterfly:'butterfly', boxes:'boxes', pyramid:'pyramid', eiffel:'tower', fins:'fins', bird:'bird', house:'house'};
  const extraModels=new Map(registeredFlexibleModels());
  for(const [id,model] of extraModels) {
    configs[id]=model.config;
    displayName[id]=model.label;
  }
  const g = config.geometry;
  const size = Math.max(g.attachment_length_m, g.ridge_length_m);
  // Separate the rendered paper from the page at contact, even when both
  // surfaces have exactly the same simulation coordinates.
  const panelDisplayLift = size * 0.0015;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#ffffff');
  const camera = new THREE.PerspectiveCamera(42, 1, size / 100, size * 100);
  camera.up.set(0, 0, 1);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute('aria-label', '3D book pages and pop-up mechanism');
  viewport.appendChild(renderer.domElement);
  const labels = new CSS2DRenderer();
  Object.assign(labels.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
  viewport.appendChild(labels.domElement);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = size * 0.5;
  controls.maxDistance = size * 15;
  function resetCamera() {
    const selected=document.querySelector('#geometry-type').value;
    if(selected==='linkage') {
      camera.position.set(size * 2.6, -size * 1.3, size * 2.5);
      controls.target.set(0, size * 0.55, size * 0.25);
    } else if(selected==='bird') {
      // From in front of and above the fixed bottom page, as in the reference
      // photos: spine on the left, the bird flying to the right. The strip is
      // full size (3 1/4 in), so the camera sits close.
      camera.position.set(size*0.3,-size*0.75,size*1.1);
      controls.target.set(size*0.25,size*0.42,size*0.1);
    } else if(selected==='house') {
      // From the front right, a little above the spread: the chimney and the
      // tab at the right page's front edge are both in view.
      camera.position.set(size*1.4,-size*2.6,size*1.6);
      controls.target.set(size*0.2,size*0.25,size*0.3);
    } else if(selected==='fins') {
      // From the front right, a little above the spread, looking along the row.
      camera.position.set(size*1.5,-size*1.3,size*1.2);
      controls.target.set(0,size*0.5,size*0.4);
    } else if(selected==='eiffel') {
      // From the front, a little above the spread: the tower is about 0.13 m tall.
      camera.position.set(0,-size*2.3,size*1.5);
      controls.target.set(0,size*0.55,size*0.6);
    } else if(selected==='pyramid') {
      // From the front, above the spread, as in the reference photograph.
      camera.position.set(0,-size*1.9,size*1.7);
      controls.target.set(0,size*0.45,size*0.25);
    } else if(selected==='boxes') {
      // Above the right page, looking at the box fronts and tops.
      camera.position.set(size*1.6,-size*1.9,size*2.4);
      controls.target.set(0,size*0.6,size*0.3);
    } else if(selected==='butterfly') {
      camera.position.set(0,-size*1.6,size*4.5);
      controls.target.set(0,size*0.65,size*0.15);
    } else {
      camera.position.set(size * 1.8, -size * 2.8, size * 3.4);
      controls.target.set(0, size * 0.35, size * 0.25);
    }
    controls.update();
  }
  resetCamera();
  document.querySelector('#reset').addEventListener('click', resetCamera);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x808890, 1.5));
  const light = new THREE.DirectionalLight(0xffffff, 1.2);
  light.position.set(size, -size, size * 3);
  light.castShadow=true;
  light.shadow.mapSize.set(1024,1024);
  Object.assign(light.shadow.camera,{left:-size*2.5,right:size*2.5,top:size*2.5,bottom:-size*2.5,near:size*0.1,far:size*10});
  light.shadow.normalBias=size*0.0005;
  light.shadow.camera.updateProjectionMatrix();
  scene.add(light);

  function surface(color, panel = false) {
    const geometry = new THREE.BufferGeometry();
    const material = new THREE.MeshStandardMaterial({
      color, side: THREE.DoubleSide, roughness: 0.85,
      // Depth bias separates coplanar panel/page drawing at 180° without moving landmarks.
      polygonOffset: panel, polygonOffsetFactor: panel ? -2 : 0,
      polygonOffsetUnits: panel ? -2 : 0,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow=panel;mesh.receiveShadow=!panel;
    scene.add(mesh);
    return mesh;
  }
  function setSurface(mesh, points, indices) {
    mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
    mesh.geometry.setIndex(indices);
    // Topology switches can change vertex count; Three.js reuses an existing normal buffer.
    if(mesh.geometry.getAttribute('normal')?.count!==points.length)mesh.geometry.deleteAttribute('normal');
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
  const linkageView = createLinkageView(scene, surface, setSurface);
  function renderPages(angle) {
    const half = angle * Math.PI / 360;
    for (const [i, sign] of [[0, -1], [1, 1]]) {
      const x = sign * size * 1.3 * Math.sin(half), z = size * 1.3 * Math.cos(half);
      const inner = [[0, -size * .35, 0], [x, -size * .35, z], [x, size * 1.45, z], [0, size * 1.45, 0]];
      // The visible backing lies outside the modeled page surfaces.
      const thickness = 0.001;
      const outer = inner.map(p => [p[0] + sign * thickness * Math.cos(half), p[1], p[2] - thickness * Math.sin(half)]);
      setSurface(pages[i], [...inner, ...outer], [0,1,2,0,2,3,4,6,5,4,7,6,0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0]);
    }
  }
  const triangleColors = ['#879ca6', '#b3bdc4'];
  const butterflyColors = ['#d34a16', '#e98125'];
  const panels = triangleColors.map(color => surface(color, true));
  const wingSwatches = [document.querySelector('.legend .left'), document.querySelector('.legend .right')];
  // Bird wings (panels 3 and 4), drawn apart from the body halves.
  const wings = [surface('#b8957a', true), surface('#d6bea6', true)];
  // Glue tabs of the box strips, lying flat on the pages (boxes only).
  const tabs = surface('#cfd6db', true);
  // The house's printed colours (panel 5), one colour per triangle.
  const coloured = surface('#ffffff', true);
  coloured.material.vertexColors=true;
  const hinges = [line('#687984', size * 0.004), line('#687984', size * 0.004), line('#687984', size * 0.004)];
  const freeEdges = [line('#637985', size * 0.002), line('#7e8d97', size * 0.002)];
  const overlay = panels.map(() => {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({color:'#677c89',wireframe:true,transparent:true,opacity:0.35,depthTest:true,depthWrite:false}));
    scene.add(mesh); return mesh;
  });
  const curves = [0,1,2].map(() => {const curve=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:'#52616b'}));scene.add(curve);return curve;});
  function setCurve(curve, ids, x) {
    curve.geometry.setAttribute('position',new THREE.Float32BufferAttribute(ids.flatMap(id=>x.slice(id*3,id*3+3)),3));
    curve.geometry.computeBoundingSphere();
  }
  // Box fold lines: page attachments and free corners, drawn as separate segments.
  const boxFolds=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:'#52616b'}));
  scene.add(boxFolds);
  const spine = line('#9caab3', size * 0.003);
  setLine(spine, [0, -size * 0.35, 0], [0, size * 1.45, 0]);

  function label(text, className) {
    const element = document.createElement('div');
    element.className = className;
    element.textContent = text;
    return new CSS2DObject(element);
  }
  const landmarks = [
    ['spine_origin', 'O · spine origin'], ['left_wing_tip', 'L · left tip'],
    ['right_wing_tip', 'R · right tip'], ['ridge_tip', 'C · ridge tip'],
    ['left_interior', 'IL · left interior'], ['right_interior', 'IR · right interior'],
    ['left_free_midpoint', 'FL · left free midpoint'], ['right_free_midpoint', 'FR · right free midpoint'],
    ['left_outer_tip', 'BL · left butterfly tip'], ['right_outer_tip', 'BR · right butterfly tip'],
    ...boxesConfig.geometry.boxes.flatMap((_,i)=>[
      [`box${i+1}_corner`,`K${i+1} · box ${i+1} corner fold`],
      [`box${i+1}_top_center`,`T${i+1} · box ${i+1} top centre`],
      [`box${i+1}_front_center`,`F${i+1} · box ${i+1} front centre`],
    ]),
    ...['left','right','top','back'].flatMap((name,i)=>[
      [`cube${i+1}_front_corner`,`F${i+1} · ${name} cube front corner fold`],
      [`cube${i+1}_back_corner`,`B${i+1} · ${name} cube back corner fold`],
    ]),
    ['tower_top','Top · tower tip'], ['level3_axis','L3 · third-level axis'],
    ['platform3_back_corner','P3 · third platform back corner'],
    ['platform2_front_corner','P2F · second platform front corner'], ['platform2_back_corner','P2B · second platform back corner'],
    ['base_front_corner','BF · base front corner, first platform'], ['base_back_corner','BB · base back corner, first platform'],
    ...finsConfig.geometry.fins.map((_,i)=>[`fin${i+1}_apex`,`A${i+1} · fin ${i+1} apex, top of its ridge`]),
    ['bird_head','H · bird beak tip'], ['tail_fold','T · tail, where the strip folds onto the top-page tab'],
    ['body_fold','B · body fold, the front of the body segment'], ['square_centre','X · centre of the X-square'],
    ['far_wing_tip','WF · far wing tip'], ['near_wing_tip','WN · near wing tip'],
    ['house_front_corner','HF · house front corner, on the spine'], ['roof_apex_front','RA · roof apex, top of the front hip'],
    ['chimney_top','CT · chimney top centre'], ['smoke_centre','S · smoke cloud centre'], ['tab_end','TB · smoke tab end'],
    ['page_anchor', 'A · left page anchor'], ['slider_pin', 'S · slider pin'],
    ['rocker_pivot', 'P · rocker pivot'], ['crank_pin', 'H · pushrod joint'], ['kite_center', 'K · kite centre'],
    ['strip_midpoint', 'M · flexible strip midpoint'],
    ['flyer_hinge', 'B · flyer hinge'],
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
    return { key, marker, row, tag };
  });
  const panelShowLabels = document.querySelector('#show-labels');
  // A small fixed-frame triad uses the same world axes as the exported data.
  const triadOrigin = new THREE.Vector3(-size * 1.2, -size * 0.4, 0);
  for (const [direction, color, name] of [
    [[1, 0, 0], 0x81939e, '+x'], [[0, 1, 0], 0x81939e, '+y spine'], [[0, 0, 1], 0x81939e, '+z up'],
  ]) {
    const dir = new THREE.Vector3(...direction);
    scene.add(new THREE.ArrowHelper(dir, triadOrigin, size * 0.3, color, size * 0.04, size * 0.02));
    const tag = label(name, 'axis');
    tag.position.copy(triadOrigin).addScaledVector(dir, size * 0.36);
    scene.add(tag);
  }
  document.querySelector('#geometry').textContent =
    `a = ${g.attachment_length_m} m · h = ${g.ridge_length_m} m · β = ${g.crease_angle_deg}°`;
  const slider = document.querySelector('#angle');
  // House smoke tab: the slider holds the fraction of the travel pushed in.
  const tabControls=document.querySelector('#tab-controls'),tabSlider=document.querySelector('#tab-push');
  const tabPush=()=>Number(tabSlider.value)*smokeTravel(houseConfig.geometry);
  const showTab=()=>document.querySelector('#tab-value').textContent=`${(tabPush()*1000).toFixed(1)} mm`;
  tabSlider.addEventListener('input',()=>{showTab();update(Number(exact.value));});
  showTab();
  const exact = document.querySelector('#exact-angle');
  let generation=0, currentReport=null, butterflyClosed=false;
  const pageRay=new THREE.Raycaster();
  function applyVisibility() {
    const showPanels = geometrySelector.value !== 'linkage' && !butterflyClosed;
    panels.forEach(mesh=>mesh.visible=showPanels);
    wings.forEach(mesh=>mesh.visible=!butterflyClosed);
    coloured.visible=!butterflyClosed;
    curves.forEach(mesh=>mesh.visible=showPanels);
    boxFolds.visible=tabs.visible=!butterflyClosed&&boxLike(geometrySelector.value);
    overlay.forEach(mesh=>mesh.visible=showPanels&&document.querySelector('#reference-overlay').checked);
    const linked = geometrySelector.value === 'linkage';
    const showMarkers = !linked || (linkageView.group.visible && linkageShowLinks.checked);
    const showTags = linked ? linkageShowLabels.checked : panelShowLabels.checked;
    for(const landmark of landmarks) {
      const target=landmark.marker.position;
      const ray=target.clone().sub(camera.position),distance=ray.length();
      pageRay.set(camera.position,ray.normalize());
      const occluded=pageRay.intersectObjects(pages,false).some(hit=>hit.distance<distance-0.00001);
      landmark.marker.visible=landmark.available&&showMarkers&&!butterflyClosed&&!occluded;
      landmark.tag.visible = showTags;
    }
  }
  const modelMode=document.querySelector('#model-mode');
  const geometrySelector=document.querySelector('#geometry-type');
  for(const [id,model] of extraModels) {
    geometrySelector.add(new Option(model.label,id));
  }
  const attachmentControls = document.querySelector('#triangle-attachment-controls');
  const attachmentAngle = document.querySelector('#attachment-angle');
  attachmentAngle.value = String(config.geometry.crease_angle_deg);
  const creaseControls=document.querySelector('#crease-controls');
  const creaseReadout=document.querySelector('#crease-stiffness');
  const creasePresets=[0,0.00003,0.0001,0.0003,0.001];
  const creasePreset=Object.create(null);
  const resolutionSelector=document.querySelector('#resolution');
  const butterflyFlexible=()=>geometrySelector.value==='butterfly'&&modelMode.value==='flexible';
  const boxesFlexible=()=>boxLike(geometrySelector.value)&&modelMode.value==='flexible';
  let comparisonMesh;
  const creaseActive=()=>modelMode.value==='flexible'&&
    comparisonMesh?.geometry_type===geometrySelector.value&&hasCreaseCapability(comparisonMesh);
  // Box-like models compare every corner-fold opening. The arcs feature item 3
  // (box 3, the long top, or the pyramid's top cube), or the tallest middle fin.
  const featuredIndex=()=>geometrySelector.value==='fins'?finsConfig.geometry.fins.length>>1:geometrySelector.value==='house'||extraModels.has(geometrySelector.value)?0:2;
  const measureCrease=(mesh,positions)=> {
    if(mesh.corner_probes) return measureCornerOpenings(mesh,positions);
    if(!extraModels.has(mesh.geometry_type)) return measureTipDihedral(mesh,positions);
    const angles=measureCreases(mesh,positions);
    return angles.some(Number.isFinite)?angles:null;
  };
  const rowLabel=b=>extraModels.has(geometrySelector.value)
    ?comparisonMesh?.creases[b]?.seam??comparisonMesh?.creases[b]?.id??`Fold ${b+1}`
    :geometrySelector.value==='house'?['House front corner','House back corner','Front roof hip','Back roof hip','Backdrop ridge'][b]:geometrySelector.value==='fins'?`Fin ${b+1}`:geometrySelector.value==='eiffel'?['Base corner','Second platform corner','Fin crossing'][b]
    :geometrySelector.value==='pyramid'?['Left cube','Right cube','Top cube','Back cube'][b]:`Box ${b+1}`;
  const featured=value=>Array.isArray(value)?value[featuredIndex()]:value;
  const boxRows=document.querySelector('#crease-box-values');
  const butterflyCreaseNote=document.querySelector('#butterfly-crease-note');
  const comparison=document.querySelector('#crease-comparison');
  const comparisonStatus=document.querySelector('#crease-comparison-status');
  const comparisonValues=['off','on','difference'].map(name=>document.querySelector('#crease-'+name));
  const comparisonArcs=['off','on'].map(name=>document.querySelector('#crease-'+name+'-arc'));
  let baseline, foldTimer;
  function showComparison(message, off=null, on=null, disabled=false) {
    const degrees=rad=>rad*180/Math.PI;
    const format=rad=>rad===null||rad===undefined?'—':degrees(rad).toFixed(2)+'°';
    const difference=(a,b)=>a===null||b===null||a===undefined||b===undefined?null:signedAngleDifference(b,a);
    const signed=delta=>delta===null?'—':(degrees(delta)>=0?'+':'')+format(delta);
    const [mainOff,mainOn]=[featured(off),featured(on)];
    comparisonValues[0].textContent=format(mainOff);
    comparisonValues[1].textContent=disabled?'Disabled':format(mainOn);
    comparisonValues[2].textContent=signed(difference(mainOff,mainOn));
    comparisonArcs.forEach((arc,i)=>arc.setAttribute('d',dihedralArc(i===0?mainOff??null:disabled?null:mainOn??null,45+90*i)));
    const boxes=Array.isArray(off)||Array.isArray(on);
    boxRows.hidden=!boxes;
    const count=Math.max(Array.isArray(off)?off.length:0,Array.isArray(on)?on.length:0);
    if(boxes) boxRows.replaceChildren(...Array.from({length:count},(_,b)=>{
      const row=document.createElement('div'),pick=v=>Array.isArray(v)?v[b]:null;
      row.textContent=`${rowLabel(b)} · OFF ${format(pick(off))} · ON ${disabled?'Disabled':format(pick(on))} · Δ ${disabled?'—':signed(difference(pick(off),pick(on)))}`;
      return row;
    }));
    comparisonStatus.textContent=message;
  }
  function setBookAngle(angle) {
    slider.value=angle;exact.value=angle;document.querySelector('#angle-value').textContent=`${angle}°`;
  }
  async function solveFlexible(mesh,material,settings,gravity,token,onProgress) {
    const iterator=relax(mesh,material,settings,gravity);
    let computationMs=0;
    while(token===generation) {
      const start=performance.now(),step=iterator.next();
      computationMs+=performance.now()-start;
      if(step.done)return {result:step.value,computationMs};
      onProgress?.(step.value);
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    return null;
  }
  const formatProgress=({iteration,residual_N_m2})=>
    `${iteration} iterations · residual ${residual_N_m2.toExponential(2)} N/m²`;
  const solverStatus=document.querySelector('#solver-status');
  const exports=[document.querySelector('#export-json'),document.querySelector('#export-csv')];
  const linkageControls = document.querySelector('#linkage-controls');
  const linkageDrive = document.querySelector('#linkage-drive');
  const linkageStrip = document.querySelector('#linkage-strip');
  const linkageManual = document.querySelector('#linkage-manual');
  const linkageTravel = document.querySelector('#linkage-travel');
  const linkageShowLinks = document.querySelector('#linkage-show-links');
  const linkageShowPath = document.querySelector('#linkage-show-path');
  const linkageShowLabels = document.querySelector('#linkage-show-labels');
  const foldKeysHint = document.querySelector('#fold-keys-hint');
  const linkageReadout = document.querySelector('#linkage-readout');
  const linkagePaperReadout = document.querySelector('#linkage-paper-readout');
  const panelSections = ['panel-model-controls', 'material-settings', 'panel-legend-title', 'panel-legend',
    'panel-label-control', 'panel-landmark-note', 'panel-limit-note'].map(id => document.getElementById(id));
  linkageTravel.max = linkageTravelM * 1000;
  for (const input of [linkageDrive, linkageTravel, linkageStrip, linkageShowLinks, linkageShowPath]) {
    input.addEventListener(input === linkageTravel ? 'input' : 'change', () => update(Number(slider.value)));
  }

  function renderLinkage(angle, manual) {
    const preset = linkageStrip.value === 'rigid' ? null : linkageStrip.value;
    const pose = solveLinkage(angle, manual ? Number(linkageTravel.value) / 1000 : null, preset);
    const { kite_height_above_page_m: height, slider_travel_m: travel, rocker_angle_deg: rotation,
      paper_strip: paper } = pose;
    linkageView.render(pose, { showLinks: linkageShowLinks.checked, showPath: linkageShowPath.checked });
    hinges.forEach(hinge => hinge.visible = false);
    freeEdges.forEach(edge => edge.visible = false);
    renderLandmarks(pose.landmarks_m);
    linkageReadout.textContent = `${(1000 * travel).toFixed(1)} mm strip travel · ${rotation.toFixed(1)}° lever rotation · ${(1000 * height).toFixed(1)} mm above the page`;
    linkagePaperReadout.hidden = !paper;
    if (paper) {
      const rigidHeight = 1000 * paper.rigid_reference_height_m;
      linkagePaperReadout.textContent = `${(1000 * paper.bow_m).toFixed(1)} mm strip bow · ${rigidHeight.toFixed(1)} mm kite height with rigid strip`;
    }
    const description = paper ? 'Flexible push strip · uncalibrated' : 'Rigid linkage';
    solverStatus.textContent = manual
      ? `${description} · book held flat`
      : `${description} · opening the pages drives the strip`;
    document.querySelector('#geometry').textContent = '75 mm drive strip · 42 mm pushrod · 50 mm rocker';
    return pose;
  }

  function renderMesh(mesh,positions) {
    const displayPositions = positions.map((value, index) => index % 3 === 2 ? value + panelDisplayLift : value);
    const points=Array.from({length:positions.length/3},(_,i)=>displayPositions.slice(i*3,i*3+3));
    const generic=extraModels.has(mesh.geometry_type);
    const colors = mesh.geometry_type === 'butterfly' ? butterflyColors : triangleColors;
    panels.forEach((panel, i) => {
      panel.material.color.set(colors[i]);
      wingSwatches[i].style.backgroundColor = colors[i];
      setSurface(panel, points, mesh.triangles.filter(t=>!generic&&t.panel===i&&!t.color).flatMap(t=>t.ids));
    });
    wings.forEach((wing,i)=>setSurface(wing,points,mesh.triangles.filter(t=>!generic&&t.panel===i+3).flatMap(t=>t.ids)));
    setSurface(tabs,points,mesh.triangles.filter(t=>!generic&&t.panel===2&&!t.color).flatMap(t=>t.ids));
    // Each coloured triangle gets its own vertices, so colours stay flat where
    // welded panels of different colours meet (the flexible house).
    const paint=mesh.triangles.filter(t=>generic||t.color),corners=paint.flatMap(t=>t.ids.map(id=>points[id]));
    setSurface(coloured,corners,corners.map((_,i)=>i));
    const colours=new Float32Array(corners.length*3),c=new THREE.Color();
    const panelColors=new Map();
    paint.forEach((t,i)=>{
      if(generic&&!panelColors.has(t.panel)) panelColors.set(t.panel,colors[panelColors.size%colors.length]);
      c.set(t.color??panelColors.get(t.panel));for(let k=0;k<3;k++)colours.set([c.r,c.g,c.b],(3*i+k)*3);});
    coloured.geometry.setAttribute('color',new THREE.BufferAttribute(colours,3));
    const p=sampleMarkers(mesh,positions);
    [p.left_wing_tip,p.right_wing_tip].forEach((tip,i)=>{hinges[i].visible=mesh.geometry_type==='triangle';if(hinges[i].visible)setLine(hinges[i],p.spine_origin,tip);});
    hinges[2].visible=false;freeEdges.forEach(edge=>edge.visible=false);
    setCurve(curves[0],mesh.ridge,displayPositions);
    curves.slice(1).forEach((curve,side)=>setCurve(curve,mesh.free_boundaries[side]??[],displayPositions));
    // The house's smoke strip is hidden under the page and inside the wall:
    // draw it on top, as an x-ray line.
    curves[1].material.depthTest=mesh.geometry_type!=='house';curves[1].renderOrder=mesh.geometry_type==='house'?2:0;
    if(mesh.corner_edges) {
      // Each fold is a polyline through its mesh vertices so bent folds stay attached.
      const folds=[...mesh.attachment_edges,...mesh.corner_edges].flatMap(ids=>ids.slice(1).flatMap((id,i)=>[ids[i],id]));
      boxFolds.geometry.setAttribute('position',new THREE.Float32BufferAttribute(folds.flatMap(id=>displayPositions.slice(id*3,id*3+3)),3));
      boxFolds.geometry.computeBoundingSphere();
    }
    renderLandmarks(p);
  }
  function renderLandmarks(p) {
    for(const landmark of landmarks) {
      const {key,marker,row}=landmark;
      landmark.available=Boolean(p[key]);
      marker.visible=Boolean(p[key]);row.hidden=!p[key];
      if(!p[key])continue;
      marker.position.set(...p[key]);
      marker.position.z += panelDisplayLift;
      p[key].forEach((v,i)=>row.cells[i+1].textContent=v.toFixed(5));
    }
  }
  async function update(angle) {
    clearTimeout(foldTimer);
    const token=++generation;
    solverStatus.classList.remove('solving', 'unconverged');
    comparisonStatus.classList.remove('solving');
    currentReport=null;exports.forEach(button=>button.disabled=true);
    comparisonMesh=null;
    comparison.hidden=creaseControls.hidden=true;
    comparisonStatus.textContent='';
    const geometryType=geometrySelector.value;
    const linked = geometryType === 'linkage';
    const manual = linked && linkageDrive.value === 'manual';
    panelSections.forEach(section => section.hidden = linked);
    linkageControls.hidden = document.querySelector('#linkage-landmark-note').hidden = !linked;
    linkageManual.hidden = !manual;
    linkageShowPath.disabled = manual;
    slider.disabled = exact.disabled = foldKeysHint.hidden = manual;
    if (manual) angle = 180;
    linkageView.group.visible = false;
    butterflyClosed = geometryType === 'butterfly' && angle <= 0.001;
    tabControls.hidden=geometryType!=='house'||modelMode.value==='flexible';
    attachmentControls.hidden = geometryType !== 'triangle';
    let compare=false, convergedOn=null, cachedOffAngle=null, activeCrease='Crease OFF';
    try {
      renderPages(angle);
      setBookAngle(angle);
      if (linked) {
        currentReport = renderLinkage(angle, manual);
        exports.forEach(button => button.disabled = false);
        return;
      }
      const resolution=Number(resolutionSelector.value);
      // The triangle's attachment angle β comes from its selector.
      const activeConfig=geometryType==='triangle'
        ?{...config,geometry:{...config.geometry,crease_angle_deg:Number(attachmentAngle.value)}}
        :configs[geometryType];
      const activeGeometry=activeConfig.geometry??{};
      document.querySelector('#legend-left').textContent=geometryType==='house'?'House, roof and chimney (printed colours)':geometryType==='fins'?'Left fin halves':geometryType==='bird'?'Bird body and strip':geometryType==='eiffel'?'Walls and fins A':geometryType==='pyramid'?'Cube faces A':geometryType==='boxes'?'Box tops':'Left wing';
      document.querySelector('#legend-right').textContent=geometryType==='house'?'Backdrop of trees, bushes and fence; smoke on its strip':geometryType==='fins'?'Right fin halves':geometryType==='bird'?'X-square sides':geometryType==='eiffel'?'Walls and fins B':geometryType==='pyramid'?'Cube faces B':geometryType==='boxes'?'Box fronts':'Right wing';
      document.querySelector('#fold-description').textContent=geometryType==='house'?'Wall corners, eaves and hips · front walls and backdrop glued on 45° lines · hidden smoke strip':geometryType==='fins'?'Fin ridges (mountain) · half-bases glued in a V across the spine':geometryType==='bird'?'Strip folds and X-square creases (wings and their tucks in sand) · tabs glued to both pages':geometryType==='eiffel'?'Tube and platform corners, fin joints and slot · feet glued on 45° lines':geometryType==='pyramid'?'Tube folds · page hinges under the outer front faces':geometryType==='boxes'?'Parallel folds · page attachments & box corners':geometryType==='butterfly'?'Body crease O–C · narrow root support':'Hinges O–L, O–R, O–C';
      // "a–b" from first to last value, or one value when they all agree.
      const range=values=>values.every(v=>v===values[0])?`${values[0]}`:`${values[0]}–${values.at(-1)}`;
      const solverSettings={...defaultSolver,...activeConfig.solver_settings};
      document.querySelector('#solver-notes').textContent=`${materialPreset.poisson_ratio ?? defaultMaterial.poisson_ratio} Poisson ratio · force residual ≤ ${solverSettings.residual_tolerance_N_m2} N/m² · limit ${solverSettings.max_iterations} iterations. Page contact enabled. Self-intersection is unchecked.`;
      document.querySelector('#geometry').textContent=extraModels.has(geometryType)?displayName[geometryType]:geometryType==='house'
        ?`House: s = ${activeGeometry.house.side_m} m · walls ${activeGeometry.house.wall_height_m} m · roof ${activeGeometry.house.roof_height_m} m · chimney ${activeGeometry.chimney.width_m} m, ${activeGeometry.chimney.height_above_eave_m} m above the eaves · smoke travel ${(smokeTravel(activeGeometry)*1000).toFixed(0)} mm`
        :geometryType==='bird'
        ?`Bird: strip ${activeGeometry.strip_width_m} m wide · body segment ${activeGeometry.body_m} m · X-square ${activeGeometry.strip_width_m} m · link ${activeGeometry.link_m} m · open body height ${activeGeometry.open_body_height_m} m · bottom page fixed`
        :geometryType==='fins'
        ?`Fins: ${activeGeometry.fins.length} hollow triangles · half-bases ${range(activeGeometry.fins.map(f=>f.half_base_m??activeGeometry.half_base_m))} m · heights ${Math.min(...activeGeometry.fins.map(f=>f.height_m))}–${Math.max(...activeGeometry.fins.map(f=>f.height_m))} m · glue angles ${range(activeGeometry.fins.map(f=>f.glue_angle_deg??activeGeometry.glue_angle_deg))}° · ridge angles ${range(activeGeometry.fins.map(f=>f.ridge_angle_deg??activeGeometry.ridge_angle_deg))}° · band ${activeGeometry.band_m} m`
        :geometryType==='eiffel'
        ?`Tower: base ${activeGeometry.base_m} m · height ${activeGeometry.height_m} m · platforms at ${activeGeometry.level1_m}, ${activeGeometry.level2_m} and ${activeGeometry.level3_m} m`
        :geometryType==='pyramid'
        ?`Cubes: s = ${activeGeometry.side_m} m · H = ${activeGeometry.height_m} m · page hinges at 45° to the spine`
        :geometryType==='boxes'
        ?activeGeometry.boxes.map((box,i)=>`Box ${i+1}: w = ${box.width_m} m · H = ${box.height_m} m · D = ${box.depth_m} m`).join(' · ')
        :`a = ${activeGeometry.attachment_length_m} m · h = ${activeGeometry.ridge_length_m} m · β = ${activeGeometry.crease_angle_deg}°`;
      // Rigid house: the coloured, printed model with the smoke tab. Flexible:
      // the paper mesh only.
      const mesh=geometryType==='house'&&modelMode.value!=='flexible'?houseMesh({...activeConfig,tab_push_m:tabPush()},angle):buildMesh(activeConfig,angle,resolution,geometryType);
      comparisonMesh=mesh;
      compare=creaseActive();
      comparison.hidden=creaseControls.hidden=!compare;
      const stiffness=compare?creasePresets[creasePreset[geometryType]??0]:0;
      creaseReadout.value=`${stiffness} N/rad²`;
      butterflyCreaseNote.hidden=!butterflyFlexible()&&!boxesFlexible();
      const boxes=boxLike(geometryType), generic=extraModels.has(geometryType);
      document.querySelector('#crease-comparison-title').textContent=generic?'Signed physical fold dihedral':geometryType==='house'
        ?'House front-corner opening · mid-height (rigid = rhombus angle, rest 90° at 180°)'
        :geometryType==='fins'
        ?`Fin ${featuredIndex()+1} ridge opening · mid-height (rigid: set by its glue and ridge angles, rest at 180°)`
        :geometryType==='eiffel'
        ?'Fin crossing · front quadrant below the third level (rigid = rhombus angle, rest 90° at 180°)'
        :geometryType==='pyramid'
        ?'Top cube front-corner opening · mid-height (rigid = rhombus angle, rest 90° at 180°)'
        :boxes?`Box ${featuredIndex()+1} corner-fold opening · mid-span (rigid = book angle, rest 90°)`:'Tip-adjacent O–C ridge dihedral';
      comparison.setAttribute('aria-label',generic?'Signed physical fold dihedrals':geometryType==='house'?'House, roof and backdrop fold openings':geometryType==='fins'?'Fin ridge openings':geometryType==='eiffel'?'Tower fold openings':geometryType==='pyramid'?'Cube front-corner openings':boxes?'Box corner-fold openings':'Tip-adjacent ridge dihedral');
      document.querySelector('#crease-controls-label').textContent=boxes||generic?'Fold crease stiffness':'Ridge crease stiffness';
      if(boxesFlexible()&&geometryType==='house') {
        butterflyCreaseNote.textContent='Experimental house crease response · springs on wall and chimney corners, eaves, hips, glue hinges and the backdrop · roof halves separate · smoke and tab not modelled · rest at 180° · Uncalibrated numerical model';
      } else if(boxesFlexible()&&geometryType==='fins') {
        butterflyCreaseNote.textContent='Experimental fin crease response · springs on every ridge and glue hinge · rest at 180° · Uncalibrated numerical model';
      } else if(boxesFlexible()&&geometryType==='eiffel') {
        butterflyCreaseNote.textContent='Experimental tower crease response · springs on tube and platform corners, fin glue joints and feet · frictionless fin slot · rest at 180° · Uncalibrated numerical model';
      } else if(boxesFlexible()&&geometryType==='pyramid') {
        butterflyCreaseNote.textContent='Experimental pyramid crease response · springs on every tube fold and both page hinges · rest at the 180° cubes · Uncalibrated numerical model';
      } else if(boxesFlexible()) {
        butterflyCreaseNote.textContent='Experimental box crease response · springs on back, corner and floor folds · rest at the 90° box · Uncalibrated numerical model';
      } else if(butterflyFlexible()) {
        butterflyCreaseNote.textContent=compare
          ?'Experimental Butterfly crease response · Fixed resolution n=2 · Uncalibrated numerical model'
          :'Experimental Butterfly crease comparison unavailable at this resolution. Select n=2 to enable it.';
      }
      const creaseOn=stiffness>0;
      activeCrease=creaseOn?'Crease ON':'Crease OFF';
      if(compare)showComparison('Comparison pending…');
      const material={...defaultMaterial,...materialPreset,mass_per_area_kg_m2:Number(document.querySelector('#mass').value),
        bending_stiffness_N_m:Number(document.querySelector('#bending').value),stretching_modulus_N_m:Number(document.querySelector('#stretching').value)};
      const activeMaterial=stiffness?{...material,crease_stiffness_N_rad2:stiffness}:material;
      const gravity=document.querySelector('#gravity').checked?[0,0,-9.81]:[0,0,0];
      for(const id of ['mass','bending','stretching']) {
        const input=document.querySelector('#'+id);
        if(input.value===''||!input.validity.valid) throw Error('Enter valid material settings.');
      }
      // Closed pop-ups coincide with the pages; hide them (display only).
      butterflyClosed=geometryType!=='triangle'&&angle<=0.001;
      const half=angle*Math.PI/360, turn=angle*Math.PI/180;
      for(const [i,sign] of [[0,-1],[1,1]]) {
        // Each page: its direction away from the spine and its outward normal.
        // Symmetric frame: pages at ±θ/2 from vertical. Bird: the bottom page
        // (right) stays flat and the top page (left) turns through θ.
        const [along,outward]=bottomFixed(geometryType)
          ?(i===0?[[Math.cos(turn),0,Math.sin(turn)],[-Math.sin(turn),0,Math.cos(turn)]]:[[1,0,0],[0,0,-1]])
          :[[sign*Math.sin(half),0,Math.cos(half)],[sign*Math.cos(half),0,-Math.sin(half)]];
        const x=along[0]*size*1.3,z=along[2]*size*1.3;
        const inner=[[0,-size*.35,0],[x,-size*.35,z],[x,size*1.45,z],[0,size*1.45,0]];
        // Visual backing is outside the book interior; simulation still uses ideal page planes.
        const thickness=0.001;
        const outer=inner.map(p=>p.map((v,k)=>v+thickness*outward[k]));
        setSurface(pages[i],[...inner,...outer],[0,1,2,0,2,3,4,6,5,4,7,6,0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0]);
        setSurface(overlay[i],Array.from({length:mesh.reference.length/3},(_,j)=>mesh.reference.slice(j*3,j*3+3)),mesh.triangles.filter(t=>t.panel===i||t.panel===i+3).flatMap(t=>t.ids));
        overlay[i].visible=document.querySelector('#reference-overlay').checked;
      }
      renderMesh(mesh,mesh.reference);
      let result={positions:mesh.reference,iterations:0,residual_N_m2:0,converged:true,reason:'prescribed_geometry'};
      const flexible=modelMode.value==='flexible';let computationMs=0;
      // Config and resolution determine the reference mesh and its pins.
      const baselineKey=compare?JSON.stringify([geometryType,activeConfig,angle,resolution,material,solverSettings,gravity]):null;
      if(creaseOn&&baseline?.key===baselineKey&&baseline.result.converged) {
        cachedOffAngle=measureCrease(mesh,baseline.result.positions);
      }
      const offStatus=creaseOn?(cachedOffAngle===null?' · Crease OFF: Pending (not started)':' · Crease OFF: Converged'):'';
      if(flexible) {
        const cachedMain=compare&&!creaseOn&&baseline?.key===baselineKey;
        const progressStatus=compare?comparisonStatus:solverStatus;
        const solving=compare?`${activeCrease}: Solving`:'Solving';
        solverStatus.textContent=compare?'Flexible simulation at a fixed angle':'Solving at a fixed angle…';
        if(!cachedMain) {
          progressStatus.classList.add('solving');
          if(compare)showComparison(`${solving}…`,cachedOffAngle);
        }
        const solved=cachedMain
          ?baseline:await solveFlexible(mesh,activeMaterial,solverSettings,gravity,token,progress=>{
            progressStatus.textContent=`${solving} · ${formatProgress(progress)}`;
          });
        if(!solved||token!==generation)return;
        progressStatus.classList.remove('solving');
        ({result,computationMs}=solved);
        if(compare&&!stiffness) baseline={key:baselineKey,...solved};
        renderMesh(mesh,result.positions);
      }
      if(token!==generation)return;
      currentReport=makeReport(activeConfig,angle,mesh,activeMaterial,solverSettings,result,computationMs,gravity);
      if(!flexible) {
        currentReport.model=generic?'rigid_prescribed_geometry':mesh.mounting==='house_smoke_tab'?'rigid_house_smoke_tab':mesh.mounting==='waterbomb_strip_bird'?'rigid_waterbomb_strip_bird':mesh.mounting==='hollow_fins'?'rigid_hollow_fins':mesh.mounting==='eiffel_lattice'?'rigid_eiffel_lattice':mesh.mounting==='box_pyramid'?'rigid_box_pyramid':mesh.mounting==='parallel_fold'?'rigid_parallel_fold':mesh.mounting!=='raised_vfold'?'rigid_body_supported_wings':'rigid_ideal_hinges';currentReport.material={};currentReport.solver_settings=null;
        currentReport.convergence={converged:null,reason:'not_applicable_prescribed_geometry',iterations:0,residual_N_m2:null};
        solverStatus.textContent=butterflyClosed?`Closed book · ${displayName[geometryType]} concealed (display only)`:mesh.mounting==='house_smoke_tab'?`House · rigid box, roof and backdrop on 45° V-folds (standing at 180°) · tab pushed in ${(tabPush()*1000).toFixed(1)} mm lifts the smoke ${(tabPush()*1000).toFixed(1)} mm`:mesh.mounting==='waterbomb_strip_bird'?'Flapping bird · rigid strip with a waterbomb X-square on a fold schedule fitted to the reference photos (bottom page fixed, top page at the book angle)':mesh.mounting==='hollow_fins'?'Hollow fins · rigid V-fold halves turn about their glue lines (fanned row, standing at 180°)':mesh.mounting==='eiffel_lattice'?'Eiffel Tower · rigid walls and fins follow the 45° hinge linkage (square at 180°)':mesh.mounting==='box_pyramid'?'Box pyramid · rigid faces follow the prism linkage (square cubes at 180°)':mesh.mounting==='parallel_fold'?'Parallel-fold boxes · rigid faces follow the parallelogram linkage (square at 90°)':mesh.mounting==='spine_root_support'?'Body-supported butterfly · wings raised above pages (prescribed support angle)':mesh.mounting==='spine'?'Spine-mounted butterfly · rigid wings follow the pages':'Rigid geometric baseline · no material simulation';
      } else {
        solverStatus.textContent=`${result.converged?'Converged numerical equilibrium':'UNCONVERGED — '+result.reason} · ${result.iterations} iterations · residual ${result.residual_N_m2.toExponential(2)} N/m² · ${computationMs.toFixed(0)} ms. Max displacement ${(currentReport.diagnostics.max_displacement_m*1000).toFixed(2)} mm; max edge strain ${(currentReport.diagnostics.max_abs_edge_strain*100).toFixed(2)}%. Uncalibrated · page contact enabled.`;
      }
      if(mesh.mounting==='house_smoke_tab'&&!butterflyClosed) {
        // The house's vertical tips toward the front edge as the book closes,
        // so a raised cloud can poke past it: the tab should be pulled first.
        const front=Math.min(...mesh.triangles.filter(t=>t.kind==='smoke').flatMap(t=>t.ids.map(id=>mesh.reference[id*3+1])));
        if(front<-0.035)solverStatus.textContent+=` · Smoke pokes ${((-0.035-front)*1000).toFixed(1)} mm past the front edge: pull the tab before closing`;
      }
      if(creaseOn)solverStatus.textContent='Crease ON: '+solverStatus.textContent;
      if(butterflyClosed&&flexible)solverStatus.textContent=`Closed-book display · ${displayName[geometryType]} concealed. `+solverStatus.textContent;
      solverStatus.classList.toggle('unconverged',flexible&&!result.converged);
      if(compare) {
        currentReport.crease_comparison_status=creaseOn?'unavailable':'disabled';
        if(creaseOn) currentReport.creases.forEach(crease=>{
          crease.on_signed_dihedral_rad=crease.signed_dihedral_rad??null;
          crease.off_signed_dihedral_rad=null;
          crease.difference_rad=null;
        });
      }
      exports.forEach(button=>button.disabled=creaseOn&&result.converged);
      if(compare) {
        const on=result.converged?measureCrease(mesh,result.positions):null;
        if(on===null) {
          const reason=result.converged?'tip dihedral is undefined':result.reason;
          showComparison(`${activeCrease}: Unavailable · ${reason}${offStatus}`,cachedOffAngle);
        } else if(!stiffness) {
          showComparison('Crease resistance disabled',on,on,true);
        } else {
          const pending='Crease OFF: Solving';
          const onSummary=' · Crease ON: Converged';
          const cachedOff=baseline?.key===baselineKey;
          convergedOn=on;
          if(!cachedOff) {
            showComparison(pending+onSummary,null,convergedOn);
            comparisonStatus.classList.add('solving');
          }
          let lastProgress=-Infinity;
          const offSolve=cachedOff
            ?baseline:await solveFlexible(mesh,material,solverSettings,gravity,token,progress=>{
              const now=performance.now();
              if(now-lastProgress<150)return;
              lastProgress=now;
              comparisonStatus.textContent=`${pending} · ${formatProgress(progress)}${onSummary}`;
            });
          if(!offSolve||token!==generation)return;
          comparisonStatus.classList.remove('solving');
          baseline={key:baselineKey,...offSolve};
          const off=offSolve.result.converged?measureCrease(mesh,offSolve.result.positions):null;
          const offAngles=offSolve.result.converged?measureCreases(mesh,offSolve.result.positions):[];
          for(const [i,crease] of currentReport.creases.entries()) {
            crease.off_signed_dihedral_rad=offAngles[i]??null;
            crease.on_signed_dihedral_rad=crease.signed_dihedral_rad??null;
            crease.difference_rad=crease.off_signed_dihedral_rad===null||crease.on_signed_dihedral_rad===null
              ?null:signedAngleDifference(crease.on_signed_dihedral_rad,crease.off_signed_dihedral_rad);
          }
          currentReport.crease_comparison_status=off===null?'unavailable':'available';
          if(off===null) {
            const reason=offSolve.result.converged?'dihedral is undefined':offSolve.result.reason;
            showComparison('Crease ON: Converged · Crease OFF: Unavailable · '+reason,null,convergedOn);
          } else {
            const status='Crease ON: Converged · Crease OFF: Converged · '+
              formatProgress({iteration:offSolve.result.iterations,residual_N_m2:offSolve.result.residual_N_m2});
            showComparison(status,off,on);
          }
        }
      }
      exports.forEach(button=>button.disabled=false);
    }catch(error) {
      if(token!==generation)return;
      solverStatus.classList.remove('solving');
      comparisonStatus.classList.remove('solving');
      if(compare) {
        const message=`Unavailable · ${error.message}`;
        const status=convergedOn!==null?'Crease ON: Converged · Crease OFF: '+message
          :`${activeCrease}: ${message}`;
        showComparison(status,cachedOffAngle,convergedOn);
      }
      if(currentReport) exports.forEach(button=>button.disabled=false);
      if(!currentReport) {
        solverStatus.textContent=error.message;solverStatus.classList.add('unconverged');
      }
    }
  }
  const presetSelector = document.querySelector('#material-preset');
  let materialPreset = {};
  const materialFields = {
    mass: 'mass_per_area_kg_m2',
    bending: 'bending_stiffness_N_m',
    stretching: 'stretching_modulus_N_m',
  };
  function geometryMaterial(config) {
    if (config === configs.triangle) return materialPresets.printer;
    return { ...defaultMaterial, ...config.material_defaults };
  }
  function applyMaterialPreset(config) {
    materialPreset = materialPresets[presetSelector.value] ?? geometryMaterial(config);
    const material = materialPreset;
    for (const [id, property] of Object.entries(materialFields)) {
      document.getElementById(id).value = material[property];
    }
  }
  presetSelector.addEventListener('change', () => {
    if (materialPresets[presetSelector.value]?.membrane_model === 'neo_hookean') {
      creasePreset[geometrySelector.value] = 0;
    }
    applyMaterialPreset(configs[geometrySelector.value] ?? config);
    update(Number(exact.value));
  });
  for (const id of Object.keys(materialFields)) {
    document.getElementById(id).addEventListener('input', () => {
      presetSelector.value = 'custom';
      // Edited coefficients retain the chosen membrane law but no longer come from a thickness preset.
      materialPreset = { membrane_model: materialPreset.membrane_model, poisson_ratio: materialPreset.poisson_ratio ?? defaultMaterial.poisson_ratio };
    });
  }
  // The bird's strip has free motions that only crease stiffness and page
  // contact hold, which the solver lacks, so it offers the rigid model only.
  function syncModelMode() {
    const bird=geometrySelector.value==='bird',option=modelMode.querySelector('option[value="flexible"]');
    option.disabled=bird;
    if(bird)modelMode.value='rigid';
  }
  syncModelMode();
  for(const id of ['model-mode','mass','bending','stretching','resolution','gravity']) document.querySelector('#'+id).addEventListener('change',()=>update(Number(exact.value)));
  let previousGeometry=geometrySelector.value;
  document.querySelector('#geometry-type').addEventListener('change',()=>{
    const selected=configs[geometrySelector.value];
    syncModelMode();
    // The pyramid and tower open at 180°, their designed shape, and the bird at
    // 150°; leaving them returns to 90°. The kite has no config of its own.
    const opening=selected?.default_opening_deg??(configs[previousGeometry]?.default_opening_deg!==undefined?90:Number(exact.value));
    previousGeometry=geometrySelector.value;
    if(selected) {
      resolutionSelector.value=selected.mesh_resolution??4;
      if(presetSelector.value==='custom') presetSelector.value='geometry';
      applyMaterialPreset(selected);
    }
    update(opening);resetCamera();
  });
  document.querySelector('#reference-overlay').addEventListener('change',()=>applyVisibility());
  attachmentAngle.addEventListener('change', () => update(Number(slider.value)));
  function download(format) {
    if(!currentReport)return;
    const linked = currentReport.geometry_type === 'linkage';
    const data = format === 'json' ? JSON.stringify(currentReport, null, 2)
      : linked ? linkageCSV(currentReport) : reportCSV([currentReport]);
    const mode = linked
      ? [currentReport.drive, currentReport.paper_strip?.preset ?? 'rigid'].join('-')
      : modelMode.value;
    const blob = new Blob([data], { type: format === 'json' ? 'application/json' : 'text/csv' });
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`vfold-${currentReport.geometry_type}-${mode}-${exact.value}.${format}`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  exports[0].addEventListener('click',()=>download('json'));exports[1].addEventListener('click',()=>download('csv'));
  slider.addEventListener('input', () => update(Number(slider.value)));
  exact.addEventListener('input', () => {
    if (exact.value !== '' && exact.validity.valid) update(Number(exact.value));
  });
  window.addEventListener('keydown',event=>{
    if(event.defaultPrevented||event.isComposing||event.altKey||event.ctrlKey||event.metaKey) return;
    if(event.composedPath().some(node=>node.isContentEditable||node.matches?.('input, textarea, select, button, a, summary'))) return;
    if(geometrySelector.value==='house'&&(event.key==='ArrowUp'||event.key==='ArrowDown')) {
      // Push or pull the smoke tab by a tenth of its travel (Shift: a fiftieth).
      event.preventDefault();
      const step=(event.shiftKey?0.02:0.1)*(event.key==='ArrowUp'?1:-1);
      tabSlider.value=Math.max(0,Math.min(1,Number(tabSlider.value)+step));
      showTab();update(Number(exact.value));
      return;
    }
    const angle=Number(slider.value);
    const folded=foldKeyAngle(angle,event.key,event.shiftKey);
    if(folded!==null && !slider.disabled) {
      event.preventDefault();
      if(folded===angle)return;
      ++generation;
      currentReport=null;exports.forEach(button=>button.disabled=true);
      setBookAngle(folded);
      solverStatus.classList.remove('solving');
      comparisonStatus.classList.remove('solving');
      solverStatus.textContent='Updating opening angle…';
      if(creaseActive())showComparison('Comparison pending…');
      clearTimeout(foldTimer);
      foldTimer=setTimeout(()=>update(folded),70);
      return;
    }
    if(!creaseActive()||event.repeat||event.shiftKey) return;
    const {key}=event;
    if(key!=='['&&key!==']'&&key!=='0') return;
    const geometry=geometrySelector.value;
    const previous=creasePreset[geometry]??0;
    const next=key==='0'?0:Math.max(0,Math.min(creasePresets.length-1,previous+(key===']'?1:-1)));
    if(next===previous) return;
    event.preventDefault();
    creasePreset[geometry]=next;
    update(Number(slider.value));
  });
  applyMaterialPreset(configs[geometrySelector.value] ?? config);
  update(90);
  function resize() {
    const { width, height } = viewport.getBoundingClientRect();
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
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
    scene.updateMatrixWorld();
    applyVisibility();
    renderer.render(scene, camera);
    labels.render(scene, camera);
  });
  status.textContent = '';
}

start().catch(error => {
  console.error(error);
  status.textContent = `Viewer could not start: ${error.message}. Run npm install, serve with npm start, and use a WebGL-enabled browser.`;
});
