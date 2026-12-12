/* All positions are millimetres in a table frame (+X right, +Y up, Z=0).
   Shoulder at (-196,75), links of 155 and 168 mm. The wrist is 92 mm
   above the tool centre point (TCP), midway between the two pad faces.
   Angles are relative, in radians. The elbow-up IK branch is continuous
   throughout the lesson workspace. The third axis keeps the jaws vertical. */
const SX = -196, SY = 75, A = 155, B = 168, OFFSET = 92;

export function trainingIK(x, y) {
  const dx = x - SX, dy = y + OFFSET - SY;
  const cosine = (dx * dx + dy * dy - A * A - B * B) / (2 * A * B);
  if (!Number.isFinite(cosine) || Math.abs(cosine) > 1 + 1e-10)
    throw new RangeError("TCP outside the two-link workspace");
  const q2 = -Math.acos(Math.min(1, Math.max(-1, cosine)));
  const q1 = Math.atan2(dy, dx) - Math.atan2(B * Math.sin(q2), A + B * Math.cos(q2));
  return [q1, q2, -(q1 + q2)];
}

export function trainingFK([q1, q2, q3]) {
  const elbow = q1 + q2, tool = elbow + q3;
  return [
    SX + A * Math.cos(q1) + B * Math.cos(elbow) + OFFSET * Math.sin(tool),
    SY + A * Math.sin(q1) + B * Math.sin(elbow) - OFFSET * Math.cos(tool),
  ];
}

