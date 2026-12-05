import assert from 'node:assert/strict';
import { test } from 'node:test';
import { linkageCSV, linkageTravelM, solveLinkage } from '../viewer/linkage.js';

const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${a} differs from ${b}`);

function checkPose(pose) {
  const { page_anchor: anchor, slider_pin: slider, crank_pin: crank, rocker_pivot: pivot,
    kite_center: kite, flyer_hinge: flyer, flyer_brace_tip: brace } = pose.landmarks_m;
  const { crank_radius_m, pushrod_length_m, output_radius_m, drive_strip_length_m,
    flyer_brace_length_m, flyer_spine_coordinate_m } = pose.dimensions;
  const half = pose.book_angle_deg * Math.PI / 360;
  const gap = ([x, , z]) => Math.sin(half) * z - Math.cos(half) * Math.abs(x);
  const rightGap = ([x, , z]) => Math.sin(half) * z - Math.cos(half) * x;
  near(rightGap(slider), 0);
  near(rightGap(pivot), 0);
  if (anchor) {
    near(gap(anchor), 0);
    near(distance(anchor, slider), drive_strip_length_m);
  }
  if (pose.paper_strip) {
    const { bow_m, chord_m, axial_strain } = pose.paper_strip;
    const midpoint = pose.landmarks_m.strip_midpoint;
    near(distance(slider, crank), chord_m);
    near(distance(slider, midpoint), distance(midpoint, crank));
    near(2 * distance(slider, midpoint), pushrod_length_m * (1 + axial_strain));
    near(distance(midpoint, slider.map((value, axis) => (value + crank[axis]) / 2)), bow_m);
  } else {
    near(distance(slider, crank), pushrod_length_m);
  }
  near(distance(pivot, crank), crank_radius_m);
  near(distance(pivot, kite), output_radius_m);
  // The boy's brace and the kite share a spine-parallel hinge axis.
  near(flyer[1], flyer_spine_coordinate_m);
  near(flyer[0], pivot[0]);
  near(flyer[2], pivot[2]);
  for (const axis of [0, 1, 2]) {
    near((brace[axis] - flyer[axis]) / flyer_brace_length_m, (kite[axis] - pivot[axis]) / output_radius_m);
  }
  assert.ok(Object.values(pose.landmarks_m).every(point => point.every(Number.isFinite) && gap(point) >= -1e-12));
}

test('book opening moves the slider in one direction and closes the linkage over the full sweep', () => {
  let previous = -1;
  for (let step = 0; step <= 720; step++) {
    const pose = solveLinkage(step / 4);
    checkPose(pose);
    assert.ok(pose.slider_travel_m > previous);
    previous = pose.slider_travel_m;
  }
  const closed = solveLinkage(0);
  const open = solveLinkage(180);
  near(closed.rocker_angle_deg, 0);
  near(closed.slider_travel_m, 0);
  near(open.slider_travel_m, linkageTravelM);
  assert.ok(open.landmarks_m.kite_center[2] > 0.04);
});

test('manual pull reproduces the lever motion of the matching book-driven slider travel', () => {
  for (const angle of [0, 30, 60, 90, 120, 150, 180]) {
    const auto = solveLinkage(angle);
    const manual = solveLinkage(180, auto.slider_travel_m);
    checkPose(manual);
    near(manual.rocker_angle_deg, auto.rocker_angle_deg);
    assert.equal(manual.landmarks_m.page_anchor, undefined);
  }
  assert.deepEqual(solveLinkage(180, linkageTravelM).landmarks_m.kite_center,
    solveLinkage(180).landmarks_m.kite_center);
  assert.throws(() => solveLinkage(90, 0), RangeError);
  assert.throws(() => solveLinkage(180, -0.001), RangeError);
  assert.throws(() => solveLinkage(181), RangeError);
});

test('linkage CSV records the drive, geometry and all active landmarks', () => {
  for (const pose of [solveLinkage(90), solveLinkage(180, 0.02)]) {
    const [header, ...rows] = linkageCSV(pose).trimEnd().split('\n').map(row => row.split(','));
    assert.equal(rows.length, Object.keys(pose.landmarks_m).length);
    const index = header.indexOf('landmark');
    rows.forEach(row => {
      assert.equal(row.length, header.length);
      assert.equal(row[header.indexOf('drive')], pose.drive);
      assert.deepEqual(row.slice(index + 1).map(Number), pose.landmarks_m[row[index]]);
    });
  }
});

test('paper presets keep identical actuation and predict distinct lift at 90 degrees', () => {
  const rigid = solveLinkage(90);
  const variants = ['tissue', 'printer', 'cardstock'].map(preset => solveLinkage(90, null, preset));
  for (const pose of variants) {
    checkPose(pose);
    assert.equal(pose.slider_travel_m, rigid.slider_travel_m);
    assert.deepEqual(pose.landmarks_m.slider_pin, rigid.landmarks_m.slider_pin);
    assert.equal(pose.paper_strip.rigid_reference_height_m, rigid.kite_height_above_page_m);
  }
  const [tissue, printer, cardstock] = variants;
  assert.ok(tissue.kite_height_above_page_m < 0.001);
  assert.ok(printer.kite_height_above_page_m > 0.025);
  assert.ok(cardstock.kite_height_above_page_m - printer.kite_height_above_page_m > 0.005);
  assert.ok(tissue.paper_strip.bow_m > printer.paper_strip.bow_m);
  assert.ok(printer.paper_strip.bow_m > cardstock.paper_strip.bow_m);
  const [header] = linkageCSV(printer).split('\n');
  assert.ok(header.includes('strip_euler_load_N'));
  assert.throws(() => solveLinkage(90, null, 'unknown'), RangeError);
});

test('paper strip and joints stay within the page wedge in both actuation modes', () => {
  for (const material of ['tissue', 'printer', 'cardstock', 'latex-medium']) {
    for (let step = 0; step <= 180; step++) {
      const auto = solveLinkage(step, null, material);
      const manual = solveLinkage(180, auto.slider_travel_m, material);
      checkPose(auto);
      checkPose(manual);
      near(auto.rocker_angle_deg, manual.rocker_angle_deg);
    }
  }
});

test('0.30 mm latex bows with small axial strain under the same fixture as tissue', () => {
  const latex = solveLinkage(90, null, 'latex-medium');
  const tissue = solveLinkage(90, null, 'tissue');
  assert.deepEqual(latex.landmarks_m.slider_pin, tissue.landmarks_m.slider_pin);
  assert.equal(latex.paper_strip.thickness_m, 0.0003);
  assert.ok(latex.paper_strip.euler_load_N < tissue.paper_strip.euler_load_N);
  assert.ok(latex.paper_strip.bow_m > 0.015);
  assert.ok(Math.abs(latex.paper_strip.axial_strain) < 0.001);
  assert.ok(latex.kite_height_above_page_m < 0.001);
});
