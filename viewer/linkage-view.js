import * as THREE from 'three';
import { solveLinkage } from './linkage.js';
import { createKiteFlyer } from './kite-flyer.js';

export function createLinkageView(scene, surface, setSurface) {
  const group = new THREE.Group();
  scene.add(group);
  group.visible = false;
  const addPanel = color => {
    const mesh = surface(color, true);
    group.add(mesh);
    return mesh;
  };
  const track = addPanel('#c5ced0');
  const driveStrip = addPanel('#5a8791');
  const pushrod = addPanel('#b88762');
  const pushrodEnd = addPanel('#b88762');
  const rocker = addPanel('#566673');
  const flyerAxle = addPanel('#74828b');
  const flyerFoot = addPanel('#a4adb3');
  const flyerBrace = addPanel('#8d9ba3');
  const slider = addPanel('#395b66');
  const kiteColors = ['#b9513b', '#e2a755', '#c97452', '#e8bf77'];
  const kite = kiteColors.map(addPanel);
  const tail = addPanel('#b9513b');
  const renderFlyer = createKiteFlyer(group);
  const trace = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({
    color: '#718690', dashSize: 0.002, gapSize: 0.0016,
  }));
  let tracedPreset;
  group.add(trace);

  // Links share a centerline in the model. Draw them in adjacent layers so both
  // links connected to the slider pin remain visible from the front.
  const strip = (mesh, a, b, width, layer = 0) => {
    const side = p => [p[0], p[1] + layer - width / 2, p[2] + 0.0002];
    const other = p => [p[0], p[1] + layer + width / 2, p[2] + 0.0002];
    setSurface(mesh, [side(a), side(b), other(b), other(a)], [0, 1, 2, 0, 2, 3]);
  };

  function render(pose, { showLinks, showPath }) {
    const { page_anchor: anchor, slider_pin: carriage, rocker_pivot: pivot, crank_pin: crank,
      kite_center: center, strip_midpoint: midpoint, flyer_hinge: flyerHinge,
      flyer_brace_tip: braceTip } = pose.landmarks_m;
    const direction = pose.lever_direction;
    const halfAngle = pose.book_angle_deg * Math.PI / 360;
    const fromKite = (height, across) => [
      center[0] + height * direction[0], center[1] + across, center[2] + height * direction[2],
    ];
    const radial = [Math.sin(halfAngle), 0, pose.book_angle_deg === 180 ? 0 : Math.cos(halfAngle)];
    const sliderEnd = sign => carriage.map((value, axis) => value + sign * 0.004 * radial[axis]);
    strip(track, ...pose.track_endpoints_m, 0.015);
    if (anchor) strip(driveStrip, anchor, carriage, 0.006, -0.004);
    const pushWidth = pose.paper_strip?.width_m ?? 0.006;
    strip(pushrod, carriage, midpoint ?? crank, pushWidth, 0.004);
    if (midpoint) strip(pushrodEnd, midpoint, crank, pushWidth, 0.004);
    strip(rocker, pivot, center, 0.006);
    const face = [direction[2], 0, -direction[0]];
    const supportPoint = (base, along, depth, across = 0) => base.map((value, i) =>
      value + along * direction[i] + depth * face[i] + (i === 1 ? across : 0) + (i === 2 ? 0.0002 : 0));
    const axleProfile = base => [
      supportPoint(base, 0, 0),
      supportPoint(base, 0.004, 0),
      supportPoint(base, 0.002, -0.002),
    ];
    setSurface(flyerAxle, [...axleProfile(pivot), ...axleProfile(flyerHinge)],
      [0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4, 2, 0, 3, 2, 3, 5]);
    const footEnd = sign => flyerHinge.map((value, i) => value + sign * 0.004 * radial[i]);
    strip(flyerFoot, footEnd(-1), footEnd(1), 0.021);
    setSurface(flyerBrace, [
      supportPoint(flyerHinge, 0, -0.001, -0.006),
      supportPoint(flyerHinge, 0, -0.001, 0.006),
      supportPoint(braceTip, 0, -0.001),
      supportPoint(flyerHinge, 0, -0.005),
    ], [0, 1, 2, 0, 2, 3, 1, 3, 2]);
    strip(slider, sliderEnd(-1), sliderEnd(1), 0.016);
    const corners = [fromKite(0.018, 0), fromKite(0, 0.015), fromKite(-0.013, 0), fromKite(0, -0.015)];
    kite.forEach((panel, i) => setSurface(panel, [center, corners[i], corners[(i + 1) % 4]], [0, 1, 2]));
    setSurface(tail, [fromKite(-0.013, -0.002), fromKite(-0.021, 0.005),
      fromKite(-0.028, -0.003), fromKite(-0.021, 0.002), fromKite(-0.013, 0.001)], [0, 1, 3, 0, 3, 4, 1, 2, 3]);

    renderFlyer(pose, fromKite(-0.004, -0.002));

    for (const mesh of [track, pushrod, rocker, slider, flyerAxle, flyerFoot, flyerBrace]) mesh.visible = showLinks;
    driveStrip.visible = showLinks && Boolean(anchor);
    pushrodEnd.visible = showLinks && Boolean(midpoint);
    trace.visible = showPath && pose.drive === 'book_opening';
    const preset = pose.paper_strip?.preset ?? null;
    if (trace.visible && tracedPreset !== preset) {
      const tracePoints = Array.from({ length: 73 }, (_, i) =>
        new THREE.Vector3(...solveLinkage(i * 2.5, null, preset).landmarks_m.kite_center));
      trace.geometry.setFromPoints(tracePoints);
      trace.geometry.computeBoundingSphere();
      trace.computeLineDistances();
      tracedPreset = preset;
    }
    group.visible = pose.book_angle_deg > 0.001;
  }

  return { group, render };
}
