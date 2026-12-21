"use strict";
const $ = id => document.getElementById(id);

const FN = {
  triangle: {
    name:"Triangle",
    params:[{k:"ax",label:"half-width aₓ",min:.3,max:3,step:.05,val:1},{k:"ay",label:"height a_y",min:.3,max:2,step:.05,val:1}],
    f:(p,x)=>Math.abs(x)<=p.ax?p.ay-(p.ay/p.ax)*Math.abs(x):0,
    support:p=>[-p.ax,p.ax],
    formula:(p,nm)=>`${nm} = a_y − (a_y∕aₓ)·|x|,&nbsp; |x| ≤ aₓ`
  },
  square: {
    name:"Square",
    params:[{k:"ax",label:"half-width aₓ",min:.2,max:3,step:.05,val:.5},{k:"ay",label:"height a_y",min:.3,max:2,step:.05,val:1}],
    f:(p,x)=>Math.abs(x)<=p.ax?p.ay:0,
    support:p=>[-p.ax,p.ax],
    formula:(p,nm)=>`${nm} = a_y,&nbsp; |x| ≤ aₓ&nbsp; (else 0)`
  },
  gaussian: {
    name:"Gaussian",
    params:[{k:"a",label:"width a",min:.15,max:1.5,step:.05,val:.4}],
    f:(p,x)=>Math.exp(-x*x/(p.a*p.a))/(p.a*Math.sqrt(Math.PI)),
    support:p=>[-5*p.a,5*p.a],
    formula:(p,nm)=>`${nm} = e^(−x²∕a²) ∕ (a·√π)`
  },
  sawtooth: {
    name:"Sawtooth (ramp)",
    params:[{k:"bx",label:"start x",min:-2,max:2,step:.1,val:0},{k:"by",label:"start y",min:-1.5,max:2,step:.1,val:0},{k:"bx2",label:"end x",min:-2,max:3,step:.1,val:1},{k:"by2",label:"end y",min:-1.5,max:2,step:.1,val:1}],
    f:(p,x)=>{
      const a=Math.min(p.bx,p.bx2),b=Math.max(p.bx,p.bx2);
      if(x<a||x>b||p.bx2===p.bx)return 0;
      return (p.by2-p.by)/(p.bx2-p.bx)*(x-p.bx)+p.by;
    },
    support:p=>[Math.min(p.bx,p.bx2),Math.max(p.bx,p.bx2)],
    formula:(p,nm)=>`${nm} = ramp from (bₓ,b_y) to (bₓ′,b_y′)`
  }
};

let fKind="triangle",gKind="square";
const fp={},gp={};
let t=0,tMin=-4,tMax=4,conv=null;
let plotXMin=-5,plotXMax=5,yLo=-.2,yHi=1.2;
let raf=null,lastTs=0,animSpeed=.55;

function initParams(){for(const p of FN[fKind].params)fp[p.k]=p.val;for(const p of FN[gKind].params)gp[p.k]=p.val}
const fval=x=>FN[fKind].f(fp,x),gval=x=>FN[gKind].f(gp,x);

function precompute(){
  const [fm,fM]=FN[fKind].support(fp),[gm,gM]=FN[gKind].support(gp);
  const span=Math.max(.001,fM-fm),steps=Math.min(2000,Math.max(400,Math.round(span/.01))),dx=span/steps;
  const m=Math.max(.4,.12*(fM-fm+(gM-gm)));tMin=fm+gm-m;tMax=fM+gM+m;
  const N=600,ts=new Float32Array(N),cs=new Float32Array(N);
  let prodHi=0,prodLo=0;
  for(let i=0;i<N;i++){
    const tt=tMin+(i/(N-1))*(tMax-tMin);let s=0;
    for(let j=0;j<=steps;j++){const x=fm+j*dx,pr=fval(x)*gval(tt-x);s+=pr;if(pr>prodHi)prodHi=pr;if(pr<prodLo)prodLo=pr}
    ts[i]=tt;cs[i]=s*dx;
  }
  conv={ts,cs};
  plotXMin=Math.min(fm-(gM-gm),tMin)-.3;plotXMax=Math.max(fM+(gM-gm),tMax)+.3;
  let hi=0,lo=0;const scan=v=>{if(v>hi)hi=v;if(v<lo)lo=v};
  for(let x=plotXMin;x<=plotXMax;x+=(plotXMax-plotXMin)/400){scan(fval(x));scan(gval(x))}
  for(let i=0;i<N;i++)scan(cs[i]);scan(prodHi);scan(prodLo);
  const pad=.12*Math.max(.000001,hi-lo);yHi=hi+pad;yLo=Math.min(0,lo)-pad;
}
function cAt(tt){
  if(!conv)return 0;
  const {ts,cs}=conv,N=ts.length;if(tt<=ts[0])return cs[0];if(tt>=ts[N-1])return cs[N-1];
  const f=(tt-tMin)/(tMax-tMin)*(N-1),i=Math.floor(f),fr=f-i;return cs[i]*(1-fr)+cs[i+1]*fr;
}

