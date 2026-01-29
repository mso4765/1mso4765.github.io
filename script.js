"use strict";

/* =========================================================
   Hashi Bridges - script.js
   Guide dotted lines: only until nearest island (no toggle)
   ========================================================= */

// ---------- DOM ----------
const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");

const btnNew   = document.getElementById("btnNew");
const btnReset = document.getElementById("btnReset");
const btnCheck = document.getElementById("btnCheck");
const btnShow  = document.getElementById("btnShow");

const diffText   = document.getElementById("diffText");
const statusText = document.getElementById("statusText");

// ---------- Difficulty ----------
const DIFF = {
easy:   { label:"쉬움 · EASY",     grid:7,  islands:[14,18], extraEdges:[1,3],  doubleChance:0.25 },
normal: { label:"보통 · NORMAL",   grid:10, islands:[24,28], extraEdges:[3,7],  doubleChance:0.35 },
hard:   { label:"어려움 · HARD",   grid:12, islands:[35,40], extraEdges:[6,12], doubleChance:0.40 },
expert: { label:"전문가 · EXPERT", grid:16, islands:[48,55], extraEdges:[10,18],doubleChance:0.45 }
};

let currentDiffKey = "easy";

// ---------- State ----------
let N = 7;
let pad = 20;
let cell = 60;

let islands = [];
let neighbors = new Map();

let edges = new Map();
let solutionEdges = new Map();

let selectedIslandId = null;
let history = [];

let showingAnswer = false;
let savedEdgesBeforeAnswer = null;

// ---------- Utils ----------
function randInt(a,b){ return ((Math.random()*(b-a+1))|0)+a; }
function keyAB(a,b){ return a<b?`${a}-${b}`:`${b}-${a}`; }

function resizeCanvas(){
const size = Math.min(window.innerWidth-20, 720);
canvas.width = size;
canvas.height = size;
pad = Math.floor(size*0.05);
cell = Math.floor((size-pad*2)/N);
}

function gridToPx(x,y){
return { cx:pad+x*cell+cell/2, cy:pad+y*cell+cell/2 };
}

// ---------- Neighbors ----------
function computeNeighbors(){
neighbors = new Map();
const byRow=new Map(), byCol=new Map();

for(const isl of islands){
if(!byRow.has(isl.y)) byRow.set(isl.y,[]);
if(!byCol.has(isl.x)) byCol.set(isl.x,[]);
byRow.get(isl.y).push(isl);
byCol.get(isl.x).push(isl);
}
for(const r of byRow.values()) r.sort((a,b)=>a.x-b.x);
for(const c of byCol.values()) c.sort((a,b)=>a.y-b.y);

for(const isl of islands){
neighbors.set(isl.id,{up:null,down:null,left:null,right:null});
const row=byRow.get(isl.y);
const col=byCol.get(isl.x);
const ir=row.indexOf(isl);
const ic=col.indexOf(isl);

if(ir>0) neighbors.get(isl.id).left=row[ir-1].id;
if(ir<row.length-1) neighbors.get(isl.id).right=row[ir+1].id;
if(ic>0) neighbors.get(isl.id).up=col[ic-1].id;
if(ic<col.length-1) neighbors.get(isl.id).down=col[ic+1].id;
}
}

// ---------- Crossing ----------
function edgeOrientation(a,b){
const A=islands[a],B=islands[b];
if(A.x===B.x) return "V";
if(A.y===B.y) return "H";
return null;
}

function edgesCross(a,b,c,d){
const o1=edgeOrientation(a,b), o2=edgeOrientation(c,d);
if(!o1||!o2||o1===o2) return false;

const A=islands[a],B=islands[b],C=islands[c],D=islands[d];
let hx1,hx2,hy,vx,vy1,vy2;

if(o1==="H"){
hy=A.y; hx1=Math.min(A.x,B.x); hx2=Math.max(A.x,B.x);
vx=C.x; vy1=Math.min(C.y,D.y); vy2=Math.max(C.y,D.y);
}else{
hy=C.y; hx1=Math.min(C.x,D.x); hx2=Math.max(C.x,D.x);
vx=A.x; vy1=Math.min(A.y,B.y); vy2=Math.max(A.y,B.y);
}
return (vx>hx1&&vx<hx2&&hy>vy1&&hy<vy2);
}

function wouldCrossWithMap(map,a,b){
for(const [k,v] of map){
if(!v) continue;
const [p,q]=k.split("-").map(Number);
if((p===a&&q===b)||(p===b&&q===a)) continue;
if(edgesCross(a,b,p,q)) return true;
}
return false;
}

