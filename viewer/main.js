import { materialPresets } from './materials.js';
import { linkageCSV, linkageTravelM, solveLinkage } from './linkage.js';
import { createLinkageView } from './linkage-view.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { solve, validate } from './model.js';
import { buildMesh, relax, sampleMarkers, defaultMaterial, defaultSolver, makeReport, reportCSV, measureTipDihedral, supportsButterflyCrease } from './flexible.js';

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
    const geometry = document.querySelector('#geometry-type').value;
    if (geometry === 'linkage') {
      camera.position.set(size * 2.6, -size * 1.3, size * 2.5);
      controls.target.set(0, size * 0.55, size * 0.25);
    } else if(geometry==='butterfly') {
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
  const exact = document.querySelector('#exact-angle');
  let generation=0, currentReport=null, butterflyClosed=false;
  const pageRay=new THREE.Raycaster();
  function applyVisibility() {
    const showPanels = geometrySelector.value !== 'linkage' && !butterflyClosed;
    panels.forEach(mesh=>mesh.visible=showPanels);
    curves.forEach(mesh=>mesh.visible=showPanels);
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
  const attachmentControls = document.querySelector('#triangle-attachment-controls');
  const attachmentAngle = document.querySelector('#attachment-angle');
  attachmentAngle.value = String(config.geometry.crease_angle_deg);
  const creaseControls=document.querySelector('#crease-controls');
  const creaseReadout=document.querySelector('#crease-stiffness');
  const creasePresets=[0,0.00003,0.0001,0.0003,0.001];
  const creasePreset={triangle:0,butterfly:0};
  const resolutionSelector=document.querySelector('#resolution');
  const butterflyFlexible=()=>geometrySelector.value==='butterfly'&&modelMode.value==='flexible';
  const butterflySupported=()=>supportsButterflyCrease(Number(resolutionSelector.value),butterflyConfig.mounting);
  const creaseActive=()=>modelMode.value==='flexible'&&(geometrySelector.value==='triangle'||(butterflyFlexible()&&butterflySupported()));
  const butterflyCreaseNote=document.querySelector('#butterfly-crease-note');
  const comparison=document.querySelector('#crease-comparison');
  const comparisonStatus=document.querySelector('#crease-comparison-status');
  const comparisonValues=['off','on','difference'].map(name=>document.querySelector('#crease-'+name));
  const comparisonArcs=['off','on'].map(name=>document.querySelector('#crease-'+name+'-arc'));
  let baseline, foldTimer;
  function showComparison(message, off=null, on=null, disabled=false) {
    const degrees=rad=>rad*180/Math.PI;
    const format=rad=>rad===null?'—':degrees(rad).toFixed(2)+'°';
    const delta=off===null||on===null?null:signedAngleDifference(on,off);
    comparisonValues[0].textContent=format(off);
    comparisonValues[1].textContent=disabled?'Disabled':format(on);
    comparisonValues[2].textContent=delta===null?'—':(degrees(delta)>=0?'+':'')+format(delta);
    comparisonArcs.forEach((arc,i)=>arc.setAttribute('d',dihedralArc(i===0?off:disabled?null:on,45+90*i)));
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
    const colors = mesh.geometry_type === 'butterfly' ? butterflyColors : triangleColors;
    panels.forEach((panel, i) => {
      panel.material.color.set(colors[i]);
      wingSwatches[i].style.backgroundColor = colors[i];
      setSurface(panel, points, mesh.triangles.filter(t=>t.panel===i).flatMap(t=>t.ids));
    });
    const p=sampleMarkers(mesh,positions);
    [p.left_wing_tip,p.right_wing_tip].forEach((tip,i)=>{hinges[i].visible=mesh.geometry_type==='triangle';if(hinges[i].visible)setLine(hinges[i],p.spine_origin,tip);});
    hinges[2].visible=false;freeEdges.forEach(edge=>edge.visible=false);
    setCurve(curves[0],mesh.ridge,displayPositions);
    mesh.free_boundaries.forEach((ids,side)=>setCurve(curves[side+1],ids,displayPositions));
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
    const compare=creaseActive();
    comparison.hidden=creaseControls.hidden=!compare;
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
    attachmentControls.hidden = geometryType !== 'triangle';
    const stiffness=compare?creasePresets[creasePreset[geometryType]]:0;
    creaseReadout.value=`${stiffness} N/rad²`;
    butterflyCreaseNote.hidden=!butterflyFlexible();
    if(butterflyFlexible()) {
      butterflyCreaseNote.textContent=compare
        ?'Experimental Butterfly crease response · Fixed resolution n=2 · Uncalibrated numerical model'
        :'Experimental Butterfly crease comparison unavailable at this resolution. Select n=2 to enable it.';
    }
    const creaseOn=stiffness>0;
    const activeCrease=creaseOn?'Crease ON':'Crease OFF';
    let convergedOn=null, cachedOffAngle=null;
    if(compare)showComparison('Comparison pending…');
    try {
      renderPages(angle);
      setBookAngle(angle);
      if (linked) {
        currentReport = renderLinkage(angle, manual);
        exports.forEach(button => button.disabled = false);
        return;
      }
      const resolution=Number(resolutionSelector.value);
      const activeConfig = geometryType === 'butterfly' ? butterflyConfig : {
        ...config,
        geometry: { ...config.geometry, crease_angle_deg: Number(attachmentAngle.value) },
      };
      const activeGeometry=activeConfig.geometry;
      document.querySelector('#fold-description').textContent=geometryType==='butterfly'?'Body crease O–C · narrow root support':'Hinges O–L, O–R, O–C';
      const solverSettings={...defaultSolver,...activeConfig.solver_settings};
      document.querySelector('#solver-notes').textContent=`${materialPreset.poisson_ratio ?? defaultMaterial.poisson_ratio} Poisson ratio · force residual ≤ ${solverSettings.residual_tolerance_N_m2} N/m² · limit ${solverSettings.max_iterations} iterations. Page contact enabled. Self-intersection is unchecked.`;
      document.querySelector('#geometry').textContent=`a = ${activeGeometry.attachment_length_m} m · h = ${activeGeometry.ridge_length_m} m · β = ${activeGeometry.crease_angle_deg}°`;
      const mesh=buildMesh(activeConfig,angle,resolution,geometryType);
      const material={...defaultMaterial,...materialPreset,mass_per_area_kg_m2:Number(document.querySelector('#mass').value),
        bending_stiffness_N_m:Number(document.querySelector('#bending').value),stretching_modulus_N_m:Number(document.querySelector('#stretching').value)};
      const activeMaterial=stiffness?{...material,crease_stiffness_N_rad2:stiffness}:material;
      const gravity=document.querySelector('#gravity').checked?[0,0,-9.81]:[0,0,0];
      for(const id of ['mass','bending','stretching']) {
        const input=document.querySelector('#'+id);
        if(input.value===''||!input.validity.valid) throw Error('Enter valid material settings.');
      }
      for(let i=0;i<overlay.length;i++) {
        setSurface(overlay[i],Array.from({length:mesh.reference.length/3},(_,j)=>mesh.reference.slice(j*3,j*3+3)),mesh.triangles.filter(t=>t.panel===i).flatMap(t=>t.ids));
        overlay[i].visible=document.querySelector('#reference-overlay').checked;
      }
      renderMesh(mesh,mesh.reference);
      let result={positions:mesh.reference,iterations:0,residual_N_m2:0,converged:true,reason:'prescribed_geometry'};
      const flexible=modelMode.value==='flexible';let computationMs=0;
      // Config and resolution determine the reference mesh and its pins.
      const baselineKey=compare?JSON.stringify([activeConfig,angle,resolution,material,solverSettings,gravity]):null;
      if(creaseOn&&baseline?.key===baselineKey&&baseline.result.converged) {
        cachedOffAngle=measureTipDihedral(mesh,baseline.result.positions);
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
        currentReport.model=mesh.mounting!=='raised_vfold'?'rigid_body_supported_wings':'rigid_ideal_hinges';currentReport.material={};currentReport.solver_settings=null;
        currentReport.convergence={converged:null,reason:'not_applicable_prescribed_geometry',iterations:0,residual_N_m2:null};
        solverStatus.textContent=butterflyClosed?'Closed book · butterfly concealed (display only)':mesh.mounting==='spine_root_support'?'Body-supported butterfly · wings raised above pages (prescribed support angle)':mesh.mounting==='spine'?'Spine-mounted butterfly · rigid wings follow the pages':'Rigid geometric baseline · no material simulation';
      } else {
        solverStatus.textContent=`${result.converged?'Converged numerical equilibrium':'UNCONVERGED — '+result.reason} · ${result.iterations} iterations · residual ${result.residual_N_m2.toExponential(2)} N/m² · ${computationMs.toFixed(0)} ms. Max displacement ${(currentReport.diagnostics.max_displacement_m*1000).toFixed(2)} mm; max edge strain ${(currentReport.diagnostics.max_abs_edge_strain*100).toFixed(2)}%. Uncalibrated · page contact enabled.`;
      }
      if(creaseOn)solverStatus.textContent='Crease ON: '+solverStatus.textContent;
      if(butterflyClosed&&flexible)solverStatus.textContent='Closed-book display · butterfly concealed. '+solverStatus.textContent;
      solverStatus.classList.toggle('unconverged',flexible&&!result.converged);
      exports.forEach(button=>button.disabled=false);
      if(compare) {
        const on=result.converged?measureTipDihedral(mesh,result.positions):null;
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
          const off=offSolve.result.converged?measureTipDihedral(mesh,offSolve.result.positions):null;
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
  function applyMaterialPreset(config) {
    materialPreset = materialPresets[presetSelector.value] ??
      (config === butterflyConfig
        ? { ...defaultMaterial, ...config.material_defaults }
        : materialPresets.printer);
    const material = materialPreset;
    for (const [id, property] of Object.entries(materialFields)) {
      document.getElementById(id).value = material[property];
    }
  }
  presetSelector.addEventListener('change', () => {
    if (materialPresets[presetSelector.value]?.membrane_model === 'neo_hookean') {
      creasePreset[geometrySelector.value] = 0;
    }
    applyMaterialPreset(geometrySelector.value === 'butterfly' ? butterflyConfig : config);
    update(Number(exact.value));
  });
  for (const id of Object.keys(materialFields)) {
    document.getElementById(id).addEventListener('input', () => {
      presetSelector.value = 'custom';
      // Edited coefficients retain the chosen membrane law but no longer come from a thickness preset.
      materialPreset = { membrane_model: materialPreset.membrane_model, poisson_ratio: materialPreset.poisson_ratio ?? defaultMaterial.poisson_ratio };
    });
  }
  for(const id of ['model-mode','mass','bending','stretching','resolution','gravity']) document.querySelector('#'+id).addEventListener('change',()=>update(Number(exact.value)));
  document.querySelector('#geometry-type').addEventListener('change',()=>{
    if (geometrySelector.value !== 'linkage') {
      const selected = geometrySelector.value === 'butterfly' ? butterflyConfig : config;
      resolutionSelector.value = selected.mesh_resolution ?? 4;
      if (presetSelector.value === 'custom') presetSelector.value = 'geometry';
      applyMaterialPreset(selected);
    }
    update(Number(exact.value));resetCamera();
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
    const previous=creasePreset[geometry];
    const next=key==='0'?0:Math.max(0,Math.min(creasePresets.length-1,previous+(key===']'?1:-1)));
    if(next===previous) return;
    event.preventDefault();
    creasePreset[geometry]=next;
    update(Number(slider.value));
  });
  applyMaterialPreset(geometrySelector.value === 'butterfly' ? butterflyConfig : config);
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
