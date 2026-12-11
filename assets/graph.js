(function(){
"use strict";
var G=JSON.parse(document.getElementById("gdata").textContent);
var root=document.documentElement,cv=document.getElementById("cv"),ctx=cv.getContext("2d");
var S={en:{title:"Concept Graph",meta:"{n} concepts · {x} cross-map links",ph:"Search concepts…",all:"All maps",cross:"Links",crossOn:"Hide cross-map links",crossOff:"Show cross-map links",
  back:"Back to all maps",lang:"Türkçeye geç",light:"Switch to light mode",dark:"Switch to dark mode",zin:"Zoom in",zout:"Zoom out",fit:"Show everything",
  hint:"Drag to move, scroll or pinch to zoom, tap a dot for details",kMap:"Map",kMod:"Module",kCon:"Concept",open:"Open in map",modules:"Modules",concepts:"Concepts in this module",
  same:"Same module",cl:"Linked on other maps",parent:"Part of",close:"Close",none:"No match",hits:"{n} found",learned:"Marked as learned",sel:"Selected: {t}",canvas:"Graph of {n} concepts from {m} maps. Use the search box to find and select a concept."},
  tr:{title:"Kavram Grafiği",meta:"{n} kavram · {x} haritalar arası bağ",ph:"Kavram ara…",all:"Tüm haritalar",cross:"Bağlar",crossOn:"Haritalar arası bağları gizle",crossOff:"Haritalar arası bağları göster",
  back:"Tüm haritalara dön",lang:"Switch to English",light:"Açık moda geç",dark:"Koyu moda geç",zin:"Yakınlaştır",zout:"Uzaklaştır",fit:"Hepsini göster",
  hint:"Sürükleyerek gez, kaydırarak ya da iki parmakla yakınlaştır, ayrıntı için bir noktaya dokun",kMap:"Harita",kMod:"Modül",kCon:"Kavram",open:"Haritada aç",modules:"Modüller",concepts:"Bu modüldeki kavramlar",
  same:"Aynı modül",cl:"Diğer haritalarda bağlantılı",parent:"Bağlı olduğu",close:"Kapat",none:"Eşleşme yok",hits:"{n} sonuç",learned:"Öğrenildi olarak işaretli",sel:"Seçildi: {t}",canvas:"{m} haritadan {n} kavramın grafiği. Bir kavramı bulup seçmek için arama kutusunu kullan."}};
function L(){return root.getAttribute("data-lang")==="tr"?"tr":"en"}
function li(){return L()==="tr"?1:0}
function fmt(s,o){return s.replace(/\{(\w+)\}/g,function(_,k){return o[k]})}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function norm(s){return (s||"").replace(/İ/g,"i").replace(/I/g,"i").toLowerCase().replace(/ı/g,"i").normalize("NFD").replace(/[̀-ͯ]/g,"")}
/* ---- build nodes ---- */
var N=[],adjH=[],adjX=[],E=[],X=[];
function hexA(h,a){var n=parseInt(h.slice(1),16);return "rgba("+(n>>16&255)+","+(n>>8&255)+","+(n&255)+","+a+")"}
var learned=G.maps.map(function(m){var s={};try{(JSON.parse(localStorage.getItem("conceptmap:learned:"+m.id)||"[]")||[]).forEach(function(k){s[k]=1})}catch(e){}return s});
G.maps.forEach(function(m,mi){N.push({k:0,mi:mi,x:m.x,y:m.y,r:24,t:m.t,c:m.c,R:m.r,mods:[]})});
var modBase=N.length;
G.mods.forEach(function(d,i){var n={k:1,mi:d[0],tag:d[1],t:[d[2],d[3]],d:[d[4],d[5]],x:d[6],y:d[7],r:8,c:G.maps[d[0]].c,kids:[],mIdx:N[d[0]].mods.length};N.push(n);N[d[0]].mods.push(N.length-1)});
var conBase=N.length;
G.cons.forEach(function(d){var p=modBase+d[1],n={k:2,mi:d[0],p:p,j:d[2],t:[d[3],d[4]],d:[d[5],d[6]],x:d[7],y:d[8],r:4.2,c:G.maps[d[0]].c};n.i=N[p].mIdx;n.L=!!learned[d[0]][n.i+"-"+n.j];N.push(n);N[p].kids.push(N.length-1)});
N.forEach(function(){adjH.push([]);adjX.push([])});
N.forEach(function(n,id){if(n.k===1){E.push([modBase-modBase+n.mi,id]);adjH[n.mi].push(id);adjH[id].push(n.mi)}else if(n.k===2){E.push([n.p,id]);adjH[n.p].push(id);adjH[id].push(n.p)}});
G.x.forEach(function(p){var a=conBase+p[0],b=conBase+p[1];X.push([a,b]);adjX[a].push(b);adjX[b].push(a)});
N.forEach(function(n){n.s=[norm(n.t[0]+" "+n.t[1]),norm((n.d?n.d[0]+" "+n.d[1]:""))]});
/* ---- view ---- */
var W=0,H=0,dpr=1,v={x:0,y:0,k:.3},want=null,showX=true,sel=-1,hov=-1,flt=-1,hits=null,hitList=[],hitPos=-1,dirty=true;
var RM=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
var col={};
function readCol(){var cs=getComputedStyle(root);["--bg","--text","--text-dim","--text-faint","--link","--panel","--border"].forEach(function(k){col[k]=cs.getPropertyValue(k).trim()});col.light=root.getAttribute("data-mode")==="light";dirty=true}
function resize(){dpr=Math.min(2,window.devicePixelRatio||1);W=cv.clientWidth||window.innerWidth;H=cv.clientHeight||window.innerHeight;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);dirty=true}
function bounds(ids){var a=1e9,b=1e9,c=-1e9,d=-1e9;ids.forEach(function(i){var n=N[i],r=n.k===0?n.R:30;a=Math.min(a,n.x-r);b=Math.min(b,n.y-r);c=Math.max(c,n.x+r);d=Math.max(d,n.y+r)});return[a,b,c,d]}
function topPad(){return W<=720?150:70}
function fitTo(bb,anim,maxK){var pt=topPad(),pr=document.getElementById("pnl").classList.contains("on")&&W>720?380:20,pb=W<=720&&sel>=0?H*0.5:20;
  var w=Math.max(1,W-20-pr),h=Math.max(1,H-pt-pb),k=Math.min(w/(bb[2]-bb[0]),h/(bb[3]-bb[1]),maxK||2.6);
  var t={k:k,x:(bb[0]+bb[2])/2-(20+w/2-W/2)/k,y:(bb[1]+bb[3])/2-(pt+h/2-H/2)/k};go(t,anim)}
function go(t,anim){if(!anim||RM){v=t;want=null;dirty=true}else{want={f:{x:v.x,y:v.y,k:v.k},t:t,s:performance.now()}};kick()}
function all(){var a=[];for(var i=0;i<modBase;i++)a.push(i);return a}
function fitAll(anim){fitTo(bounds(all()),anim)}
function toS(x,y){return[(x-v.x)*v.k+W/2,(y-v.y)*v.k+H/2]}
function toW(sx,sy){return[(sx-W/2)/v.k+v.x,(sy-H/2)/v.k+v.y]}
function zoomAt(f,sx,sy){var w=toW(sx,sy),k=Math.max(.06,Math.min(8,v.k*f));v.k=k;v.x=w[0]-(sx-W/2)/k;v.y=w[1]-(sy-H/2)/k;want=null;dirty=true;kick()}
/* ---- focus sets ---- */
var focus=null,nbr=null;
function neighbours(id){var n=N[id],s={};s[id]=1;
  if(n.k===0)n.mods.forEach(function(m){s[m]=1});
  else if(n.k===1){s[n.mi]=1;n.kids.forEach(function(c){s[c]=1})}
  else{s[n.p]=1;s[n.mi]=1;N[n.p].kids.forEach(function(c){s[c]=1});adjX[id].forEach(function(c){s[c]=1;s[N[c].mi]=1})}
  return s}
function recompute(){
  if(sel>=0){focus=neighbours(sel)}
  else if(hits){focus={};hits.forEach(function(h){focus[h]=1})}
  else if(flt>=0){focus={};N.forEach(function(n,id){if(n.mi===flt)focus[id]=1})}
  else focus=null;
  dirty=true;kick()}
/* ---- drawing ---- */
var raf=0;
function kick(){if(!raf)raf=requestAnimationFrame(frame)}
function ease(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}
function frame(now){raf=0;
  if(want){var t=Math.min(1,(now-want.s)/420),e=ease(t),f=want.f,g=want.t;
    var lk=Math.log(f.k)+(Math.log(g.k)-Math.log(f.k))*e;v={k:Math.exp(lk),x:f.x+(g.x-f.x)*e,y:f.y+(g.y-f.y)*e};dirty=true;if(t>=1)want=null;else kick()}
  if(dirty){dirty=false;draw()}}
function inF(id){return !focus||focus[id]}
function draw(){
  var k=v.k,l=li();
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=col["--bg"];ctx.fillRect(0,0,W,H);
  ctx.setTransform(dpr*k,0,0,dpr*k,dpr*(W/2-v.x*k),dpr*(H/2-v.y*k));
  var vw=toW(0,0),vw2=toW(W,H);
  function vis(n,pad){return n.x+pad>vw[0]&&n.x-pad<vw2[0]&&n.y+pad>vw[1]&&n.y-pad<vw2[1]}
  var dimA=col.light?.09:.11;
  /* cluster halos */
  for(var i=0;i<modBase;i++){var m=N[i];if(!vis(m,m.R))continue;ctx.globalAlpha=inF(i)?1:.35;ctx.beginPath();ctx.arc(m.x,m.y,m.R-18,0,6.2832);ctx.fillStyle=hexA(m.c,col.light?.06:.045);ctx.fill();ctx.lineWidth=1/k;ctx.strokeStyle=hexA(m.c,col.light?.22:.16);ctx.stroke()}
  ctx.globalAlpha=1;
  /* hierarchy edges */
  ctx.lineWidth=Math.max(.6,1.1/k);
  E.forEach(function(e){var a=N[e[0]],b=N[e[1]];if(!vis(a,a.k===0?a.R:80))return;var f=inF(e[0])&&inF(e[1]);
    ctx.globalAlpha=f?(focus?.9:.5):dimA;ctx.strokeStyle=hexA(b.c,.7);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()});
  /* cross edges */
  if(showX){X.forEach(function(e){var a=N[e[0]],b=N[e[1]],f=inF(e[0])&&inF(e[1]);var hot=sel>=0&&(e[0]===sel||e[1]===sel);
    if(focus&&!f&&!hot){ctx.globalAlpha=col.light?.05:.06}else ctx.globalAlpha=hot?.95:(focus?.7:(col.light?.32:.28));
    var mx=(a.x+b.x)/2,my=(a.y+b.y)/2,dx=b.x-a.x,dy=b.y-a.y;var cx=mx-dy*.18,cy=my+dx*.18;
    ctx.lineWidth=hot?2.2/k:Math.max(.5,1/k);ctx.strokeStyle=col["--link"];ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.quadraticCurveTo(cx,cy,b.x,b.y);ctx.stroke()})}
  /* nodes */
  for(var id=N.length-1;id>=0;id--){var n=N[id];if(!vis(n,n.r+4))continue;var f=inF(id);ctx.globalAlpha=f?1:(col.light?.18:.2);
    var r=n.k===2?Math.max(n.r,2.2/k):n.r;ctx.beginPath();ctx.arc(n.x,n.y,r,0,6.2832);
    if(n.k===2){ctx.fillStyle=n.L?n.c:col["--bg"];ctx.fill();ctx.lineWidth=Math.max(1.4,1.6/k);ctx.strokeStyle=n.c;ctx.stroke()}
    else{ctx.fillStyle=n.k===0?hexA(n.c,col.light?.22:.25):n.c;ctx.fill();if(n.k===0){ctx.lineWidth=2/k;ctx.strokeStyle=n.c;ctx.stroke()}}
    if(id===sel||id===hov){ctx.globalAlpha=1;ctx.beginPath();ctx.arc(n.x,n.y,r+(id===sel?5:3.5)/k+2,0,6.2832);ctx.lineWidth=2/k;ctx.strokeStyle=id===sel?col["--text"]:col["--text-dim"];ctx.stroke()}
    if(hits&&hits.indexOf(id)>=0&&id!==sel){ctx.globalAlpha=1;ctx.beginPath();ctx.arc(n.x,n.y,r+3/k+1.5,0,6.2832);ctx.lineWidth=1.6/k;ctx.strokeStyle=col["--link"];ctx.stroke()}}
  ctx.globalAlpha=1;
  /* labels in screen space */
  ctx.setTransform(dpr,0,0,dpr,0,0);
  var boxes=[];
  function free(x,y,w,h){for(var i=0;i<boxes.length;i++){var b=boxes[i];if(x<b[0]+b[2]&&x+w>b[0]&&y<b[1]+b[3]&&y+h>b[1])return false}boxes.push([x,y,w,h]);return true}
  function label(id,size,weight,force,color){var n=N[id],p=toS(n.x,n.y);if(p[0]<-200||p[0]>W+200||p[1]<-40||p[1]>H+40)return;
    var t=n.t[l];if(t.length>42)t=t.slice(0,40)+"…";ctx.font=weight+" "+size+"px 'IBM Plex Sans',system-ui,sans-serif";var w=ctx.measureText(t).width,rr=(n.k===2?Math.max(n.r,2.2/k):n.r)*k;
    var x=p[0]-w/2,y=p[1]+rr+4;if(n.k===0)y=p[1]+rr+6;
    if(!free(x-3,y-1,w+6,size+5)&&!force)return;
    ctx.globalAlpha=inF(id)?1:.3;ctx.lineJoin="round";ctx.lineWidth=3.5;ctx.strokeStyle=col["--bg"];ctx.textBaseline="top";ctx.strokeText(t,x,y);ctx.fillStyle=color||col["--text"];ctx.fillText(t,x,y)}
  var order=[];
  if(sel>=0)order.push([sel,14,"600",1]);
  if(focus){Object.keys(focus).forEach(function(s){s=+s;if(s!==sel&&(sel>=0||hits))order.push([s,N[s].k===0?13:12,N[s].k===0?"600":"500",0])})}
  for(var i2=0;i2<modBase;i2++)order.push([i2,k<.18?12:14,"600",0]);
  if(k>.42)for(var j=modBase;j<conBase;j++)order.push([j,11.5,"500",0]);
  if(k>1.15)for(var c=conBase;c<N.length;c++)order.push([c,11,"400",0]);
  var done={};
  order.forEach(function(o){if(done[o[0]])return;done[o[0]]=1;var n=N[o[0]];label(o[0],o[1],o[2],o[3],n.k===2&&!o[3]?col["--text-dim"]:null)});
  /* emoji on map nodes */
  ctx.globalAlpha=1;ctx.textBaseline="middle";ctx.textAlign="center";
  for(var e2=0;e2<modBase;e2++){var m2=N[e2],p2=toS(m2.x,m2.y);if(p2[0]<-40||p2[0]>W+40||p2[1]<-40||p2[1]>H+40)continue;var fs=Math.max(9,Math.min(28,m2.r*k*1.15));ctx.globalAlpha=inF(e2)?1:.35;ctx.font=fs+"px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";ctx.fillText(G.maps[e2].e,p2[0],p2[1]+1)}
  ctx.textAlign="left";ctx.globalAlpha=1;
}
/* ---- hit test ---- */
function pick(sx,sy){var w=toW(sx,sy),best=-1,bd=1e9;for(var i=0;i<N.length;i++){var n=N[i];var r=Math.max(n.k===2?Math.max(n.r,2.2/v.k):n.r,(n.k===2?11:14)/v.k);var d=Math.hypot(n.x-w[0],n.y-w[1]);if(d<r&&d<bd){bd=d;best=i}}return best}
/* ---- pointer ---- */
var ptrs={},drag=null,pinch=null;
cv.addEventListener("pointerdown",function(e){cv.setPointerCapture(e.pointerId);ptrs[e.pointerId]=[e.clientX,e.clientY];var ids=Object.keys(ptrs);
  if(ids.length===1)drag={x:e.clientX,y:e.clientY,vx:v.x,vy:v.y,moved:false,t:Date.now()};
  else if(ids.length===2){var a=ptrs[ids[0]],b=ptrs[ids[1]];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),k:v.k,cx:(a[0]+b[0])/2,cy:(a[1]+b[1])/2,w:toW((a[0]+b[0])/2,(a[1]+b[1])/2)};drag=null}
  want=null;hideHint()});