function fit(cv){
  const dpr=window.devicePixelRatio||1,w=cv.clientWidth||cv.parentElement.clientWidth,h=cv.clientHeight||parseInt(cv.getAttribute("height"))||180,W=Math.round(w*dpr),H=Math.round(h*dpr);
  if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
  const g=cv.getContext("2d");g.setTransform(dpr,0,0,dpr,0,0);return{g,w,h};
}
function step5(range){const raw=range/8,p=Math.pow(10,Math.floor(Math.log10(raw))),f=raw/p,m=f<1.5?1:f<3?2:f<7?5:10;return m*p}
const frame=(g,w,h)=>({x0:42,y0:12,w:w-54,h:h-30});
function fmt(v){const a=Math.abs(v);return (a<1?v.toFixed(1):(Math.round(v*10)/10)+"").replace("-","−")}
function axes(g,R,xR,yR){
  const X=x=>R.x0+(x-xR[0])/(xR[1]-xR[0])*R.w,Y=y=>R.y0+R.h-(y-yR[0])/(yR[1]-yR[0])*R.h;
  const xs=step5(xR[1]-xR[0]),ys=step5(yR[1]-yR[0]);
  g.font='10px DM Mono, monospace';g.textBaseline='middle';g.lineWidth=1;
  for(let x=Math.ceil(xR[0]/xs)*xs;x<=xR[1];x+=xs){const px=X(x);g.strokeStyle='#2d2940';g.beginPath();g.moveTo(px,R.y0);g.lineTo(px,R.y0+R.h);g.stroke();if(Math.abs(x)>1e-9){g.fillStyle='#aaa3b8';g.textAlign='center';g.fillText(fmt(x),px,R.y0+R.h+10)}}
  for(let y=Math.ceil(yR[0]/ys)*ys;y<=yR[1];y+=ys){const py=Y(y);g.strokeStyle='#2d2940';g.beginPath();g.moveTo(R.x0,py);g.lineTo(R.x0+R.w,py);g.stroke();if(Math.abs(y)>1e-9){g.fillStyle='#aaa3b8';g.textAlign='right';g.fillText(fmt(y),R.x0-6,py)}}
  g.strokeStyle='#777087';g.beginPath();g.moveTo(R.x0,Y(0));g.lineTo(R.x0+R.w,Y(0));g.stroke();
  if(xR[0]<0&&xR[1]>0){g.beginPath();g.moveTo(X(0),R.y0+R.h);g.lineTo(X(0),R.y0);g.stroke()}
  return{X,Y};
}
function curve(g,R,xR,yR,fn,color,width){
  const X=x=>R.x0+(x-xR[0])/(xR[1]-xR[0])*R.w,Y=y=>R.y0+R.h-(y-yR[0])/(yR[1]-yR[0])*R.h;
  g.strokeStyle=color;g.lineWidth=width;g.lineJoin='round';g.beginPath();
  const N=Math.round(R.w);for(let i=0;i<=N;i++){const x=xR[0]+(i/N)*(xR[1]-xR[0]),y=Math.max(yR[0],Math.min(yR[1],fn(x)));i===0?g.moveTo(X(x),Y(y)):g.lineTo(X(x),Y(y))}
  g.stroke();
}
function fillArea(g,R,xR,yR,fn,color,alpha){
  const X=x=>R.x0+(x-xR[0])/(xR[1]-xR[0])*R.w,Y=y=>R.y0+R.h-(y-yR[0])/(yR[1]-yR[0])*R.h;
  g.beginPath();g.moveTo(X(xR[0]),Y(0));const N=Math.round(R.w);
  for(let i=0;i<=N;i++){const x=xR[0]+(i/N)*(xR[1]-xR[0]),y=Math.max(yR[0],Math.min(yR[1],fn(x)));g.lineTo(X(x),Y(y))}
  g.lineTo(X(xR[1]),Y(0));g.closePath();g.globalAlpha=alpha;g.fillStyle=color;g.fill();g.globalAlpha=1;
}
function drawPreview(id,kind,params,color){
  const cv=$(id),{g,w,h}=fit(cv);g.clearRect(0,0,w,h);
  const [sm,sM]=FN[kind].support(params),M=Math.max(Math.abs(sm),Math.abs(sM),.8)+.4,xR=[-M,M];
  let hi=0,lo=0;for(let x=xR[0];x<=xR[1];x+=(xR[1]-xR[0])/300){const v=FN[kind].f(params,x);if(v>hi)hi=v;if(v<lo)lo=v}
  const sp=Math.max(.000001,hi-lo),pad=.15*sp,yR=[Math.min(0,lo)-pad-.12*sp,hi+pad];
  const R=frame(g,w,h),{X,Y}=axes(g,R,xR,yR);curve(g,R,xR,yR,x=>FN[kind].f(params,x),color,2.5);
  g.fillStyle=color;[sm,sM].forEach(px=>{const py=FN[kind].f(params,px),pyc=Math.max(yR[0],Math.min(yR[1],py));g.beginPath();g.arc(X(px),Y(pyc),3.4,0,7);g.fill()});
}
function drawMain(){
  const cv=$("cvMain"),{g,w,h}=fit(cv);g.clearRect(0,0,w,h);
  const xR=[plotXMin,plotXMax],yR=[yLo,yHi],R=frame(g,w,h),{X,Y}=axes(g,R,xR,yR);
  fillArea(g,R,xR,yR,x=>fval(x)*gval(t-x),"#b05cff",.32);curve(g,R,xR,yR,x=>fval(x)*gval(t-x),"#c77cff",1.5);
  curve(g,R,xR,yR,x=>fval(x),"#ff5b5b",2.7);curve(g,R,xR,yR,x=>gval(t-x),"#6275ff",2.7);
  g.strokeStyle="#f4edff";g.lineWidth=3;g.lineJoin="round";g.beginPath();let started=false;
  for(let i=0;i<conv.ts.length;i++){if(conv.ts[i]>t+.000000001)break;const px=X(conv.ts[i]),py=Y(Math.max(yR[0],Math.min(yR[1],conv.cs[i])));started?g.lineTo(px,py):(g.moveTo(px,py),started=true)}g.stroke();
  g.strokeStyle="rgba(244,237,255,.55)";g.setLineDash([4,4]);g.beginPath();g.moveTo(X(t),R.y0);g.lineTo(X(t),R.y0+R.h);g.stroke();g.setLineDash([]);
  g.fillStyle="#dfff45";g.beginPath();g.arc(X(t),Y(Math.max(yR[0],Math.min(yR[1],cAt(t)))),5,0,7);g.fill();
}

