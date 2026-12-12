/* A teaching rig with explicit metric geometry. One world unit = 100 mm.
   The hidden surface is supplied by a known cube, never by the depth frame.
   Faces meet the pads exactly at closure. After that we assume no slip. */
const smooth=x=>{
  const u=Math.max(0,Math.min(1,x));
  return u*u*(3-2*u);
};
export function graspPose(p) {
  const extra=smooth((p-.1)/.46);
  const closed=smooth((p-1)/.50);
  const lift=.6*smooth((p-1.5)/.5);
  return {
    count:25+Math.round(73*extra),
    aperture:1.8-.8*closed,
    triangles:2*Math.floor(6*smooth((p-.56)/.40)),
    drop:.43*(1-smooth((p-.58)/.42)),lift,
    contact:p>=1.5
  };
}
export function grasp(id,kit) {
  if(id!=="scan-grasp") return null;
  const {T,group,colors:c,rod,box,ring,line,shadow,label,t}=kit;
  const alloy="#a8c4df",coal="#101e32",ice="#f2f8ff";
  const deck=-1.18,mid=deck+.5;
  const sample=group(),device=group();
  const darkPad="#274263";
  const layer=(y,w,d,h,color)=>box([w,h,d],[0,y,.5],color);
  layer(deck-.15,4.45,4.25,.21,coal);
  layer(deck-.055,4.54,4.33,.032,c.slate);
  layer(deck-.02,4.58,4.36,.04,darkPad);
  for(let j=-4;j<=4;j++){
    line([[.5*j,deck+.002,-1.5],[.5*j,deck+.002,2.5]],"#426281");
    line([[-2,deck+.002,.5*j+.5],[2,deck+.002,.5*j+.5]],"#426281");
  }
  for(const s of [-1,1]) {
    for(const z of [-1.45,2.45]){
      rod([2.08*s,deck,z],[2.08*s,deck+.009,z],.055,coal);
      rod([2.08*s,deck+.009,z],[2.08*s,deck+.014,z],.034,alloy);
    }
    for(let i=0;i<13;i++) box([.018,.01,i%4?.065:.12],[s*(.27+.13*i),deck+.006,2.53],alloy);
  }
  const cast=shadow([0,deck+.006,0],2.3,2.15);
  const footprint=ring(.84,.009,[0,deck+.009,0],c.mint);
  footprint.rotation.x=-Math.PI/2;

  // A fixed pinhole on +Z. All 25 observed samples lie on the near face.
  const sensorZ=2.05;
  box([.24,.41,.2],[0,deck+.21,sensorZ+.19],coal);
  box([.46,.055,.37],[0,deck+.028,sensorZ+.19],alloy);
  box([.79,.32,.31],[0,mid,sensorZ+.22],ice);
  box([.73,.27,.043],[0,mid,sensorZ+.06],coal);
  for(const x of [-.245,0,.245]){
    rod([x,mid,sensorZ],[x,mid,sensorZ+.051],x?.049:.104,c.slate);
    rod([x,mid,sensorZ-.007],[x,mid,sensorZ],x?.03:.077,x?c.mint:c.blue);
  }
  const rays=group();
  for (const x of [-.5,.5]) for (const y of [-.5,.5]) {
    const ray=line([[0,mid,sensorZ],[x,mid+y,.5]],c.blue,rays);
    ray.material.transparent=true;
    ray.material.opacity=.6;
  }
  const cameraLabel=label(t("深度相机","Depth camera"),[.15,mid+.34,sensorZ+.22],c.blue);
  const cloudLabel=label(t("近面采样","Near face"),[-1.58,mid,-.12],c.mint);
  const points=[];
  for(let z=2;z>=-2;z--) for(let y=-2;y<=2;y++) for(let x=-2;x<=2;x++) {
    if(Math.max(Math.abs(x),Math.abs(y),Math.abs(z))===2) points.push([x*.25,y*.25,z*.25]);
  }
  const lattice=new T.InstancedMesh(new T.SphereGeometry(.026,10,8),
    new T.MeshBasicMaterial({color:c.mint}),points.length);
  const matrix=new T.Matrix4();
  points.forEach((point,i)=>lattice.setMatrixAt(i,matrix.makeTranslation(...point)));
  sample.add(lattice);
  const vertices=[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1],[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1]]
    .map(a=>new T.Vector3(...a).multiplyScalar(.5));
  const faces=[[0,1,2,3],[1,5,6,2],[2,6,7,3],[3,7,4,0],[4,5,1,0],[5,4,7,6]];
  const geometry=new T.BufferGeometry().setFromPoints(vertices);
  geometry.setIndex(faces.flatMap(([a,b,d,e])=>[a,b,d,a,d,e]));
  geometry.computeVertexNormals();
  const cube=new T.Mesh(geometry,new T.MeshStandardMaterial({
    color:"#19c6ba",flatShading:true,roughness:.38,metalness:.13,side:T.DoubleSide
  }));
  sample.add(cube);
  const edges=faces.map(([a,b,d,e])=>line([a,b,d,e,a,d].map(i=>vertices[i].clone()
    .multiplyScalar(1.004).toArray()),"#9ffdf2",sample));
  const markers=vertices.map(a=>kit.ball(.038,a.toArray(),c.white,sample));

  // Parallel fingers ride on the crossbar. Their inside contact surfaces are
  // exactly at ±aperture/2. No simulated impulse or force is inferred.
  const vertical=(y,h,r,color)=>rod([0,y-h/2,0],[0,y+h/2,0],r,color,device);
  vertical(1.50,.27,.255,coal);
  vertical(1.56,.032,.266,c.mint);
  vertical(1.355,.094,.37,alloy);
  vertical(1.29,.06,.35,coal);
  box([2.46,.36,.68],[0,1.083,0],ice,device);
  box([2.34,.09,.60],[0,.865,0],coal,device);
  box([2.28,.115,.025],[0,1.073,.342],coal,device);
  for(let i=0;i<5;i++) box([.044,.056,.015],[-.122+i*.061,1.07,.362],i<3?c.mint:c.blue,device);
  const jaws=[];
  for(const s of [-1,1]){
    box([.13,.382,.7],[s*1.19,1.083,0],c.slate,device);
    for(const y of [1.01,1.155]) rod([s*1.195,y,.35],[s*1.195,y,.364],.027,coal,device);
    const jaw=group(device);
    box([.30,.15,.55],[s*.108,.77,0],alloy,jaw);
    box([.18,.92,.44],[s*.15,.315,0],ice,jaw);
    box([.068,.57,.36],[s*.272,.127,0],c.slate,jaw);
    box([.06,.47,.44],[s*.03,.01,0],coal,jaw);
    for(let k=0;k<4;k++) box([.128,.028,.013],[s*.14,.32+k*.079,.223],c.slate,jaw);
    for(const y of [-.064,.638]) rod([s*.15,y,.222],[s*.15,y,.239],.039,coal,jaw);
    const patch=box([.022,.358,.024],[s*.014,.018,.224],c.amber,jaw);
    jaws.push({jaw,s,patch});
  }
  const contact=label(t("两侧接触","Both pads touch"),[-1.58,mid,-.12],c.amber);
  return {radius:2.03,yaw:-.64,pitch:.32,floor:deck-.26,
    update(p) {
      const {count,aperture,triangles,drop,lift,contact:touching}=graspPose(p);
      device.position.y=mid+lift+drop;
      sample.position.y=mid+lift;
      cast.material.opacity=.85-.75*lift;
      lattice.count=count;
      lattice.visible=triangles<12;
      geometry.setDrawRange(0,triangles*3);
      edges.forEach((e,i)=>e.visible=i*2<triangles);
      markers.forEach(e=>e.visible=triangles>0);
      rays.visible=cameraLabel.visible=p<=.1;
      cloudLabel.visible=p<1.1;
      cloudLabel.text=p<=.1?t("近面采样","Near face"):triangles===0?t("已知表面","Known surface"):t("三角网格","Triangle mesh");
      contact.visible=touching;
      contact.position.y=mid+lift;
      for(const {jaw,s,patch} of jaws) {
        jaw.position.x=s*aperture/2;
        patch.visible=touching;
      }
      return [
        triangles?[t("三角面","Triangles"),String(triangles),c.mint]:[t("采样点","Points"),String(count),c.mint],
        [t("夹爪开度","Aperture"),Math.round(100*aperture)+" mm",c.blue],
        [t("抬升高度","Lift"),Math.round(100*lift)+" mm",c.amber]
      ];
    }
  };
}