cv.addEventListener("pointermove",function(e){if(ptrs[e.pointerId])ptrs[e.pointerId]=[e.clientX,e.clientY];
  if(pinch){var ids=Object.keys(ptrs);if(ids.length<2)return;var a=ptrs[ids[0]],b=ptrs[ids[1]],d=Math.hypot(a[0]-b[0],a[1]-b[1]),cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2;
    var k=Math.max(.06,Math.min(8,pinch.k*d/pinch.d));v.k=k;v.x=pinch.w[0]-(cx-W/2)/k;v.y=pinch.w[1]-(cy-H/2)/k;dirty=true;kick();return}
  if(drag){var dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)>6){drag.moved=true;cv.classList.add("drag")}
    if(drag.moved){v.x=drag.vx-dx/v.k;v.y=drag.vy-dy/v.k;dirty=true;kick()}return}
  if(e.pointerType==="mouse"){var h=pick(e.clientX,e.clientY);if(h!==hov){hov=h;cv.classList.toggle("hov",h>=0);dirty=true;kick()}}});
function up(e){var wasTap=drag&&!drag.moved&&!pinch;delete ptrs[e.pointerId];cv.classList.remove("drag");
  if(Object.keys(ptrs).length<2)pinch=null;
  if(wasTap){var h=pick(e.clientX,e.clientY);select(h,h>=0&&false)}
  drag=null}
cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",function(e){delete ptrs[e.pointerId];drag=null;pinch=null;cv.classList.remove("drag")});
cv.addEventListener("pointerleave",function(){if(hov>=0){hov=-1;cv.classList.remove("hov");dirty=true;kick()}});
cv.addEventListener("wheel",function(e){e.preventDefault();var dy=e.deltaMode===1?e.deltaY*16:e.deltaY;zoomAt(Math.exp(-dy*.0016),e.clientX,e.clientY);hideHint()},{passive:false});
cv.addEventListener("dblclick",function(e){zoomAt(1.8,e.clientX,e.clientY)});
/* ---- selection + panel ---- */
var pnl=document.getElementById("pnl");
function nbBtn(id,cls){var n=N[id],m=G.maps[n.mi],l=li();var sub=n.k===2&&n.mi!==(sel>=0?N[sel].mi:-1)?m.e+" "+m.t[l]:(n.k===1?n.tag:"");
  return '<button class="nb'+(cls?" "+cls:"")+'" type="button" data-id="'+id+'" style="--c:'+n.c+'"><i aria-hidden="true"></i><span>'+esc(n.t[l])+'</span>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</button>'}
function panel(){var s=S[L()],l=li();if(sel<0){pnl.classList.remove("on");pnl.innerHTML="";return}
  var n=N[sel],m=G.maps[n.mi],h="";
  h+='<button class="btn x" type="button" id="pclose" aria-label="'+esc(s.close)+'" title="'+esc(s.close)+'"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
  h+='<button class="chip" type="button" id="pmap" style="--c:'+m.c+'"><span class="emo" aria-hidden="true">'+m.e+'</span><span>'+esc(m.t[l])+'</span></button>';
  h+='<div class="kind">'+esc(n.k===0?s.kMap:n.k===1?s.kMod+" "+n.tag:s.kCon)+'</div><h2>'+esc(n.t[l])+'</h2>';
  if(n.k===2)h+='<p class="mod">'+esc(N[n.p].tag+" · "+N[n.p].t[l])+'</p>';
  if(n.d)h+='<p class="d">'+esc(n.d[l])+'</p>';
  if(n.k===2&&n.L)h+='<div class="learned"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>'+esc(s.learned)+'</div>';
  var href=m.u+(n.k===2?"#k"+n.i+"-"+n.j:"");
  h+='<a class="btn open" href="'+esc(href)+'" target="_top" style="--c:'+m.c+'"><svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/></svg>'+esc(s.open)+'</a>';
  if(n.k===0){h+='<h3>'+esc(s.modules)+'</h3>'+n.mods.map(function(x){return nbBtn(x)}).join("")}
  else if(n.k===1){h+='<h3>'+esc(s.concepts)+'</h3>'+n.kids.map(function(x){return nbBtn(x)}).join("")}
  else{if(adjX[sel].length)h+='<h3>'+esc(s.cl)+'</h3>'+adjX[sel].map(function(x){return nbBtn(x,"x2")}).join("");
    var sib=N[n.p].kids.filter(function(x){return x!==sel});if(sib.length)h+='<h3>'+esc(s.same)+'</h3>'+sib.map(function(x){return nbBtn(x)}).join("")}
  pnl.innerHTML=h;pnl.classList.add("on");pnl.scrollTop=0}
