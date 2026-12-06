import { materialPresets } from './materials.js';
import { solvePaperStrip } from './paper-strip.js';

// A page-driven slider and rocker in an x–z cross section of the book.
export const linkageDimensions = Object.freeze({
  anchor_radius_m: 0.018,
  drive_strip_length_m: 0.075,
  pushrod_length_m: 0.042,
  crank_radius_m: 0.023,
  output_radius_m: 0.050,
  spine_coordinate_m: 0.060,
  flyer_spine_coordinate_m: 0.014,
  flyer_brace_length_m: 0.018,
});
export const linkageTravelM = 2 * linkageDimensions.anchor_radius_m;

export function solveLinkage(bookAngle, manualTravelM = null, stripPreset = null) {
  if (!Number.isFinite(bookAngle) || bookAngle < 0 || bookAngle > 180) {
    throw new RangeError('Book angle must be between 0° and 180°.');
  }
  const manual = manualTravelM !== null;
  if (manual && (bookAngle !== 180 || !Number.isFinite(manualTravelM) ||
      manualTravelM < 0 || manualTravelM > linkageTravelM)) {
    throw new RangeError('Manual travel must be within the track with the book flat.');
  }
  const {
    anchor_radius_m: anchor, drive_strip_length_m: strip, pushrod_length_m: rod,
    crank_radius_m: crank, output_radius_m: output, spine_coordinate_m: y,
    flyer_spine_coordinate_m: flyerY, flyer_brace_length_m: brace,
  } = linkageDimensions;
  const angle = bookAngle * Math.PI / 180;
  const half = angle / 2;
  const across = anchor * Math.sin(angle);
  const along = Math.sqrt(strip ** 2 - across ** 2);
  // Evaluate the difference from the closed position without subtracting nearly equal lengths.
  const travel = manualTravelM ?? (2 * anchor * Math.sin(half) ** 2 + across ** 2 / (strip + along));
  const slider = anchor + strip - travel;
  const pivot = anchor + strip - crank - rod;
  const span = crank + rod - travel;
  const rigidRocker = 2 * Math.asin(Math.sqrt(travel * (rod + span - crank) / (4 * span * crank)));
  if (stripPreset !== null && !['tissue', 'printer', 'cardstock', 'latex-medium'].includes(stripPreset)) {
    throw new RangeError('Unknown push strip material.');
  }
  const sheet = stripPreset === null ? null : materialPresets[stripPreset];
  const stripState = sheet ? solvePaperStrip(rigidRocker, span, crank, rod, sheet) : null;
  const rocker = stripState?.angle ?? rigidRocker;
  const pageX = Math.sin(half), pageZ = bookAngle === 180 ? 0 : Math.cos(half);
  const point = (radial, height = 0) => [
    radial * pageX - height * pageZ, y, radial * pageZ + height * pageX,
  ];
  const onLever = radius => point(pivot + radius * Math.cos(rocker), radius * Math.sin(rocker));
  const onFlyerBrace = radius => {
    const [x, , z] = onLever(radius);
    return [x, flyerY, z];
  };
  const hingeRadial = pivot + crank * Math.cos(rocker);
  const hingeHeight = crank * Math.sin(rocker);
  const kiteHeight = output * Math.sin(rocker);
  const stripMidpoint = stripState ? point(
    (slider + hingeRadial) / 2 + stripState.bow_m * hingeHeight / stripState.chord_m,
    hingeHeight / 2 + stripState.bow_m * (slider - hingeRadial) / stripState.chord_m,
  ) : null;
  return {
    geometry_type: 'linkage',
    model: sheet ? 'compliant_push_strip' : 'rigid_slider_rocker',
    units: 'SI',
    frame: 'spine_y_symmetric_pages_z_up',
    book_angle_deg: bookAngle,
    drive: manual ? 'manual_tab' : 'book_opening',
    dimensions: linkageDimensions,
    slider_travel_m: travel,
    rocker_angle_deg: rocker * 180 / Math.PI,
    kite_height_above_page_m: kiteHeight,
    ...(sheet && { paper_strip: {
      preset: stripPreset,
      bending_stiffness_N_m: sheet.bending_stiffness_N_m,
      stretching_modulus_N_m: sheet.stretching_modulus_N_m,
      rigid_reference_height_m: output * Math.sin(rigidRocker),
      ...(sheet.thickness_m && { thickness_m: sheet.thickness_m }),
      ...stripState,
    } }),
    lever_direction: [Math.sin(half - rocker), 0, Math.cos(half - rocker)],
    track_endpoints_m: [point(anchor + strip - linkageTravelM), point(anchor + strip)],
    landmarks_m: {
      ...(manual ? {} : { page_anchor: [-anchor * pageX, y, anchor * pageZ] }),
      slider_pin: point(slider),
      rocker_pivot: point(pivot),
      crank_pin: onLever(crank),
      kite_center: onLever(output),
      flyer_hinge: onFlyerBrace(0),
      flyer_brace_tip: onFlyerBrace(brace),
      ...(stripMidpoint && { strip_midpoint: stripMidpoint }),
    },
  };
}

export function linkageCSV(pose) {
  const dimensions = Object.keys(pose.dimensions);
  const stripFields = pose.paper_strip ? Object.keys(pose.paper_strip).filter(key => key !== 'angle') : [];
  const header = ['book_angle_deg', 'drive', 'slider_travel_m', 'rocker_angle_deg', ...dimensions,
    ...stripFields.map(key => 'strip_' + key),
    'landmark', 'x_m', 'y_m', 'z_m'];
  const shared = [pose.book_angle_deg, pose.drive, pose.slider_travel_m, pose.rocker_angle_deg,
    ...dimensions.map(key => pose.dimensions[key]), ...stripFields.map(key => pose.paper_strip[key])];
  const rows = Object.entries(pose.landmarks_m).map(([name, xyz]) => [...shared, name, ...xyz]);
  return [header, ...rows].map(row => row.join(',')).join('\n') + '\n';
}
