import * as THREE from 'three';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {MeshoptDecoder} from './vendor/libs/meshopt_decoder.module.js';
import {RoomEnvironment} from './vendor/environments/RoomEnvironment.js';
const V=(a)=>new THREE.Vector3(...a);
const NOISE=`precision highp sampler3D;uniform sampler3D uN;float n3(vec3 p){return texture(uN,p/64.).r;}
float band(vec3 q,float k,float w){return (n3(q*k)*2.-1.)*(1.-smoothstep(.35,.95,w*k));}
float strands(vec3 q,float w){return band(q,190.,w)*.45+band(q+3.1,420.,w)*.6+band(q+7.7,900.,w)*.45;}`;
export async function createBody(canvas,info,moves,bin,onProgress){
 const R=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
 R.setPixelRatio(Math.min(devicePixelRatio,innerWidth<700?1.75:1.6));R.toneMapping=THREE.NeutralToneMapping;R.toneMappingExposure=1.02;R.setScissorTest(true);R.autoClear=false;
 const scene=new THREE.Scene();const pm=new THREE.PMREMGenerator(R);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.34;
 const rigL=new THREE.Group();scene.add(rigL);
 const L=(c,i,x,y,z)=>{const l=new THREE.DirectionalLight(c,i);l.position.set(x,y,z);rigL.add(l)};L('#fff1df',2.6,-1.6,2.6,3);L('#ffb48a',1.1,3,.6,1.2);L('#ffd9c0',2.2,2.2,2.4,-3);L('#ff8a66',.8,-3,.4,-1.5);
 const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('data/body.glb',e=>onProgress?.(e.loaded/1955768));
 const root=gltf.scene;scene.add(root);root.updateMatrixWorld(true);
 const meshes=[];root.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o)});const sk=meshes[0].skeleton;
 const bones=moves.joints.map(n=>sk.bones.find(b=>b.name===n)??root.getObjectByName(n));const restRoot=bones[0].position.clone(),restQ=bones.map(b=>b.quaternion.clone());
 // level of work of every cell of the palette
 const cells=info.palette.cells,lev=new Float32Array(cells*4);const levT=new THREE.DataTexture(lev,cells,1,THREE.RGBAFormat,THREE.FloatType);levT.minFilter=levT.magFilter=THREE.NearestFilter;levT.needsUpdate=true;
 const byId=new Map(info.structures.map(s=>[s.i,s])),byCell=new Map(info.structures.map(s=>[s.c,s]));for(const [c,cov] of info.patches)byCell.set(c,byId.get(cov));
 const cellsOf=new Map();for(const s of info.structures)cellsOf.set(s.i,[s.c]);for(const [c,cov] of info.patches)cellsOf.get(cov)?.push(c);
 // the run of the fibres: fans meet at the arm or the shoulder, the rest run along the muscle
 const FAN={latissimus_dorsi:/upper_arm/,pectoralis_major:/upper_arm/,deltoid:/upper_arm/,trapezius_middle:/scapula|acromion|clavicle/,trapezius_lower:/scapula|acromion|clavicle/,trapezius_upper:/scapula|acromion|clavicle/,teres_major:/upper_arm/,infraspinatus:/upper_arm/,gluteus_medius:/thigh/};
 const rep=new Map();
 function fibres(mesh){const g=mesh.geometry,P=g.attributes.position,U=g.attributes.uv,n=P.count;const M=sk.bones[0].matrixWorld.clone().multiply(sk.boneInverses[0]).multiply(mesh.bindMatrix);
  const rest=new Float32Array(n*3),cell=new Float32Array(n),shade=new Float32Array(n),lists=new Map(),v=new THREE.Vector3();
  for(let i=0;i<n;i++){v.fromBufferAttribute(P,i).applyMatrix4(M);v.toArray(rest,i*3);const c=Math.floor(U.getX(i)*cells);cell[i]=c;shade[i]=Math.min(1,Math.max(0,(U.getY(i)*info.palette.rows-.5)/(info.palette.rows-1)));const id=byCell.get(c)?.i??'x'+c;(lists.get(id)??lists.set(id,[]).get(id)).push(i)}
  const ab=new Float32Array(n).fill(-1);for(const [id,l] of lists)if(id.startsWith('rectus_abdominis')){let a=9,b=-9;for(const i of l){a=Math.min(a,rest[i*3+1]);b=Math.max(b,rest[i*3+1])}for(const i of l)ab[i]=(rest[i*3+1]-a)/(b-a)}
  g.setAttribute('aAb',new THREE.BufferAttribute(ab,1));
  const fib=new Float32Array(n*3),ax=new THREE.Vector3(),d=new THREE.Vector3(),c=new THREE.Vector3();
  for(const [id,l] of lists){c.set(0,0,0);for(const i of l)c.add(v.fromArray(rest,i*3));c.divideScalar(l.length);
   if(id.startsWith('external_obl')){c.x*=1.22;c.y-=.02}if(id.startsWith('rectus_abd')){c.x*=1.2;c.y+=.06}let best=l[0],bd=9;for(const i of l){const q=v.fromArray(rest,i*3).distanceTo(c);if(q<bd){bd=q;best=i}}rep.set(id,{mesh,i:best,list:l,c:c.clone()});
   const s=byId.get(id);const key=Object.keys(FAN).find(k=>id.startsWith(k));const at=s?.a?.filter(a=>key&&FAN[key].test(a[0]));
   if(at?.length){const ap=new THREE.Vector3();for(const a of at)ap.add(V(a.slice(1)));ap.divideScalar(at.length);let r=0;for(const i of l)r+=v.fromArray(rest,i*3).distanceTo(ap);r=Math.max(.05,r/l.length);
    for(const i of l){d.fromArray(rest,i*3).sub(ap);const len=Math.max(d.length(),.012);d.multiplyScalar(r/len).addScaledVector(d,len*.12);d.toArray(fib,i*3)}continue}
   let xx=0,xy=0,xz=0,yy=0,yz=0,zz=0;for(const i of l){d.fromArray(rest,i*3).sub(c);xx+=d.x*d.x;xy+=d.x*d.y;xz+=d.x*d.z;yy+=d.y*d.y;yz+=d.y*d.z;zz+=d.z*d.z}
   ax.set(.1,1,.1);for(let k=0;k<30;k++)ax.set(xx*ax.x+xy*ax.y+xz*ax.z,xy*ax.x+yy*ax.y+yz*ax.z,xz*ax.x+yz*ax.y+zz*ax.z).normalize();
   if(/external_oblique/.test(id))ax.set(id.endsWith('_r')?.62:-.62,-.75,.2).normalize();if(/rectus_abdominis|erector|gastroc/.test(id))ax.set(0,1,0);if(/gluteus_maximus/.test(id))ax.set(id.endsWith('_r')?-.75:.75,-.6,0).normalize();
   for(const i of l){d.fromArray(rest,i*3);const t=d.dot(ax);d.addScaledVector(ax,-t*.93);d.toArray(fib,i*3)}}
  g.setAttribute('aFib',new THREE.BufferAttribute(fib,3));g.setAttribute('aRest',new THREE.BufferAttribute(rest,3));g.setAttribute('aCell',new THREE.BufferAttribute(cell,1));g.setAttribute('aShade',new THREE.BufferAttribute(shade,1))}
 const nd=new Uint8Array(64**3);let sd=7;for(let i=0;i<nd.length;i++){sd=Math.imul(sd,1664525)+1013904223|0;nd[i]=sd>>>24}const nT=new THREE.Data3DTexture(nd,64,64,64);nT.format=THREE.RedFormat;nT.minFilter=nT.magFilter=THREE.LinearFilter;nT.wrapS=nT.wrapT=nT.wrapR=THREE.RepeatWrapping;nT.unpackAlignment=1;nT.needsUpdate=true;
 const uni={uN:{value:nT},uLev:{value:levT},uT:{value:0}};
 const LOOK={muscles:{c:'#571310',r:.44,f:1},bones:{c:'#e9dcc0',r:.6,f:0},connective:{c:'#d9c7a6',r:.5,f:.45},shell:{c:'#3a2a24',r:.34,f:0,m:.55}};
 for(const m of meshes){fibres(m);m.frustumCulled=false;const k=m.material.name,o=LOOK[k];
  const mat=new THREE.MeshStandardMaterial({color:o.c,roughness:o.r,metalness:o.m??0});mat.name=k;
  mat.onBeforeCompile=s=>{Object.assign(s.uniforms,uni);
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aFib,aRest;attribute float aCell,aShade,aAb;varying float vAb;uniform sampler2D uLev;varying vec3 vFib,vRest;varying float vShade;varying vec4 vLev;').replace('#include <begin_vertex>','#include <begin_vertex>\nvAb=aAb;vFib=aFib;vRest=aRest;vShade=aShade;vLev=texelFetch(uLev,ivec2(int(aCell+.5),0),0);');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vFib,vRest;varying float vShade;varying vec4 vLev;varying float vAb;uniform float uT;'+NOISE)
    .replace('#include <map_fragment>',`float fw=length(fwidth(vFib));float st=${o.f?'strands(vFib,fw)':'0.'};float lv=vLev.x;float gr0=0.;if(vAb>=0.){float hh=vAb+.010*cos(vRest.x*90.)+.006*sin(vRest.x*210.+vAb*30.);float g1=min(min(abs(hh-.475),abs(hh-.635)),abs(hh-.79));gr0=1.-smoothstep(.004,.030,g1);}
     vec3 hot=mix(vec3(.55,.03,.015),vec3(1.,.10,.022),smoothstep(.25,1.,lv));
     ${k==='muscles'?`diffuseColor.rgb=mix(diffuseColor.rgb,hot,smoothstep(.04,.7,lv));`:''}
     diffuseColor.rgb*=mix(.36,1.08,vShade)*(1.+st*${(o.f*.5).toFixed(2)});
     ${k==='muscles'?`diffuseColor.rgb+=vec3(.5,.3,.2)*max(st,0.)*.10;`:''}
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.62,.46),smoothstep(.62,1.,gr0)*.8);diffuseColor.rgb*=1.-.35*gr0*(1.-smoothstep(.62,1.,gr0));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.82,.6),vLev.y*.35);`)
    .replace('#include <normal_fragment_maps>',o.f?`#include <normal_fragment_maps>
     {vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);float hq=st-gr0*3.2;float hx=dFdx(hq),hy=dFdy(hq);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float det=dot(dx,r1);vec3 gr=sign(det)*(hx*r1+hy*r2);normal=normalize(abs(det)*normal-gr*${(.0016*o.f).toFixed(5)});}`:'#include <normal_fragment_maps>')
    .replace('#include <emissivemap_fragment>',k==='muscles'?`#include <emissivemap_fragment>\ntotalEmissiveRadiance+=hot*(1.-gr0*.8)*pow(lv,1.6)*.34*(.75+.35*st)*mix(.5,1.,vShade)+vec3(.35,.2,.1)*vLev.y*.25;`:'#include <emissivemap_fragment>')};
  m.material=mat}
 // equipment
 const steel=new THREE.MeshStandardMaterial({color:'#d9b48c',metalness:.95,roughness:.28}),posts=new THREE.MeshStandardMaterial({color:'#2b211c',metalness:.7,roughness:.42});
 const ghost=posts.clone();ghost.transparent=true;ghost.opacity=.16;ghost.depthWrite=false;const setups={};for(const [n,s] of Object.entries(moves.setups)){const g=new THREE.Group();for(const p of s.props){const m=new THREE.Mesh(new THREE.CylinderGeometry(p.radius,p.radius,p.length,28),/post|collar/.test(p.id)?posts:steel);if(p.axis==='x')m.rotation.z=Math.PI/2;if(p.axis==='z')m.rotation.x=Math.PI/2;m.position.set(...p.at);m.userData.post=/post/.test(p.id);g.add(m)}g.visible=false;scene.add(g);setups[n]=g}
 const floor=new THREE.Mesh(new THREE.CircleGeometry(1.15,72),new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 u;void main(){float r=length(u);float a=exp(-r*r*7.)*.5;float ring=smoothstep(.012,.0,abs(r-.86))*.35;gl_FragColor=vec4(mix(vec3(0.),vec3(1.,.45,.25),step(.01,ring)),max(a,ring));}'}));floor.rotation.x=-Math.PI/2;floor.position.y=.004;scene.add(floor);
 // motion
 const Q=moves.joints.map(()=>new THREE.Quaternion()),from=moves.joints.map(()=>new THREE.Quaternion()),fromP=new THREE.Vector3(),rootP=new THREE.Vector3();const qa=new THREE.Quaternion(),qb=new THREE.Quaternion();let cur=null,blend=1;
 const data={};for(const [n,c] of Object.entries(moves.clips))data[n]={...c,Q:new Int16Array(bin,c.q,c.frames*c.moving.length*4),P:new Float32Array(bin.slice(c.p,c.p+c.frames*12))};
 function pose(name,t){const c=data[name],f=Math.min(c.frames-1,t*moves.fps),i=Math.min(c.frames-2,Math.floor(f)),a=Math.min(1,(f-i)/(i===c.frames-2?c.lastStep*moves.fps:1)),k=c.moving.length;
  for(let j=0;j<Q.length;j++)Q[j].identity();for(const j in c.still)Q[j].fromArray(c.still[j]);
  for(let m=0;m<k;m++){const o=(i*k+m)*4,p=o+k*4;qa.set(c.Q[o],c.Q[o+1],c.Q[o+2],c.Q[o+3]).normalize();qb.set(c.Q[p],c.Q[p+1],c.Q[p+2],c.Q[p+3]).normalize();Q[c.moving[m]].slerpQuaternions(qa,qb,a)}
  rootP.fromArray(c.P,i*3).lerp(new THREE.Vector3().fromArray(c.P,i*3+3),a);
  const e=blend<1?blend*blend*(3-2*blend):1;for(let j=0;j<Q.length;j++){const b=bones[j];if(e<1)b.quaternion.slerpQuaternions(from[j],Q[j],e);else b.quaternion.copy(Q[j])}
  if(e<1)rootP.lerpVectors(fromP,rootP,e);bones[0].position.copy(restRoot).add(rootP);root.updateMatrixWorld(true)}
 function use(name){bones.forEach((b,j)=>from[j].copy(b.quaternion));fromP.copy(bones[0].position).sub(restRoot);blend=cur?0:1;cur=name;for(const k in setups)setups[k].visible=k===data[name].setup}
 // cameras
 const cam=new THREE.PerspectiveCamera(24,1,.1,40);const size={w:1,h:1};
 function resize(){const r=canvas.parentElement.getBoundingClientRect();size.w=Math.round(r.width);size.h=Math.round(r.height);R.setSize(size.w,size.h,false)}
 function aim(v,frame){if(!(frame.h>0&&frame.w>0))return;cam.aspect=v.w/v.h;const tan=Math.tan(cam.fov*Math.PI/360);const H=frame.h/frame.zoom,W=frame.w/frame.zoom;const dist=Math.max(H/2/tan,W/2/tan/cam.aspect);
  const p=Math.max(-1.2,Math.min(1.2,frame.pitch+(v.dp??0)));cam.position.set(Math.sin(v.yaw)*Math.cos(p)*dist,frame.y+Math.sin(p)*dist,Math.cos(v.yaw)*Math.cos(p)*dist+frame.z);cam.lookAt(0,frame.y,frame.z);cam.updateProjectionMatrix();cam.updateMatrixWorld();}
 function render(views,frame){R.setRenderTarget(null);R.setClearColor(0,0);for(const v of views){const f=[Math.sin(v.yaw),Math.cos(v.yaw)];for(const g of Object.values(setups))for(const m of g.children)if(m.userData.post){const near=m.position.x*f[0]+m.position.z*f[1]>.22;m.material=near?ghost:posts}R.setViewport(v.x,size.h-v.y-v.h,v.w,v.h);R.setScissor(v.x,size.h-v.y-v.h,v.w,v.h);aim(v,frame);rigL.rotation.y=v.yaw;R.clear();R.render(scene,cam)}}
 // which muscle is under the pointer
 const pickM=new THREE.MeshBasicMaterial();pickM.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aCell;varying float vC;').replace('#include <begin_vertex>','#include <begin_vertex>\nvC=aCell+1.;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vC;').replace(/#include <opaque_fragment>[\s\S]*}/,'float c=floor(vC+.5);gl_FragColor=vec4(mod(c,256.)/255.,floor(c/256.)/255.,0.,1.);}')};
 const rt=new THREE.WebGLRenderTarget(1,1),px=new Uint8Array(4);
 function pick(x,y,views,frame){const v=views.find(v=>x>=v.x&&x<v.x+v.w&&y>=v.y&&y<v.y+v.h);if(!v)return null;aim(v,frame);cam.setViewOffset(v.w,v.h,x-v.x,y-v.y,1,1);
  const keep=meshes.map(m=>m.material);meshes.forEach(m=>m.material=pickM);const others=[floor,...Object.values(setups)].map(o=>[o,o.visible]);others.forEach(([o])=>o.visible=false);
  const tm=R.toneMapping;R.toneMapping=THREE.NoToneMapping;R.setRenderTarget(rt);R.setViewport(0,0,1,1);R.setScissor(0,0,1,1);R.setClearColor(0,1);R.clear();R.render(scene,cam);R.readRenderTargetPixels(rt,0,0,1,1,px);R.setRenderTarget(null);R.toneMapping=tm;
  meshes.forEach((m,i)=>m.material=keep[i]);others.forEach(([o,k])=>o.visible=k);cam.clearViewOffset();const c=px[0]+px[1]*256-1;return c<0?null:byCell.get(c)?.i??null}
 // a point on the skin of a muscle on the screen
 const pt=new THREE.Vector3();
 function place(id,v,frame){const r=rep.get(id);if(!r)return null;r.mesh.getVertexPosition(r.i,pt);pt.applyMatrix4(r.mesh.matrixWorld);aim(v,frame);pt.project(cam);return [v.x+(pt.x+1)/2*v.w,v.y+(1-pt.y)/2*v.h,pt.z]}
 function level(id,x){for(const c of cellsOf.get(id)??[])lev[c*4]=x}
 function mark(id,x){for(const c of cellsOf.get(id)??[])lev[c*4+1]=x}
 const head=root.getObjectByName(moves.joints.find(n=>/^head/.test(n))??moves.joints.find(n=>/head|skull/.test(n))),hv=new THREE.Vector3();
 for(const n in data){const c=data[n];c.top=0;for(let i=0;i<=24;i++){blend=1;pose(n,c.duration*i/24);head.getWorldPosition(hv);c.top=Math.max(c.top,hv.y+.24)}
  // the space the body takes at every moment, for the camera that follows
  const N=60,raw=[];for(let i=0;i<N;i++){pose(n,c.duration*i/N);const b=[9,-9,9,-9,0];for(const j of bones){hv.setFromMatrixPosition(j.matrixWorld);b[0]=Math.min(b[0],hv.y);b[1]=Math.max(b[1],hv.y);b[2]=Math.min(b[2],hv.z);b[3]=Math.max(b[3],hv.z);b[4]=Math.max(b[4],Math.abs(hv.x))}head.getWorldPosition(hv);b[1]=Math.max(b[1],hv.y+.2);raw.push(b)}
  c.cam=raw.map((_,i)=>{const o=[0,0,0,0,0];let w=0;for(let k=-7;k<=7;k++){const g=Math.exp(-k*k/18);w+=g;raw[(i+k+N)%N].forEach((v,q)=>o[q]+=v*g)}return o.map(v=>v/w)})}
 // slower devices get fewer pixels instead of fewer frames
 const best=R.getPixelRatio();let acc=0,cnt=0;function pace(dt){if(dt>.2)return;acc+=dt;if(++cnt<40)return;const m=acc/cnt;acc=cnt=0;const p=R.getPixelRatio();if(m>.026&&p>.75){R.setPixelRatio(Math.max(.75,p*.86));resize()}else if(m<.0175&&p<best*.99&&!pace.low){pace.low=1;R.setPixelRatio(Math.min(best,p*1.08));resize()}}
 return {pace,render,resize,size,use,pose,pick,place,level,mark,clips:data,byId,flush:()=>{levT.needsUpdate=true},step:dt=>{blend=Math.min(1,blend+dt/.5)},rep,scene,R};
}
