export function foldKeyAngle(angle, key, fine) {
  if(key!=='ArrowLeft'&&key!=='ArrowRight')return null;
  return Math.max(0,Math.min(180,angle+(key==='ArrowLeft'?-1:1)*(fine?1:5)));
}

export function signedAngleDifference(on, off) {
  const difference=on-off;
  return Math.atan2(Math.sin(difference),Math.cos(difference));
}

// View along O→C. Positive right-hand rotation appears clockwise in this view.
export function dihedralArc(angle, center) {
  if(angle===null)return '';
  const rayX=center+24*Math.cos(angle), rayY=32+24*Math.sin(angle);
  const arcX=center+16*Math.cos(angle), arcY=32+16*Math.sin(angle);
  return `M${center+24} 32 H${center} L${rayX} ${rayY} M${center+16} 32 A16 16 0 0 ${angle<0?0:1} ${arcX} ${arcY}`;
}