pnl.addEventListener("click",function(e){var b=e.target.closest("[data-id]");if(b){select(+b.getAttribute("data-id"),true);return}
  if(e.target.closest("#pclose")){select(-1);return}
  if(e.target.closest("#pmap")){var mi=N[sel].mi;sel=-1;panel();setFlt(mi,true)}});
function select(id,fly){sel=id;panel();recompute();
  if(id>=0){document.getElementById("srs").textContent=fmt(S[L()].sel,{t:N[id].t[li()]});
    if(fly){var n=N[id],ids=Object.keys(neighbours(id)).map(Number).filter(function(x){return N[x].k!==0||x===id});
      var bb=n.k===0?bounds([id]):bounds(ids.length>40?[id]:ids);if(n.k!==0){bb=[bb[0]-30,bb[1]-30,bb[2]+30,bb[3]+30]}fitTo(bb,true,n.k===2?2.4:1.6)}
    else if(W<=720){var p=toS(N[id].x,N[id].y);if(p[1]>H*.45){go({k:v.k,x:v.x,y:N[id].y-(H*.25-H/2)/v.k},true)}}}}
/* ---- search ---- */
var q=document.getElementById("q"),res=document.getElementById("res"),cnt=document.getElementById("cnt");
function runSearch(){var t=norm(q.value.trim()),s=S[L()],l=li();
  if(t.length<2){hits=null;hitList=[];cnt.textContent="";res.classList.remove("on");res.innerHTML="";recompute();return}
  var toks=t.split(/\s+/),sc=[];
  N.forEach(function(n,id){var p=0;for(var i=0;i<toks.length;i++){var a=n.s[0].indexOf(toks[i]);if(a>=0)p+=a===0?6:4;else if(n.s[1].indexOf(toks[i])>=0)p+=1;else return}if(flt>=0&&n.mi!==flt)p-=.5;sc.push([p+(n.k===2?0:.5),id])});
  sc.sort(function(a,b){return b[0]-a[0]});hitList=sc.map(function(x){return x[1]});hits=hitList.slice(0,400);hitPos=-1;
  cnt.textContent=hitList.length?fmt(s.hits,{n:hitList.length}):s.none;
  res.innerHTML=hitList.length?hitList.slice(0,12).map(function(id,ix){var n=N[id],m=G.maps[n.mi];var sub=m.t[l]+(n.k===2?" · "+N[n.p].t[l]:n.k===1?" · "+n.tag:"");
    return '<button type="button" role="option" data-id="'+id+'" id="r'+ix+'"><span class="emo" aria-hidden="true">'+m.e+'</span><span><b>'+esc(n.t[l])+'</b><small>'+esc(sub)+'</small></span></button>'}).join(""):'<div class="none">'+esc(s.none)+'</div>';
  res.classList.add("on");recompute()}
