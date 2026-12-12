/* Scene construction is DOM-free so every pose can also be checked in Node. */
import * as T from "../../vendor/three/three.module.min.js";

export const colors = Object.freeze({
  blue: "#60a5ff", mint: "#40e4ca", amber: "#ffb658", white: "#e3efff",
  slate: "#54749a", dark: "#223a56", pink: "#fb85a8"
});

function radialTexture() {
  const d = 64, data = new Uint8Array(d*d*4);
  for (let i=0; i<d*d; i++) {
    const u=(i%d+.5)/d*2-1, v=(Math.floor(i/d)+.5)/d*2-1;
    data.set([255,255,255,Math.round(255*Math.max(0,1-u*u-v*v)**2)],i*4);
  }
  const map = new T.DataTexture(data,d,d);
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function makeKit(t) {
  const root=new T.Group(), labels=[];
  const up=new T.Vector3(0,1,0);
  const objects=new Map();
  const cached=(name,build)=>{
    if (!objects.has(name)) objects.set(name,build());
    return objects.get(name);
  };
  const add=(obj,xyz,parent=root)=>{
    obj.position.fromArray(xyz);
    parent.add(obj);
    return obj;
  };
  function mesh(geometry,xyz,color,parent) {
    return add(new T.Mesh(geometry,new T.MeshStandardMaterial({
      color, roughness:.47, metalness:.23,
      emissive: color, emissiveIntensity:.075
    })),xyz,parent);
  }
  function group(parent) { return add(new T.Group(),[0,0,0],parent); }
  function ball(radius,xyz,color,parent) {
    return mesh(cached("b"+radius,()=>new T.SphereGeometry(radius,24,16)),xyz,color,parent);
  }
  function box(size,xyz,color,parent) {
    return mesh(cached("x"+size,()=>new T.BoxGeometry(...size)),xyz,color,parent);
  }
  function rod(a,b,radius,color,parent) {
    const v = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a));
    const h=v.length();
    const bar=mesh(cached("c"+radius+","+h,()=>new T.CylinderGeometry(radius,radius,Math.max(h,1e-6),32)),
      a.map((n,i)=>(n+b[i])/2),color,parent);
    if(h) bar.quaternion.setFromUnitVectors(up,v.normalize());
    return bar;
  }
  function ring(radius,tube,xyz,color,parent) {
    return mesh(cached("r"+radius+","+tube,()=>new T.TorusGeometry(radius,tube,10,64)),xyz,color,parent);
  }
  function line(points,color,parent) {
    const g=new T.BufferGeometry().setFromPoints(points.map(a=>new T.Vector3(...a)));
    return add(new T.Line(g,new T.LineBasicMaterial({color})),[0,0,0],parent);
  }
  function label(text,xyz,color,parent) {
    const anchor=add(new T.Object3D(),xyz,parent);
    labels.push(Object.assign(anchor,{ text, color }));
    return anchor;
  }
  function shadow(xyz,w,d,parent) {
    const mat=new T.MeshBasicMaterial({ map:cached("shadow",radialTexture),color:0x010713,
      transparent:true,opacity:.74,depthWrite:false,side:T.DoubleSide });
    const plane=add(new T.Mesh(new T.PlaneGeometry(w,d),mat),xyz,parent);
    plane.rotation.x=-Math.PI/2;
    return plane;
  }
  return {T,root,box,rod,ball,ring,line,label,labels,shadow,group,colors,t};
}

export function disposeScene(scene) {
  const seen=new Set();
  const clear=x=>{ if(x && !seen.has(x)){ seen.add(x); x.dispose(); } };
  scene.traverse(o=>{
    clear(o.geometry);
    for(const m of [].concat(o.material||[])) {
      clear(m.map);
      clear(m);
    }
  });
}
