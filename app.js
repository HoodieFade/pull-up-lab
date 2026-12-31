import {GROUPS,SHORT,SOURCES,TABS,MOVES,LEVELS,PLANS} from './data.js';
import {createBody} from './body.js';
/* POST = address of the X post with this site. While it is empty the plan is open for everybody. */
const POST='';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const mem={get(k,d){try{return JSON.parse(localStorage.getItem('pullup-'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('pullup-'+k,JSON.stringify(v))}catch{}}};
const base=id=>id.replace(/_[lr]$/,''),groupOf={};for(const k in GROUPS)for(const m of GROUPS[k][1])groupOf[m]=k;
const nm=k=>SHORT[k]??GROUPS[k][0],clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),sm=x=>{x=clamp(x);return x*x*(3-2*x)};
let B,S={move:'overhand',mode:'move',muscle:null,view:innerWidth<700?'back':'both',play:true,slow:false,t:0,yaw:.35,pitch:.04,zoom:1,tab:'grips'};
const frame={h:2.3,w:1.2,y:1.25,z:0,zoom:1,pitch:.04};let views=[],hover=null,dirty=true;

/* how hard a group works at this moment, 0 to 100, for the figure's left or right side */
function phase(name,t){const m=B.clips[name].marks,d=B.clips[name].duration;if(!m.up){const f=t/d;return{p:Math.sin(Math.PI*f),k:'a',f}}
 if(t<m.up[0])return{p:0,k:'rest'};if(t<=m.up[1])return{p:sm((t-m.up[0])/(m.up[1]-m.up[0])),k:'up'};
 if(m.push&&t<=m.push[1])return{p:1,k:'push',f:(t-m.push[0])/(m.push[1]-m.push[0])};
 if(t<m.down[0])return{p:1,k:'top'};if(t<=m.down[1])return{p:1-sm((t-m.down[0])/(m.down[1]-m.down[0])),k:'down'};return{p:0,k:'rest'}}
function shape(w,ph){const p=ph.p;if(ph.k==='rest')return w==='s'?.85:.3;if(w==='s')return 1;if(w==='a')return .62+.38*sm(p*2);if(w==='l')return .42+.58*p;return p<.22?.55+.45*sm(p/.22):1-.38*sm((p-.22)/.78)}
function level(name,g,t,side){const M=MOVES[name],l=M.load[g];let flip=false;if(name==='archer'){const h=B.clips.archer.duration/2;if(t>=h){t-=h;flip=true}}
 const ph=phase(name,t);let v=l?l[0]*shape(l[1],ph):0;
 if(M.push){const q=M.push[g]??0;if(ph.k==='push')v=v*(1-sm(ph.f*2))+q*sm(ph.f*2);else if(ph.k==='top')v=q*.55;else if(ph.k==='down'&&ph.p>.8)v=Math.max(v*.7,q*.7)}
 if(ph.k==='down')v*=M.neg||l?.[1]==='s'?1:.75;if(ph.k==='up'&&M.neg)v*=.4;
 const s=l?.[2];if(s==='l'&&side==='r')v*=.8;if(s==='w'||s==='o'){const working=(side==='r')!==flip;if((s==='w')!==working)v*=s==='w'?.45:.2}
 return v}
const peak=(name,g)=>Math.max(MOVES[name].load[g]?.[0]??0,MOVES[name].push?.[g]??0);
const ranked=name=>Object.keys(GROUPS).filter(g=>peak(name,g)>0).sort((a,b)=>peak(name,b)-peak(name,a));

/* --- panels --- */
const src=k=>`<a class="src" href="${SOURCES[k][2]}" target="_blank" rel="noopener">${SOURCES[k][0]}</a>`;
const bar=(g,v)=>`<button class="row" data-g="${g}"><span>${GROUPS[g][0]}</span><em>${Math.round(v)}</em><i><u style="transform:scaleX(${v/100})"></u></i></button>`;
let rows=[],showAll=false;
function panel(){const P=$('#panel');rows=[];$$('nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.mode===(S.mode==='muscle'?'move':S.mode)));({move:pMove,muscle:pMuscle,plan:pPlan,kcal:pKcal,log:pLog})[S.mode](P)}
function pMove(P){const M=MOVES[S.move],R=ranked(S.move);
 P.innerHTML=`<h1>${M.name}</h1><p class="sub">${M.grip}. ${LEVELS[M.level]} level.</p><span class="tag ${M.lab?'lab':''}">${M.lab?'Main muscles measured in the lab':'Estimated from the movement'}</span>
 <h2>Working right now, %</h2>${R.slice(0,showAll?99:6).map(g=>bar(g,peak(S.move,g))).join('')}${R.length>6?`<button class="more">${showAll?'Show the top 6':`Show all ${R.length} muscle groups`}</button>`:''}
 <h2>How to do it</h2><ol class="how">${M.how.map(x=>`<li>${x}</li>`).join('')}</ol><h2>Mistake that kills it</h2><p>${M.miss}</p><h2>What we know</h2><p>${M.fact}</p>${M.src.map(src).join('')}<button class="pill" data-mode="plan">Build my weekly plan</button>`;
 rows=$$('#panel .row').map(e=>({g:e.dataset.g,em:e.querySelector('em'),u:e.querySelector('u'),v:-1}));
 const m=P.querySelector('.more');if(m)m.onclick=()=>{const y=P.scrollTop;showAll=!showAll;panel();P.scrollTop=y}}
function pMuscle(P){const g=S.muscle,L=Object.keys(MOVES).filter(m=>peak(m,g)>0).sort((a,b)=>peak(b,g)-peak(a,g)).slice(0,10);
 P.innerHTML=`<button class="more" data-mode="move">Back to ${MOVES[S.move].name}</button><h1>${GROUPS[g][0]}</h1><p class="sub">Best bar moves for this muscle. Press one to watch it.</p>${L.map(m=>`<button class="row" data-m="${m}"><span>${MOVES[m].name}</span><em>${peak(m,g)}</em><i><u style="transform:scaleX(${peak(m,g)/100})"></u></i></button>`).join('')}`}
const reps=()=>mem.get('max',3),days=()=>mem.get('days',3);
function pPlan(P){if(POST&&!mem.get('open'))return pGate(P);const n=reps(),d=days(),pl=PLANS.find(p=>n<=p[0]);const D=[...Array(d)].map((_,i)=>pl[3][i%3]),names={2:['Monday','Thursday'],3:['Monday','Wednesday','Friday'],4:['Monday','Tuesday','Thursday','Saturday']}[d];
 const fix=s=>s.replace('half of your max',Math.max(1,Math.round(n/2))+' reps').replace('70% of your max',Math.round(n*.7)+' reps').replace('max minus 1',Math.max(1,n-1)+' reps').replace(/^(\d+)$/,'$1 reps');
 P.innerHTML=`<h1>My plan</h1><div class="field"><span>Strict pull-ups in a row</span><div class="step"><button data-r="-1" aria-label="One less">&minus;</button><output>${n}</output><button data-r="1" aria-label="One more">+</button></div></div>
 <div class="field"><span>Days a week</span><div class="seg">${[2,3,4].map(x=>`<button data-d="${x}" aria-pressed="${x===d}">${x}</button>`).join('')}</div></div>
 <h2>${pl[1]}</h2><p>${pl[2]}</p>${D.map((x,i)=>`<div class="day"><h2>${names[i]}</h2>${x.map(e=>`<button class="ex" data-m="${e[0]}"><b>${MOVES[e[0]].name}</b><span>${e[1]} x ${fix(e[2])}</span></button>`).join('')}</div>`).join('')}
 <div class="day"><h2>Rules</h2><p>Rest 2 to 3 minutes between hard sets. Warm up with 10 scapular pulls. Leave one rep in the tank.</p></div><div class="day"><h2>When to move on</h2><p>${pl[4]}</p></div><button class="pill" data-mode="log">Log my max</button>`;
 $$('[data-r]').forEach(b=>b.onclick=()=>{mem.set('max',clamp(n+ +b.dataset.r,0,40));redraw(`[data-r="${b.dataset.r}"]`)});$$('[data-d]').forEach(b=>b.onclick=()=>{mem.set('days',+b.dataset.d);redraw(`[data-d="${b.dataset.d}"]`)})}
const redraw=sel=>{const P=$('#panel'),y=P.scrollTop;panel();P.scrollTop=y;$(sel)?.focus({preventScroll:true})};
function pGate(P){P.innerHTML=`<div id="gate"><h1>Your plan is ready</h1><p class="sub">Paste the link of the X post that brought you here, then follow.</p><a class="more" href="${POST}" target="_blank" rel="noopener">Open the post</a><input id="li" inputmode="url" placeholder="https://x.com/.../status/..." aria-label="Post link"><p class="er" role="alert"></p><a class="follow glow" href="https://x.com/intent/follow?screen_name=HoodieFade_" target="_blank" rel="noopener">Follow @HoodieFade_</a><button class="pill" id="go">Show my plan</button></div>`;
 $('#go').onclick=()=>{const id=s=>s.match(/status\/(\d+)/)?.[1];if(id($('#li').value)===id(POST)){mem.set('open',1);panel()}else $('.er').textContent='That is a different link. On X press Share, then Copy link.'}}
function pKcal(P){const k=mem.get('kcal',{w:75,u:'kg',m:20});const kg=k.u==='kg'?k.w:k.w*.4536;
 P.innerHTML=`<h1>Calories</h1><div class="field"><label for="w">Body weight</label><input id="w" type="number" inputmode="decimal" min="30" max="500" value="${k.w}"></div><div class="field"><span>Units</span><div class="seg">${['kg','lb'].map(u=>`<button data-u="${u}" aria-pressed="${u===k.u}">${u}</button>`).join('')}</div></div><div class="field"><label for="mi">Minutes of hard sets</label><input id="mi" type="number" inputmode="numeric" min="1" max="180" value="${k.m}"></div><p class="kcal"></p><p>calories burned</p><p class="sub">7.5 MET, the value for vigorous calisthenics with pull-ups. Count the minutes you work, not the minutes on the phone.</p>${src('met')}`;
 const calc=()=>{const w=clamp(+$('#w').value||0,0,500),m=clamp(+$('#mi').value||0,0,180);mem.set('kcal',{...k,w,m});$('.kcal').textContent=Math.round(7.5*(k.u==='kg'?w:w*.4536)*m/60)};$('#w').oninput=$('#mi').oninput=calc;calc();
 $$('[data-u]').forEach(b=>b.onclick=()=>{const u=b.dataset.u;if(u===k.u)return;const w=+$('#w').value;mem.set('kcal',{w:Math.round(u==='lb'?w/.4536:w*.4536),u,m:+$('#mi').value});redraw(`[data-u="${u}"]`)})}
function pLog(P){const L=mem.get('log',[]),n=reps();const max=Math.max(5,...L.map(x=>x[1]));const X=i=>L.length<2?150:12+i*276/(L.length-1),Y=v=>116-v/max*96;
 P.innerHTML=`<h1>Progress</h1><p class="sub">Test your max every two weeks. It stays in this browser.</p><div class="field"><span>Strict reps today</span><div class="step"><button data-r="-1" aria-label="One less">&minus;</button><output>${n}</output><button data-r="1" aria-label="One more">+</button></div></div><button class="pill" id="save">Save today</button>
 ${L.length?`<svg id="chart" viewBox="0 0 300 130" role="img" aria-label="Max reps over time"><path d="M12 116H288" stroke="#4a3224"/><path d="${L.map((x,i)=>(i?'L':'M')+X(i)+' '+Y(x[1])).join('')}" fill="none" stroke="#ff5b34" stroke-width="3" stroke-linejoin="round"/>${L.map((x,i)=>`<circle cx="${X(i)}" cy="${Y(x[1])}" r="4.5" fill="#fbf1e3"/>`).join('')}<text x="${Math.min(280,X(L.length-1))}" y="${Y(L.at(-1)[1])-10}" text-anchor="middle" fill="#fbf1e3" font-size="16" font-weight="700">${L.at(-1)[1]}</text></svg><ul class="logs">${L.map((x,i)=>[x,i]).reverse().map(([x,i])=>`<li><b>${x[1]} reps</b><span>${new Date(x[0]+'T12:00').toLocaleDateString('en',{month:'short',day:'numeric'})}</span><button data-x="${i}">Remove</button></li>`).join('')}</ul>`:'<p class="sub">No results yet. Zero reps is a fine first entry.</p>'}`;
 $$('[data-r]').forEach(b=>b.onclick=()=>{mem.set('max',clamp(n+ +b.dataset.r,0,40));redraw(`[data-r="${b.dataset.r}"]`)});
 $('#save').onclick=()=>{const d=new Date(),k=[d.getFullYear(),d.getMonth()+1,d.getDate()].map(v=>String(v).padStart(2,'0')).join('-');const N=L.filter(x=>x[0]!==k);N.push([k,n]);mem.set('log',N.slice(-60));redraw('#save')};
 $$('[data-x]').forEach(b=>b.onclick=()=>{L.splice(+b.dataset.x,1);mem.set('log',L);redraw('#save')})}

/* --- list and controls --- */
function list(){$('#tabs').innerHTML=TABS.map(([k,n])=>`<button role="tab" data-tab="${k}" aria-selected="${k===S.tab}">${n}</button>`).join('');
 $('#list').innerHTML=Object.entries(MOVES).filter(([,m])=>m.tab===S.tab).map(([k,m])=>`<button class="mv" data-m="${k}" aria-current="${k===S.move}"><b>${m.name}</b><span>${m.tag}</span></button>`).join('');
 const c=$('#list [aria-current=true]');if(c&&innerWidth<861)$('#list').scrollTo({left:c.offsetLeft-$('#list').offsetLeft-16,behavior:'smooth'})}
function phasesUI(){const c=B.clips[S.move],m=c.marks,d=c.duration,o=S.move==='archer'?[...parts(m,0),...parts(m,d/2)]:parts(m,0);
 $('#phases').innerHTML=o.map(([n,a,b])=>`<span style="left:${a/d*100}%;width:${(b-a)/d*100}%">${n}</span>`).join('')}
const parts=(m,o)=>!m.up?[['Roll back',0,10.5],['Come back',10.5,21]]:[[MOVES[S.move].neg?'Jump up':'Up',m.up[0]+o,m.up[1]+o],...(m.push?[['Press',m.push[0],m.push[1]]]:[]),['Down',m.down[0]+o,m.down[1]+o]];
function setMove(k,keep){if(!MOVES[k])k='overhand';S.move=k;S.tab=MOVES[k].tab;S.t=0;S.yaw=MOVES[k].yaw;S.pitch=.04;S.zoom=1;if(!keep)S.mode='move';B.use(k);list();panel();phasesUI();if(!keep)$('#panel').scrollTop=0;labels();layout();dirty=true;history.replaceState(null,'','#move='+k)}
function setMuscle(g){S.muscle=g;S.mode='muscle';panel();$('#panel').scrollTop=0;history.replaceState(null,'','#muscle='+g);if(innerWidth<861)$('#panel').scrollIntoView({behavior:'smooth',block:'start'})}
const pauseIcon='<svg viewBox="0 0 18 18"><path d="M3 2h4v14H3zM11 2h4v14h-4z"/></svg>',playIcon='<svg viewBox="0 0 18 18"><path d="M4 1.5v15L16 9z"/></svg>';
function setPlay(x){S.play=x;$('#play').innerHTML=x?pauseIcon:playIcon;$('#play').setAttribute('aria-label',x?'Pause':'Play')}
function setView(v){S.view=v;$$('#views button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v));if(v==='side')S.yaw=Math.PI/2;else if(Math.abs(S.yaw-MOVES[S.move].yaw)>.7)S.yaw=MOVES[S.move].yaw;labels();layout();dirty=true}
document.addEventListener('click',e=>{const m=e.target.closest('[data-m]'),g=e.target.closest('[data-g]'),o=e.target.closest('[data-mode]'),t=e.target.closest('[data-tab]'),v=e.target.closest('[data-v]');if(!B)return;
 if(m){const plan=S.mode==='plan'&&m.classList.contains('ex');setMove(m.dataset.m,plan||S.mode==='muscle');setPlay(true);if(innerWidth<861&&!m.classList.contains('mv'))$('#moves').scrollIntoView({behavior:'smooth'})}else if(g)setMuscle(g.dataset.g);else if(o){S.mode=o.dataset.mode;panel();$('#panel').scrollTop=0;if(S.mode==='move')history.replaceState(null,'','#move='+S.move);if(innerWidth<861&&S.mode!=='move')$('#panel').scrollIntoView({behavior:'smooth',block:'start'})}
 else if(t){S.tab=t.dataset.tab;list()}else if(v)setView(v.dataset.v)});
$('#play').onclick=()=>setPlay(!S.play);$('#slow').onclick=e=>{S.slow=!S.slow;e.currentTarget.setAttribute('aria-pressed',S.slow)};
$('#in').onclick=()=>{S.zoom=Math.min(3.2,S.zoom*1.25);dirty=true};$('#out').onclick=()=>{S.zoom=Math.max(.7,S.zoom/1.25);dirty=true};
$('#seek').oninput=e=>{setPlay(false);S.t=e.target.value/1000*B.clips[S.move].duration;dirty=true};
addEventListener('keydown',e=>{if(e.code==='Space'&&!e.target.closest('button,input,a')){e.preventDefault();setPlay(!S.play)}});

/* --- views, labels --- */
const LEVER=()=>S.view==='both'&&/^front_lever/.test(S.move);const STILL=()=>MOVES[S.move].tab==='grips'||/^(scap|negative|archer)$/.test(S.move);
function layout(){if(!B)return;const {w,h}=B.size,y=S.yaw,P=Math.PI;if(S.view==='both'){if(LEVER()){const k=Math.floor(h/2)-3;views=[{x:0,y:0,w,h:k,yaw:y,dp:.42,side:'front'},{x:0,y:k+6,w,h:k,yaw:y,dp:-.5,side:'back'}]}else{const k=Math.floor(w/2)-5;views=[{x:0,y:0,w:k,h,yaw:y,side:'front'},{x:k+10,y:0,w:k,h,yaw:y+P,side:'back'}]}}else views=[{x:0,y:0,w,h,yaw:S.view==='back'?y+P:y,side:S.view}];
 const b=B.clips[S.move].box,c=Math.abs(Math.cos(y)),s=Math.abs(Math.sin(y)),X=Math.max(-b[0],b[1])+.1,z=(b[4]+b[5])/2,Z=(b[5]-b[4])/2+.06;if(!STILL())return follow();const top=Math.max(b[3],2.36,B.clips[S.move].top)+.05,bot=.86;goal={h:top-bot,w:2*Math.max(.42,X*c+Z*s),y:(top+bot)/2,z:z*1,zoom:S.zoom}}
function follow(){const c=B.clips[S.move],q=c.cam,f=S.t/c.duration*q.length,i=Math.floor(f)%q.length,j=(i+1)%q.length,a=f-Math.floor(f),b=q[i].map((v,k)=>v+(q[j][k]-v)*a),y=S.yaw,cs=Math.abs(Math.cos(y)),s=Math.abs(Math.sin(y));const Z=(b[3]-b[2])/2;goal={h:Math.max(LEVER()?.95:1.5,b[1]-b[0]+.22),w:(LEVER()?2.7:2)*Math.max(.45,(b[4]+.05)*cs+(Z+.1)*s),y:(b[0]+b[1])/2,z:(b[2]+b[3])/2,zoom:S.zoom}}
let goal={...frame},L=[];
function labels(){const box=$('#labels'),n=innerWidth<861?2:3;box.innerHTML='';$('#lines').innerHTML='';L=[];const vs=S.view==='both'?['front','back']:[S.view];
 vs.forEach((side,vi)=>{const pool=ranked(S.move).filter(g=>S.view==='side'||GROUPS[g][2]===side);const use=[...pool.filter(g=>g!=='forearm'),...pool.filter(g=>g==='forearm')].slice(0,n);
  use.forEach(g=>{const b=document.createElement('button');b.dataset.g=g;const right=S.view==='both'&&vi===1&&!LEVER();b.className=right?'r':'';b.innerHTML=`<span></span>${nm(g)}`;box.append(b);const ns='http://www.w3.org/2000/svg',p=document.createElementNS(ns,'path'),c=document.createElementNS(ns,'circle');c.setAttribute('r',3.5);$('#lines').append(p,c);L.push({g,vi,b,p,c,right,n:b.firstChild,y:null})})})}
const REP={abs:'rectus_abdominis',obliques:'external_oblique',hipflex:'rectus_femoris',chest:'pectoralis_major_sternocostal',biceps:'biceps_brachii_long',brach:'brachioradialis',forearm:'flexor_carpi_radialis',mtrap:'trapezius_middle',ltrap:'trapezius_lower',cuff:'infraspinatus',triceps:'triceps_long'};
function place(){if(!B.size.w||!B.size.h)return;for(const v of views.keys()){const {h,y:y0}=views[v];const l=L.filter(x=>x.vi===v);for(const x of l){const id=REP[x.g]??GROUPS[x.g][1][0];const a=['_l','_r'].map(s=>B.place(id+s,views[v],frame)).filter(Boolean);const tilt=Math.abs(Math.sin(views[v].yaw))>.5;x.pt=a.sort((p,q)=>tilt?p[2]-q[2]:x.right?q[0]-p[0]:p[0]-q[0])[0]}
  l.sort((a,b)=>a.pt[1]-b.pt[1]);const H=innerWidth<861?40:58;let last=-1e9;for(const x of l){x.ty=Math.max(clamp(x.pt[1]-H/2,y0+8,y0+h-H-8),last+H+10);last=x.ty}let over=last+H+8-h-y0;for(let i=l.length-1;i>=0&&over>0;i--){l[i].ty-=over;if(i)over=Math.max(0,l[i-1].ty+H+10-l[i].ty)}
  for(const x of l){x.y=x.y==null||isNaN(x.y)?x.ty:x.y+(x.ty-x.y)*.14;const bw=x.b.offsetWidth,m=innerWidth<861?10:18,bx=x.right?B.size.w-bw-m:m;x.b.style.transform=`translate(${bx}px,${x.y}px)`;const ex=x.right?bx-8:bx+bw+8,ey=x.y+H/2,mid=x.right?Math.max(x.pt[0]+14,ex-34):Math.min(x.pt[0]-14,ex+34);x.p.setAttribute('d',`M${ex} ${ey}H${mid}L${x.pt[0]} ${x.pt[1]}`);x.c.setAttribute('cx',x.pt[0]);x.c.setAttribute('cy',x.pt[1])}}}
function paint(){const lv={};for(const g in GROUPS){const pk=peak(S.move,g);for(const s of ['l','r']){const v=level(S.move,g,S.t,s);lv[g]=Math.max(lv[g]??0,v);let x;if(S.mode==='muscle')x=g===S.muscle?1:0;else x=Math.pow(clamp(Math.max(v,(MOVES[S.move].load[g]?.[0]??0)*.5*(v>5?1:.6))/100),1.55);for(const m of GROUPS[g][1])B.level(m+'_'+s,x)}}
 for(const r of rows){const v=Math.round(lv[r.g]);if(v!==r.v){r.v=v;r.em.textContent=v;r.u.style.transform=`scaleX(${v/100})`}}for(const x of L){const v=Math.round(lv[x.g])+'%';if(x.v!==v)x.n.textContent=x.v=v}B.flush()}

/* --- pointer --- */
const st=$('#stage');let drag=null;const at=e=>{const r=st.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
st.addEventListener('pointerdown',e=>{if(e.target.closest('button')||!B)return;drag={x:e.clientX,y:e.clientY,yaw:S.yaw,p:S.pitch,m:0};st.setPointerCapture(e.pointerId)});
let lastPick=0;st.addEventListener('pointermove',e=>{if(!B)return;if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.m=Math.max(drag.m,Math.hypot(dx,dy));if(drag.m>5){S.yaw=drag.yaw-dx*.008;S.pitch=clamp(drag.p+dy*.004,-.5,.9);layout();tip(null)}return}
 if(e.target.closest('button'))return tip(null);if(e.pointerType==='mouse'&&!e.target.closest('button')&&performance.now()-lastPick>90){lastPick=performance.now();const[x,y]=at(e);tip(B.pick(x,y,views,frame),x,y)}});
st.addEventListener('pointerup',e=>{if(!drag)return;const d=drag;drag=null;if(d.m<6){const[x,y]=at(e),id=B.pick(x,y,views,frame);if(!id)return tip(null);const g=groupOf[base(id)];if(g)setMuscle(g);else tip(id,x,y,true)}});
st.addEventListener('pointercancel',()=>drag=null);st.addEventListener('pointerleave',()=>tip(null));
function tip(id,x,y,no){const T=$('#tip');if(hover){B.mark(hover+'_l',0);B.mark(hover+'_r',0);hover=null}const s=id&&B.byId.get(id);if(!s||s.l==='s'){T.style.opacity=0;return}const g=groupOf[base(id)];T.textContent=s.n.replace(/ \((left|right)\)$/i,'')+(no?', not a bar muscle':g?'':'');T.style.opacity=1;T.style.transform=`translate(${clamp(x+14,4,B.size.w-T.offsetWidth-4)}px,${clamp(y-34,4,B.size.h-30)}px)`;if(s.l==='m'){hover=base(id);B.mark(hover+'_l',1);B.mark(hover+'_r',1)}}

/* --- start --- */
$('#sources').innerHTML=Object.values(SOURCES).map(s=>`<a href="${s[2]}" target="_blank" rel="noopener"><b>${s[0]}</b><span>${s[1]}</span></a>`).join('');
async function start(){const [info,moves,bin]=await Promise.all([fetch('data/body.json').then(r=>r.json()),fetch('data/moves.json').then(r=>r.json()),fetch('data/moves.bin').then(r=>r.arrayBuffer())]);
 B=await createBody($('#c'),info,moves,bin,p=>$('#load u').style.width=4+p*96+'%');B.resize();
 const q=new URLSearchParams(location.hash.slice(1));setMove(q.get('move')??'overhand');Object.assign(frame,goal);if(GROUPS[q.get('muscle')])setMuscle(q.get('muscle'));setView(S.view);setPlay(!matchMedia('(prefers-reduced-motion:reduce)').matches);$('#load').remove();
 new ResizeObserver(()=>{B.resize();layout();dirty=true}).observe(st);let seen=true;new IntersectionObserver(e=>{seen=e.at(-1).isIntersecting}).observe(st);
 let last=performance.now();const tick=now=>{if(seen&&document.visibilityState==='visible')B.pace((now-last)/1000);const dt=clamp((now-last)/1000,0,.05);last=now;requestAnimationFrame(tick);if(!seen)return;step(dt)};
 function step(dt){const d=B.clips[S.move].duration;if(S.play)S.t=(S.t+dt*(S.slow?.35:1))%d;if(!STILL())follow();for(const k of ['h','w','y','z','zoom'])frame[k]+=(goal[k]-frame[k])*Math.min(1,dt*7);frame.pitch=S.pitch;goal.zoom=S.zoom;B.step(dt);B.pose(S.move,S.t);paint();B.render(views,frame);place();const s=$('#seek');s.value=S.t/d*1000;s.style.setProperty('--at',S.t/d*100+'%')}
 requestAnimationFrame(tick);
 window.lab={S,B,setMove,setView,go(k,t,v){setPlay(false);if(v)setView(v);setMove(k,true);S.t=t;B.step(9);layout();Object.assign(frame,goal);for(const l of L)l.y=null;step(0)}}}
start().catch(e=>{console.error(e);const l=$('#load');if(l)l.innerHTML='<b>The 3D body did not load</b><p>Open the page in a browser with WebGL 2.</p>'});