q.addEventListener("input",runSearch);
q.addEventListener("focus",function(){if(q.value.trim().length>=2)res.classList.add("on")});
q.addEventListener("keydown",function(e){if(e.key==="Escape"){q.value="";runSearch();q.blur()}
  else if(e.key==="ArrowDown"){var b=res.querySelector("button");if(b){e.preventDefault();b.focus()}}
  else if(e.key==="Enter"&&hitList.length){e.preventDefault();hitPos=(hitPos+1)%hitList.length;res.classList.remove("on");select(hitList[hitPos],true)}});
res.addEventListener("click",function(e){var b=e.target.closest("[data-id]");if(!b)return;res.classList.remove("on");select(+b.getAttribute("data-id"),true)});
res.addEventListener("keydown",function(e){var a=document.activeElement;if(e.key==="ArrowDown"&&a.nextElementSibling){e.preventDefault();a.nextElementSibling.focus()}else if(e.key==="ArrowUp"){e.preventDefault();(a.previousElementSibling||q).focus()}else if(e.key==="Escape"){q.focus();res.classList.remove("on")}});
document.addEventListener("pointerdown",function(e){if(!e.target.closest(".srch"))res.classList.remove("on")});
/* ---- filter ---- */
var fs=document.getElementById("flt");
function fillFlt(){var s=S[L()],l=li(),c=fs.value;fs.innerHTML='<option value="-1">'+esc(s.all)+'</option>'+G.maps.map(function(m,i){return '<option value="'+i+'">'+m.e+" "+esc(m.t[l])+'</option>'}).join("");fs.value=String(flt);fs.setAttribute("aria-label",s.all)}
function setFlt(i,fly){flt=i;fs.value=String(i);if(q.value.trim().length>=2)runSearch();else recompute();
  if(fly){if(i>=0)fitTo(bounds([i]),true,1.2);else fitAll(true)}}