// ---------- Densify ----------
function densifyByCrossIntersections(maxAdd,minDist){
const occ=new Set(islands.map(i=>`${i.x},${i.y}`));

function far(x,y){
for(const isl of islands){
if(Math.abs(isl.x-x)+Math.abs(isl.y-y)<minDist) return false;
}
return true;
}

const horiz=[], vert=[];
for(const isl of islands){
const n=neighbors.get(isl.id);
if(n.right!=null){
const b=islands[n.right];
if(Math.abs(b.x-isl.x)>=2) horiz.push({y:isl.y,x1:isl.x,x2:b.x});
}
if(n.down!=null){
const b=islands[n.down];
if(Math.abs(b.y-isl.y)>=2) vert.push({x:isl.x,y1:isl.y,y2:b.y});
}
}

const cand=[];
for(const h of horiz){
for(const v of vert){
const x=v.x,y=h.y;
if(x>Math.min(h.x1,h.x2)&&x<Math.max(h.x1,h.x2)
&&y>Math.min(v.y1,v.y2)&&y<Math.max(v.y1,v.y2)){
const k=`${x},${y}`;
if(!occ.has(k)) cand.push({x,y});
}
}
}

for(let i=cand.length-1;i>0;i--){
const j=(Math.random()*(i+1))|0;
[cand[i],cand[j]]=[cand[j],cand[i]];
}

let added=0;
for(const c of cand){
if(added>=maxAdd) break;
const k=`${c.x},${c.y}`;
if(occ.has(k)||!far(c.x,c.y)) continue;
islands.push({id:islands.length,x:c.x,y:c.y,need:0});
occ.add(k); added++;
}
}

// ---------- Build edges / needs ----------
function buildAllowedEdges(){
edges=new Map();
for(const isl of islands){
const n=neighbors.get(isl.id);
for(const d of ["up","down","left","right"]){
if(n[d]!=null) edges.set(keyAB(isl.id,n[d]),0);
}
}
}

function buildNeeds(){
for(const isl of islands) isl.need=0;
for(const [k,v] of solutionEdges){
const [a,b]=k.split("-").map(Number);
islands[a].need+=v;
islands[b].need+=v;
}
}

// ---------- Solution ----------
function buildSolution(d){
solutionEdges=new Map();
const ids=islands.map(i=>i.id);
const tree=new Set([ids[0]]);
const rest=new Set(ids.slice(1));

while(rest.size){
let progressed=false;
for(const a of tree){
const n=neighbors.get(a);
for(const dir of ["up","down","left","right"]){
const b=n[dir];
if(b!=null&&rest.has(b)&&!wouldCrossWithMap(solutionEdges,a,b)){
solutionEdges.set(keyAB(a,b),1);
tree.add(b); rest.delete(b);
progressed=true; break;
}
}
if(progressed) break;
}
if(!progressed) return false;
}

const extra=randInt(d.extraEdges[0],d.extraEdges[1]);
let added=0;
for(let i=0;i<10000&&added<extra;i++){
const a=randInt(0,islands.length-1);
const n=neighbors.get(a);
const dirs=["up","down","left","right"];
const b=n[dirs[randInt(0,3)]];
if(b==null) continue;
const k=keyAB(a,b);
if(solutionEdges.has(k)||wouldCrossWithMap(solutionEdges,a,b)) continue;
solutionEdges.set(k,Math.random()<d.doubleChance?2:1);
added++;
}
return true;
}

// ---------- Guide (nearest island only) ----------
function drawGuidesForSelected(){
if(selectedIslandId==null) return;
const isl=islands[selectedIslandId];
const n=neighbors.get(isl.id);
const {cx,cy}=gridToPx(isl.x,isl.y);

const r=Math.max(14,cell*0.3)+6;

ctx.save();
ctx.setLineDash([10,10]);
ctx.lineWidth=2;
ctx.strokeStyle="rgba(160,200,255,.25)";
ctx.lineCap="round";

function lineToNeighbor(dir){
const id=n[dir];
if(id==null) return;
const t=islands[id];
const p=gridToPx(t.x,t.y);
const dx=p.cx-cx, dy=p.cy-cy;
const len=Math.hypot(dx,dy);
const ex=cx+dx*(len-r)/len;
const ey=cy+dy*(len-r)/len;
ctx.beginPath();
ctx.moveTo(cx,cy);
ctx.lineTo(ex,ey);
ctx.stroke();
}

lineToNeighbor("up");
lineToNeighbor("down");
lineToNeighbor("left");
lineToNeighbor("right");

ctx.restore();
}

// ---------- Drawing ----------
function usedCount(id){
let s=0;
for(const [k,v] of edges){
if(!v) continue;
const [a,b]=k.split("-").map(Number);
if(a===id||b===id) s+=v;
}
return s;
}