function buildSelect(sel,kind){sel.innerHTML="";for(const key in FN){const o=document.createElement("option");o.value=key;o.textContent=FN[key].name;sel.appendChild(o)}sel.value=kind}
function buildParams(boxId,kind,params){
  const box=$(boxId);box.innerHTML="";
  for(const p of FN[kind].params){const row=document.createElement("div");row.className="param";row.innerHTML=`<label>${p.label}</label><input type="range" min="${p.min}" max="${p.max}" step="${p.step}" value="${params[p.k]}"><span class="val">${(+params[p.k]).toFixed(2)}</span>`;
    const r=row.querySelector("input"),v=row.querySelector(".val");r.addEventListener("input",e=>{params[p.k]=parseFloat(e.target.value);v.textContent=params[p.k].toFixed(2);recompute()});box.appendChild(row)}
}
function refresh(){ $("fFormula").innerHTML=FN[fKind].formula(fp,"f(x)");$("gFormula").innerHTML=FN[gKind].formula(gp,"g(x)") }
function setT(nt,fromSlider){t=Math.max(tMin,Math.min(tMax,nt));$("tVal").textContent="t = "+(t<0?"−":"")+Math.abs(t).toFixed(2);if(!fromSlider)$("tSlider").value=t;drawMain()}
function syncSlider(){const s=$("tSlider");s.min=tMin;s.max=tMax;s.step=(tMax-tMin)/600}
function stopAnim(){if(raf){cancelAnimationFrame(raf);raf=null}$("animateBtn").disabled=false;$("stopBtn").disabled=true}
function recompute(){stopAnim();precompute();refresh();drawPreview("cvF",fKind,fp,"#ff5b5b");drawPreview("cvG",gKind,gp,"#6275ff");syncSlider();t=tMin;setT(t)}
function tick(ts){if(!lastTs)lastTs=ts;const dt=(ts-lastTs)/1000,last=.55;lastTs=ts;const speed=(tMax-tMin)/6.5*animSpeed,nt=t+speed*dt;if(nt>=tMax){setT(tMax);stopAnim();return}setT(nt);raf=requestAnimationFrame(tick)}
function startAnim(){if(raf)return;if(t>=tMax-.000001)setT(tMin);lastTs=0;$("animateBtn").disabled=true;$("stopBtn").disabled=false;raf=requestAnimationFrame(tick)}
function resetAnim(){stopAnim();setT(tMin)}

function init(){
  initParams();buildSelect($("fSelect"),fKind);buildSelect($("gSelect"),gKind);buildParams("fParams",fKind,fp);buildParams("gParams",gKind,gp);
  $("fSelect").addEventListener("change",e=>{fKind=e.target.value;for(const p of FN[fKind].params)fp[p.k]=p.val;buildParams("fParams",fKind,fp);recompute()});
  $("gSelect").addEventListener("change",e=>{gKind=e.target.value;for(const p of FN[gKind].params)gp[p.k]=p.val;buildParams("gParams",gKind,gp);recompute()});
  $("tSlider").addEventListener("input",e=>{stopAnim();setT(parseFloat(e.target.value),true)});
  $("animateBtn").addEventListener("click",startAnim);$("stopBtn").addEventListener("click",stopAnim);$("resetBtn").addEventListener("click",resetAnim);
  $("speedSlider").addEventListener("input",e=>{animSpeed=parseFloat(e.target.value);$("speedVal").textContent=animSpeed.toFixed(2)+"×"});
  window.addEventListener("resize",()=>{if(conv){drawPreview("cvF",fKind,fp,"#ff5b5b");drawPreview("cvG",gKind,gp,"#6275ff");drawMain()}});
  recompute();setT(tMin);
}
document.addEventListener("DOMContentLoaded",init);