fs.addEventListener("change",function(){sel=-1;panel();setFlt(+fs.value,true)});
/* ---- buttons ---- */
var xBtn=document.getElementById("xBtn");
xBtn.addEventListener("click",function(){showX=!showX;xBtn.setAttribute("aria-pressed",String(showX));labels();dirty=true;kick()});
document.getElementById("zin").addEventListener("click",function(){zoomAt(1.5,W/2,H/2)});
document.getElementById("zout").addEventListener("click",function(){zoomAt(1/1.5,W/2,H/2)});
document.getElementById("zfit").addEventListener("click",function(){if(flt>=0)fitTo(bounds([flt]),true,1.2);else fitAll(true)});
document.addEventListener("keydown",function(e){var tg=e.target.tagName;if(tg==="INPUT"||tg==="SELECT")return;
  if(e.key==="/"){e.preventDefault();q.focus()}else if(e.key==="Escape"){if(sel>=0)select(-1)}else if(e.key==="+"||e.key==="="){zoomAt(1.4,W/2,H/2)}else if(e.key==="-"){zoomAt(1/1.4,W/2,H/2)}
  else if(e.key.indexOf("Arrow")===0&&!e.target.closest(".res,.pnl")){var d=80/v.k;if(e.key==="ArrowLeft")v.x-=d;if(e.key==="ArrowRight")v.x+=d;if(e.key==="ArrowUp")v.y-=d;if(e.key==="ArrowDown")v.y+=d;dirty=true;kick()}});