export function trainingArm(id, kit) {
  if (id !== "training-action") return null;
  const {T, colors:c, t, group, box, ball, line, shadow, rod, ring, label} = kit;
  const shell = "#e0ecf7", metal = "#8da7c2", dark = "#15253a", gasket = "#0a192b";
  const base = group();
  base.name = "table-frame";
  base.position.set(57, -108, 0);
  const plinth = -21;

  // Rounded profiles are shared between mirrored parts. All moving parts
  // below have rigid transforms, so no meshes are rebuilt during playback.
  const profiles = new Map();
  function housing(parent, size, point, color, corner) {
    const [w, h, d] = size;
    const key = [w,h,d,corner].join(",");
    if (!profiles.has(key)) {
      const bevel = .095 * Math.min(w,h,d);
      const x = w/2 - bevel, y = h/2 - bevel;
      const r = Math.min(x, y, corner);
      const shape = new T.Shape();
      shape.moveTo(-x + r,-y).lineTo(x - r,-y).quadraticCurveTo(x,-y,x,-y+r)
        .lineTo(x,y-r).quadraticCurveTo(x,y,x-r,y)
        .lineTo(-x+r,y).quadraticCurveTo(-x,y,-x,y-r)
        .lineTo(-x,-y+r).quadraticCurveTo(-x,-y,-x+r,-y);
      const profile = new T.ExtrudeGeometry(shape, {
        depth:d-2*bevel, bevelThickness:bevel, bevelSize:bevel, bevelSegments:2, curveSegments:4,
      });
      profiles.set(key,profile.translate(0,0,bevel-d/2));
    }
    const part = new T.Mesh(profiles.get(key),new T.MeshStandardMaterial({
      color, roughness:.4, metalness:.18,
    }));
    part.position.set(...point);
    parent.add(part);
    return part;
  }

  // Table, mounting recess, reference ticks and a second object for grounding.
  shadow([-57,plinth+.3,0],595,283,base);
  housing(base,[435,14,179],[-57,-13,0],gasket,6);
  housing(base,[448,8,188],[-57,-4,0],"#304862",3);
  box([416,1.2,1],[-57,-4,94],metal,base);
  for (let i=-13;i<=7;i++) line([[i*20,.1,-81],[i*20,.1,81]],"#46607b",base);
  for (let j=-4;j<=4;j++) line([[-260,.1,j*20],[140,.1,j*20]],"#46607b",base);
  for (const x of [-266,152]) for (const z of [-78,78]) {
    rod([x,0,z],[x,.5,z],3.8,dark,base);
    rod([x,.5,z],[x,1,z],2.25,metal,base);
  }
  for (let i=-8; i<=8; i++) {
    box([1,.65,i%5?4:9],[i*10,.35,78],i===0?c.mint:metal,base);
  }
  const distractor = group(base);
  distractor.position.set(-111,0,34);
  shadow([0,.4,0],93,89,distractor);
  housing(distractor,[46,46,46],[0,23,0],"#ff9140",3);
  const block = group(base);
  block.name = "block";
  housing(block,[50,50,50],[0,0,0],"#19cbb0",2.2);
  const cast = shadow([0,.55,0],98,94,base);
  const target = group(base);
  for (const sx of [-1,1]) for (const sz of [-1,1]) {
    box([13,1,2.1],[sx*25,.8,sz*31],c.mint,target);
    box([2.1,1,13],[sx*31,.8,sz*25],c.mint,target);
  }
  const targetTag = label(t("目标","Target"),[0,0,0],c.mint,base);
  const projection = shadow([0,.65,0],155,92,base);
  projection.material.opacity=.28;

  // A fixed pedestal and three nested rotary axes. Offset link housings
  // sit beside each other in Z. Their joint centres stay in the XY plane.
  const disc=(y0,y1,r,col)=>rod([SX,y0,0],[SX,y1,0],r,col,base);
  shadow([SX,.35,0],143,118,base);
  disc(0,6,45,dark);
  disc(6,9,43,metal);
  disc(9,17,36,gasket);
  disc(17,20,36,c.blue);
  disc(20,29,35,shell);
  disc(29,35,31,dark);
  for (let i=0;i<8;i++) {
    const angle=i*Math.PI/4, x=SX+39*Math.cos(angle), z=39*Math.sin(angle);
    rod([x,9,z],[x,10,z],2.2,gasket,base);
  }
  housing(base,[55,47,48],[SX,51,0],shell,8);
  housing(base,[37,9,2],[SX,42,24],dark,3);
  box([23,2,1],[SX,42,25],c.mint,base);

  function joint(parent,r,z0,z1,color) {
    const spindle=(a,b,radius,col)=>rod([0,0,a],[0,0,b],radius,col,parent);
    spindle(z0,z1,r,dark);
    spindle(z0-2,z0,.86*r,metal);
    spindle(z1,z1+3,.93*r,metal);
    spindle(z1+3,z1+4,.83*r,gasket);
    ring(.68*r,.05*r,[0,0,z1+4],color,parent);
    spindle(z1+4,z1+5,.48*r,shell);
    spindle(z1+5,z1+6,.22*r,dark);
    for (let i=0; i<4; i++) {
      const angle=i*Math.PI/2+.5, x=.89*r*Math.cos(angle), y=.89*r*Math.sin(angle);
      rod([x,y,z1+3],[x,y,z1+3.65],.043*r,gasket,parent);
    }
  }
  function link(parent,length,w,z,color) {
    housing(parent,[length,w,w*.74],[length/2,0,z],shell,w*.44);
    const strip=length-56;
    housing(parent,[strip,w*.49,2],[length/2,0,z+w*.37],dark,6);
    housing(parent,[strip-24,3,1.1],[length/2,0,z+w*.37+1.2],color,1.4);
    for (const x of [34,length-34]) {
      rod([x,0,z+w*.37],[x,0,z+w*.37+1.7],1.7,metal,parent);
    }
    // The rigid channels are covers for internal wiring.
    housing(parent,[length-41,w*.35,6],[length/2,0,z-w*.37],metal,4);
    for (let i=0;i<5;i++) box([2.6,1.1,w*.36],[length/2+5*(i-2),w/2,z],dark,parent);
  }
  const shoulder=group(base), elbow=group(shoulder), wrist=group(elbow);
  shoulder.position.set(SX,SY,0);
  elbow.position.x=A;
  wrist.position.x=B;
  joint(shoulder,27,-37,25,c.blue);
  link(shoulder,A,34,-21,c.blue);
  joint(elbow,23,-36,18,c.blue);
  link(elbow,B,29,6,c.mint);
  joint(wrist,18,-15,19,c.mint);

  // The TCP is an actual child of the wrist, not a second interpolated pose.
  const tcp=group(wrist);
  tcp.name="tcp";
  tcp.position.y=-OFFSET;
  const socket=(a,b,r,col)=>rod([0,a,0],[0,b,0],r,col,tcp);
  socket(69,81,12,dark);
  socket(67,71,17,metal);
  socket(63,67,15,gasket);
  socket(61,63,15,c.mint);
  housing(tcp,[121,18,37],[0,52,0],shell,5);
  housing(tcp,[112,6,33],[0,41,0],dark,2);
  housing(tcp,[99,7,2],[0,52,18.3],gasket,2);
  box([18,2,1],[0,52,19.6],c.mint,tcp);
  const pads=[];
  for(const s of [-1,1]) {
    const jaw=group(tcp);
    jaw.name = s<0?"left-pad":"right-pad";
    housing(jaw,[18,9,30],[s*5,34,0],metal,1.25);
    housing(jaw,[10,47,26],[s*8,8,0],shell,2);
    box([3,28,24],[s*1.5,0,0],gasket,jaw);
    box([2,21,14],[s*14,1,0],metal,jaw);
    for(const y of [0,22]) rod([s*8,y,13],[s*8,y,13.65],2,dark,jaw);
    const led=box([2.5,24,1],[s*1.5,0,12.6],c.amber,jaw);
    pads.push({s,jaw,led});
  }
  const cross=group(tcp);
  ball(3.4,[0,0,0],c.blue,cross);
  for(const s of [-1,1]) line([[s*5,0,0],[s*12,0,0]],c.blue,cross);

  // The open reticle is the predicted horizontal destination. It remains
  // separate from both the observed block and the moving physical TCP.
  const guide=group(base);
  const reticle=ring(8,1.1,[0,115,0],c.amber,guide);
  reticle.rotation.x=-Math.PI/2;
  for(let i=0;i<6;i++) box([1.1,5,1.1],[0,55+i*9,0],c.amber,guide);
  const planTag = label("",[0,0,0],c.amber,base);
  const travel = group(base);
  const segment=rod([0,0,0],[1,0,0],.85,c.blue,travel);
  const trailStart=ball(1.8,[-70,115,0],c.blue,travel);
  const descent=rod([0,0,0],[0,1,0],.85,c.blue,travel);
  const mm=n=>Number(n.toFixed(1))+" mm";

  return {
    radius:176, floor:base.position.y+plinth, yaw:-.30, pitch:.29,
    update({x,y,gap,blockX,blockY,highlight,planX,held,origin=-70,orangeX=null,goal=blockX}) {
      const [q1,q2,q3]=trainingIK(x,y);
      shoulder.rotation.z=q1;
      elbow.rotation.z=q2;
      wrist.rotation.z=q3;
      block.position.set(blockX,blockY,0);
      if(orangeX!==null) distractor.position.set(orangeX,0,0);
      cast.position.x=blockX;
      cast.material.opacity=.79-.5*(blockY-25)/90;
      projection.position.x=x;
      for(const {s,jaw,led} of pads) {
        jaw.position.x=s*gap/2;
        led.visible=held;
      }
      cross.visible=!held;
      target.visible=targetTag.visible=highlight;
      target.position.x=goal;
      targetTag.position.set(goal+(orangeX!==null && goal<0?-56:60),blockY,14);
      targetTag.text=held?t("已夹持","Grasped"):t("目标","Target");

      const planned=Number.isFinite(planX);
      guide.visible=planned && y>=115 && !held;
      planTag.visible=guide.visible;
      guide.position.x=planned?planX:0;
      planTag.position.set(guide.position.x+85,90,16);
      planTag.text=planned?t("计划 ","Plan ")+mm(planX):"";
      trailStart.position.x=origin;
      segment.visible=x!==origin;
      segment.position.set((x+origin)/2,115,0);
      segment.scale.y=Math.max(.001,Math.abs(x-origin));
      descent.visible=y<115;
      descent.position.set(x,(115+y)/2,0);
      descent.scale.y=Math.max(.001,115-y);
      return [["TCP X",mm(x),c.blue],["TCP Y",mm(y),c.mint],[t("开度","Gap"),mm(gap),c.amber]];
    },
  };
}