function draw(){
ctx.clearRect(0,0,canvas.width,canvas.height);
ctx.fillStyle="#0a1018";
ctx.fillRect(0,0,canvas.width,canvas.height);

if(!showingAnswer) drawGuidesForSelected();

// bridges (thin + double lines separated)
for (const [k, v] of edges) {
  if (v === 0) continue;

  const [a, b] = k.split("-").map(Number);
  const A0 = islands[a];
  const B0 = islands[b];

  const A = gridToPx(A0.x, A0.y);
  const B = gridToPx(B0.x, B0.y);

  ctx.strokeStyle = showingAnswer
    ? "rgba(120,255,180,.9)"
    : "rgba(215,230,255,.9)";
  ctx.lineCap = "round";
  ctx.lineWidth = 3;

  const off = 5;

  const isV = (A0.x === B0.x);
  const isH = (A0.y === B0.y);

  if (v === 1) {
    ctx.beginPath();
    ctx.moveTo(A.cx, A.cy);
    ctx.lineTo(B.cx, B.cy);
    ctx.stroke();
    continue;
  }

  // v === 2
  if (isV) {
    ctx.beginPath();
    ctx.moveTo(A.cx - off, A.cy);
    ctx.lineTo(B.cx - off, B.cy);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(A.cx + off, A.cy);
    ctx.lineTo(B.cx + off, B.cy);
    ctx.stroke();
  } else if (isH) {
    ctx.beginPath();
    ctx.moveTo(A.cx, A.cy - off);
    ctx.lineTo(B.cx, B.cy - off);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(A.cx, A.cy + off);
    ctx.lineTo(B.cx, B.cy + off);
    ctx.stroke();
  }
}


// islands
for(const isl of islands){
const {cx,cy}=gridToPx(isl.x,isl.y);
const r=Math.max(14,cell*0.3);
const used=usedCount(isl.id);
const exact=used===isl.need;
const over=used>isl.need;

ctx.beginPath();
ctx.arc(cx,cy,r,0,Math.PI*2);
ctx.fillStyle="#0b1320";
ctx.fill();

if(exact){ ctx.fillStyle="rgba(80,160,255,.25)"; ctx.fill(); }
else if(over){ ctx.fillStyle="rgba(255,80,80,.25)"; ctx.fill(); }

ctx.strokeStyle=isl.id===selectedIslandId?"rgba(160,200,255,.9)":"rgba(255,255,255,.35)";
ctx.lineWidth=3;
ctx.stroke();

ctx.fillStyle="#fff";
ctx.font=`bold ${Math.floor(r*0.9)}px sans-serif`;
ctx.textAlign="center";
ctx.textBaseline="middle";
ctx.fillText(isl.need,cx,cy);
}
}

// ---------- Generate ----------
function generatePuzzle(diffKey){
const d=DIFF[diffKey];
currentDiffKey=diffKey;
N=d.grid;
resizeCanvas();

for(let attempt=0;attempt<200;attempt++){
islands=[];
solutionEdges=new Map();
edges=new Map();

const target=randInt(d.islands[0],d.islands[1]);
const minDist=N<=10?1:2;
let g=0;

while(islands.length<target&&g++<target*300){
const x=randInt(0,N-1), y=randInt(0,N-1);
if(islands.some(i=>Math.abs(i.x-x)+Math.abs(i.y-y)<minDist)) continue;
islands.push({id:islands.length,x,y,need:0});
}

if(islands.length<target-2) continue;

computeNeighbors();
densifyByCrossIntersections(Math.floor(N),minDist);
islands.forEach((i,idx)=>i.id=idx);
computeNeighbors();

if(!buildSolution(d)) continue;
buildNeeds();
buildAllowedEdges();

selectedIslandId=null;
showingAnswer=false;
if(btnShow) btnShow.textContent="Show Answer";
updateUI("퍼즐 생성 완료");
draw();
return;
}
updateUI("퍼즐 생성 실패");
}

// ---------- UI / Events ----------
function updateUI(msg){
diffText.textContent=DIFF[currentDiffKey].label;
statusText.textContent=msg;
}

canvas.addEventListener("click",e=>{
if(showingAnswer) return;
const r=canvas.getBoundingClientRect();
const mx=(e.clientX-r.left)*(canvas.width/r.width);
const my=(e.clientY-r.top)*(canvas.height/r.height);

for(const isl of islands){
const {cx,cy}=gridToPx(isl.x,isl.y);
if((mx-cx)**2+(my-cy)**2<400){
if(selectedIslandId==null){ selectedIslandId=isl.id; draw(); return; }
if(selectedIslandId===isl.id){ selectedIslandId=null; draw(); return; }

const n=neighbors.get(selectedIslandId);
if(!n||![n.up,n.down,n.left,n.right].includes(isl.id)){
selectedIslandId=isl.id; draw(); return;
}

const k=keyAB(selectedIslandId,isl.id);
const cur=edges.get(k)||0;
const next=(cur+1)%3;
if(next>cur&&wouldCrossWithMap(edges,selectedIslandId,isl.id)) return;
edges.set(k,next);
selectedIslandId=null;
draw();
return;
}
}
selectedIslandId=null;
draw();
});

btnNew.onclick=()=>generatePuzzle(currentDiffKey);
btnReset.onclick=()=>{ for(const k of edges.keys()) edges.set(k,0); draw(); };
btnShow.onclick=()=>{
if(!showingAnswer){
savedEdgesBeforeAnswer=new Map(edges);
for(const k of edges.keys()) edges.set(k,0);
for(const [k,v] of solutionEdges) edges.set(k,v);
btnShow.textContent="Hide Answer";
showingAnswer=true;
}else{
edges=new Map(savedEdgesBeforeAnswer);
btnShow.textContent="Show Answer";
showingAnswer=false;
}
draw();
};

// ---------- Init ----------
generatePuzzle("easy");