var lb=document.getElementById("langBtn"),mb=document.getElementById("modeBtn");
function save(k,val){try{localStorage.setItem(k,val)}catch(e){}}
lb.addEventListener("click",function(){var n=L()==="tr"?"en":"tr";root.setAttribute("data-lang",n);save("conceptmap:lang",n);labels()});
mb.addEventListener("click",function(){var n=root.getAttribute("data-mode")==="light"?"dark":"light";root.setAttribute("data-mode",n);save("conceptmap:mode",n);readCol();labels()});
var hint=document.getElementById("hint"),hintT=0;
function hideHint(){hint.classList.add("off")}
function labels(){var s=S[L()],l=L();root.lang=l;document.title=s.title;
  document.querySelectorAll("[data-en]").forEach(function(el){el.textContent=el.getAttribute("data-"+l)});
  lb.querySelectorAll("span").forEach(function(sp){sp.classList.toggle("on",sp.getAttribute("data-l")===l)});
  function lab(el,t){el.setAttribute("aria-label",t);el.title=t}
  lab(lb,s.lang);lab(mb,root.getAttribute("data-mode")==="light"?s.dark:s.light);lab(document.getElementById("back"),s.back);
  lab(document.getElementById("zin"),s.zin);lab(document.getElementById("zout"),s.zout);lab(document.getElementById("zfit"),s.fit);
  lab(xBtn,showX?s.crossOn:s.crossOff);document.getElementById("xLbl").textContent=s.cross;
  q.placeholder=s.ph;q.setAttribute("aria-label",s.ph);hint.textContent=s.hint;
  document.getElementById("meta").textContent=fmt(s.meta,{n:G.cons.length,x:G.x.length});
  cv.setAttribute("aria-label",fmt(s.canvas,{n:G.cons.length,m:G.maps.length}));
  fillFlt();if(q.value.trim().length>=2)runSearch();panel();dirty=true;kick()}
window.addEventListener("resize",function(){resize();kick()});
readCol();resize();labels();fitAll(false);
hintT=setTimeout(hideHint,6000);
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){dirty=true;kick()});
window.__graph={N:N,v:function(){return v},select:select,setFlt:setFlt,pick:pick,toS:toS,focus:function(){return focus}};
})();
