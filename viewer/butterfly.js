// Integer material coordinates in the basis x = (1-u-v)O + uL/R + vC.
// From the tail along the lower lobe, through the notch and around the
// forewing to the head. The final edge closes along the body crease.
export const butterflyOutline = [
  [0, 0], [14, -37], [30, -83], [52, -118],
  [74, -134], [93, -137], [104, -127], [112, -104],
  [115, -76], [111, -50], [92, -15], [59, 29],
  [99, -2], [114, -8], [121, 6], [120, 26],
  [125, 37], [128, 59], [129, 75], [141, 93],
  [134, 113], [119, 130], [94, 146], [66, 152],
  [43, 145], [23, 126], [8, 108], [0, 100],
];
export const butterflyLowerTip = butterflyOutline[4].map(value=>value/100);
export const butterflyUpperTip = butterflyOutline[21].map(value=>value/100);
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);

// Ear clipping for this small, fixed, simple counterclockwise polygon.
export function triangulateOutline(outline=butterflyOutline) {
  const ring=outline.map((_,i)=>i),faces=[];
  while(ring.length>3) {
    let found=false;
    for(let t=0;t<ring.length;t++) {
      const a=ring[(t+ring.length-1)%ring.length],b=ring[t],c=ring[(t+1)%ring.length];
      if(cross(outline[a],outline[b],outline[c])<=0)continue;
      const inside=ring.some(i=>i!==a&&i!==b&&i!==c&&cross(outline[a],outline[b],outline[i])>=0&&cross(outline[b],outline[c],outline[i])>=0&&cross(outline[c],outline[a],outline[i])>=0);
      if(inside)continue;
      faces.push([a,b,c]);ring.splice(t,1);found=true;break;
    }
    if(!found)throw Error('Butterfly outline could not be triangulated');
  }
  faces.push([...ring]);
  // Flip unconstrained interior diagonals to avoid thin fan triangles.
  // Boundary segments (including attachment and crease) are never flipped.
  for(let pass=0;pass<500;pass++) {
    const edges=new Map();
    faces.forEach((face,t)=>face.forEach((a,k)=>{
      const b=face[(k+1)%3],c=face[(k+2)%3],key=[Math.min(a,b),Math.max(a,b)].join(',');
      if(!edges.has(key))edges.set(key,[]);edges.get(key).push({a,b,c,t});
    }));
    let changed=false;
    for(const pair of edges.values()) {
      if(pair.length!==2)continue;
      const {a,b,c,t}=pair[0],{c:d,t:s}=pair[1];
      if(cross(outline[c],outline[d],outline[a])*cross(outline[c],outline[d],outline[b])>=0)continue;
      const cotAt=(i,j,k)=>{
        const u=outline[i].map((v,l)=>v-outline[k][l]),v=outline[j].map((v,l)=>v-outline[k][l]);
        return (u[0]*v[0]+u[1]*v[1])/Math.abs(u[0]*v[1]-u[1]*v[0]);
      };
      if(cotAt(a,b,c)+cotAt(a,b,d)>=-1e-10)continue;
      const oriented=ids=>cross(...ids.map(i=>outline[i]))>0?ids:[ids[0],ids[2],ids[1]];
      faces[t]=oriented([c,d,a]);faces[s]=oriented([d,c,b]);changed=true;break;
    }
    if(!changed)break;
  }
  return faces;
}

export function butterflyTopology(n) {
  const vertices=[],triangles=[],lookup=new Map(),maps=[new Map(),new Map()];
  const get=(side,U,V)=>{
    const key=`${U===0?'ridge':side}:${U},${V}`;
    if(!lookup.has(key)){lookup.set(key,vertices.length);vertices.push({u:U/(100*n),v:V/(100*n),side});}
    const id=lookup.get(key);maps[side].set(`${U},${V}`,id);return id;
  };
  const base=triangulateOutline();
  for(let side=0;side<2;side++)for(const face of base) {
    const [a,b,c]=face.map(i=>butterflyOutline[i]),local=new Map();
    for(let j=0;j<=n;j++)for(let i=0;i<=n-j;i++) {
      const U=a[0]*(n-i-j)+b[0]*i+c[0]*j,V=a[1]*(n-i-j)+b[1]*i+c[1]*j;
      local.set(`${i},${j}`,get(side,U,V));
    }
    const add=ids=>triangles.push({ids:side===0?ids:[...ids].reverse(),panel:side});
    for(let j=0;j<n;j++)for(let i=0;i<n-j;i++) {
      add([local.get(`${i},${j}`),local.get(`${i+1},${j}`),local.get(`${i},${j+1}`)]);
      if(i+j<n-1)add([local.get(`${i+1},${j}`),local.get(`${i+1},${j+1}`),local.get(`${i},${j+1}`)]);
    }
  }
  const path=(side,a,b)=>Array.from({length:n+1},(_,i)=>get(side,a[0]*(n-i)+b[0]*i,a[1]*(n-i)+b[1]*i));
  const attachment_edges=[];
  const ridge=path(0,butterflyOutline[0],butterflyOutline.at(-1));
  const free_boundaries=[0,1].map(side=>butterflyOutline.slice(0,-1).flatMap((a,k)=>path(side,a,butterflyOutline[k+1]).slice(k===0?0:1)));
  return {vertices,triangles,maps,ridge,attachment_edges,free_boundaries,pins:[...new Set(attachment_edges.flat())]};
}

export function locateMarker(marker,uv,triangles) {
  const {u,v,panel}=marker;
  for(const {ids,panel:side} of triangles) {
    if(side!==panel)continue;
    const [a,b,c]=ids.map(id=>uv[id]),den=cross(a,b,c);
    const weights=[cross([u,v],b,c)/den,cross(a,[u,v],c)/den,cross(a,b,[u,v])/den];
    if(weights.every(w=>w>=-1e-10))return {...marker,ids,weights};
  }
  throw Error(`Marker ${marker.name} is outside its wing`);
}
