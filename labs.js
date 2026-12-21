"use strict";
const $=id=>document.getElementById(id);
const labs={
  "listen-convolution":{icon:"🎧",category:"CONVOLUTION",title:"Listen to Convolutions",intro:"An impulse response is the fingerprint of a system. Pick a sound, choose a system, and listen to y[n] = x[n] * h[n]."},
  "vibrating-string":{icon:"〰️",category:"FOURIER SERIES",title:"Fourier Series: Vibrating String",intro:"Draw the string's initial displacement. Its sine-series modes oscillate independently and add back into the moving string."},
  "heat-diffusion":{icon:"🌡️",category:"FOURIER SERIES",title:"Fourier Series: Heat Diffusion",intro:"Watch a temperature profile decompose into modes. High spatial frequencies fade first as heat spreads."},
  "series-builder":{icon:"∑",category:"FOURIER SERIES",title:"Fourier Series Builder",intro:"Adjust complex Fourier coefficients and watch their rotating vectors assemble a periodic signal. Keep the coefficients conjugate-symmetric to keep the result real."},
  "epicycles-1d":{icon:"🌀",category:"FOURIER SERIES",title:"1D Epicycles",intro:"Each Fourier coefficient is a rotating vector. Follow the chain tip as it traces a periodic waveform."},
  "epicycles-2d":{icon:"✒️",category:"FOURIER SERIES",title:"2D Epicycle Drawing",intro:"A closed curve is a complex periodic signal. Its rotating coefficient vectors redraw the curve point by point."},
  "series-to-transform":{icon:"∿",category:"FOURIER TRANSFORM",title:"From Fourier Series to Fourier Transform",intro:"Separate periodic copies of a pulse. Their discrete spectrum samples become denser around the continuous transform."},
  "frequency-scissors":{icon:"✂️",category:"FOURIER TRANSFORM",title:"Frequency Scissors",intro:"Inspect an audio spectrum, then cut, boost, attenuate, or isolate a frequency band and compare the result."},
  "noise-cancellation":{icon:"🩺",category:"FOURIER TRANSFORM",title:"Noise Cancellation",intro:"Inject a timed sinusoidal burst into a clean sound, locate its spectral band, and remove it."},
  "image-denoising":{icon:"🫧",category:"FOURIER TRANSFORM",title:"Frequency Wash: Image Denoising",intro:"Add noise to an image, inspect its two-dimensional spectrum, and compare low-pass or notch filtering."},
  "edge-finder":{icon:"⚡",category:"FOURIER TRANSFORM",title:"Frequency Edge Finder",intro:"Remove smooth low-frequency image content to emphasize rapid spatial changes and edges."},
  "image-compression":{icon:"🖼️",category:"FOURIER TRANSFORM",title:"Compress an Image",intro:"Transform an image, keep the strongest frequency coefficients, and compare the reconstruction with its source."}
};
let labId=location.hash.slice(1);
let lab=labs[labId]||labs["listen-convolution"];
const state={t:0,playing:false,draw:false,shape:[],audio:null,audioRate:22050,cleanImage:null,noisyImage:null,resultImage:null};
let animationFrame=null,audioContext=null;

function rangeControl(id,label,min,max,step,value,unit=""){
  return `<label>${label}<input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"><span class="readout" id="${id}Value">${value}${unit}</span></label>`;
}
function builderAudioAt(t){
  let sum=0;const coeff=state.builderCoeffs||{},omega=2*Math.PI*110*parseFloat($("omega").value),phase=parseFloat($("phase").value);
  for(const[k,c]of Object.entries(coeff)){const n=Number(k),a=n*omega*t+phase;sum+=c.re*Math.cos(a)-c.im*Math.sin(a)}
  return sum;
}
function selectControl(id,label,options){
  return `<label>${label}<select id="${id}">${options.map(([value,text])=>`<option value="${value}">${text}</option>`).join("")}</select></label>`;
}
function metric(id,label,value="—"){return `<div class="metric"><span id="${id}Label">${label}</span><strong id="${id}">${value}</strong></div>`}
function canvasPanel(id,title,light=false,image=false){
  return `<div><h2>${title}</h2><div class="demo-canvas-wrap ${light?"light":""}"><canvas id="${id}" class="${image?"image-canvas":""}" ${image?'width="64" height="64"':""}></canvas></div></div>`;
}
function button(id,text){return `<button id="${id}" type="button">${text}</button>`}

function stringMarkup(isHeat){
  const presets=[["triangle","Triangle"],["pluck","Plucked string"],["sine","Single mode"],["step","Step"],["bell","Bell"]];
  return `<section class="demo-card"><h2>Initial profile & model</h2><div class="demo-controls">
    ${selectControl("preset","Preset",presets)}
    ${isHeat?selectControl("boundary","Boundary",[["cold","Cold ends"],["insulated","Insulated"]]):""}
    ${rangeControl("modes","Modes",4,60,1,isHeat?32:24)}
    ${isHeat?rangeControl("diffusivity","Diffusivity κ",.01,.3,.01,.08):rangeControl("waveSpeed","Wave speed c",.2,2,.05,1)}
    ${rangeControl("showModes","Important modes",1,10,1,5)}
    ${rangeControl("time","Time",0,10,.01,0," s")}
    ${button("drawButton","✎ DRAW INITIAL")} ${button("animateButton","▶ PLAY")}
  </div><p class="demo-note">Choose a preset or turn on draw mode and drag across the plot. Fixed-end strings return to zero at both ends; an insulated rod preserves its average temperature.</p></section>
  <section class="demo-card"><div class="demo-grid three">${canvasPanel("profilePlot",isHeat?"Temperature at time t":"String displacement at time t",true)}${canvasPanel("modePlot",isHeat?"Fourier modes":"Sine coefficients",true)}${canvasPanel("contributionPlot","Largest mode contributions",true)}</div>
    <div class="metric-grid">${metric("profileMean",isHeat?"Final level":"Initial energy")}${isHeat?metric("spreadMetric","Temperature spread"):""}${metric("activeModes","Active modes")}${metric("boundaryValue","End values")}</div></section>`;
}
function seriesMarkup(){
  const options=labId==="epicycles-2d"
    ?[["circle","Circle"],["square","Square"],["triangle","Triangle"],["heart","Heart"],["star","Star"],["custom","Custom drawn"]]
    :[["square","Square"],["triangle","Triangle"],["saw","Sawtooth"],["pulse","Pulse"],["custom","Custom drawn"]];
  const is2d=labId==="epicycles-2d",isBuilder=labId==="series-builder";
  if(isBuilder){
    return `<section class="demo-card"><h2>Model controls</h2><div class="demo-controls">
      ${rangeControl("omega","Fundamental ω₀",.5,8,.1,3," rad/s")}
      ${rangeControl("phase","Phase",0,6.28,.01,0," rad")}
      ${rangeControl("sampleTime","Sample time t",0,6.28,.01,0," s")}
      ${rangeControl("volume","Volume",0,100,1,35,"%")}
      <label class="checkbox"><input id="realLock" type="checkbox" checked> Keep output real</label>
      ${button("playButton","▶ PLAY SERIES")} ${button("stopButton","■ STOP")}
    </div><p class="demo-note">The coefficient sliders below represent the real parts for k = −3…3. With the real-output lock on, mirrored coefficients stay equal: a₋ₖ = aₖ.</p>
    <div id="coeffControls" class="coefficient-controls"></div></section>
    <section class="demo-card"><div class="demo-grid three">${canvasPanel("vectorPlot","Rotating vectors",true)}${canvasPanel("wavePlot","Reconstructed waveform",true)}${canvasPanel("spectrumPlot","Coefficient spectrum",true)}</div></section>`;
  }
  return `<section class="demo-card"><h2>Signal and epicycle controls</h2><div class="demo-controls">
    ${selectControl("shapeType","Signal",options)}
    ${rangeControl("harmonics","Harmonics",1,40,1,is2d?20:15)}
    ${rangeControl("speed","Animation speed",.05,1.5,.05,.35,"×")}
    ${rangeControl("fundamental","Fundamental rate",.25,2,.05,1,"×")}
    ${is2d?'<label class="checkbox"><input id="showCircles" type="checkbox" checked> Circles</label><label class="checkbox"><input id="showVectors" type="checkbox" checked> Vectors</label><label class="checkbox"><input id="showTrace" type="checkbox" checked> Trace</label><label class="checkbox"><input id="showOriginal" type="checkbox" checked> Original</label><label class="checkbox"><input id="closeCurve" type="checkbox" checked> Close curve</label>':'<label class="checkbox"><input id="showCircles" type="checkbox" checked> Circles</label><label class="checkbox"><input id="showVectors" type="checkbox" checked> Vectors</label><label class="checkbox"><input id="showWave" type="checkbox" checked> Wave trace</label>'}
    ${button("drawButton","✎ DRAW CUSTOM")} ${button("animateButton","▶ PLAY")}
  </div><p class="demo-note">${is2d?"Drag a closed curve on the drawing pad; its points are resampled uniformly before the Fourier coefficients are computed.":"A square wave needs odd harmonics; smoother shapes have coefficients that fall off more quickly."}</p></section>
  <section class="demo-card"><div class="demo-grid">${canvasPanel("epicyclePlot",is2d?"Rotating epicycle chain":"Rotating vectors and signal",true)}${canvasPanel("wavePlot",is2d?"Reconstructed curve":"Reconstructed waveform",true)}</div>
    <div class="draw-pad"><h2>Custom drawing pad</h2><div class="demo-canvas-wrap light"><canvas id="drawPad" class="draw-canvas"></canvas></div></div>
    <div class="demo-grid">${canvasPanel("spectrumPlot","Coefficient magnitudes",true)}${canvasPanel("sourcePlot",is2d?"Original curve":"Target signal",true)}</div>
    <div class="metric-grid">${metric("currentTime","Time")}${metric("shownCoefficients","Coefficients shown")}${metric("reconstructionError","Reconstruction error")}</div>
  </section>`;
}
function audioMarkup(){
  const isNoise=labId==="noise-cancellation";
  const isConv=labId==="listen-convolution";
  const sourceControls=`${selectControl("audioSource","Generated input",[["chord","Warm chord"],["sweep","Frequency sweep"],["pulse","Pulses"],["noise","White noise"]])}
    <label class="file-label">UPLOAD AUDIO<input id="audioFile" type="file" accept="audio/*"></label>
    ${button("recordButton","● RECORD")} <span id="audioStatus" class="demo-status">Generated sound ready</span>`;
  const specific=isConv
    ?`${selectControl("system","System h[n]",[["echo","Echo chamber"],["delay","Double delay"],["lowpass","Smoother"],["comb","Comb filter"],["ring","Ringing system"],["unstable","Unstable gain"]])}
      ${rangeControl("systemAmount","System strength",.1,.95,.05,.55)}`
    :isNoise
      ?`${rangeControl("noiseHz","Noise frequency",300,9000,50,5200," Hz")}${rangeControl("noiseAmp","Noise amplitude",0,.8,.01,.35)}
        ${rangeControl("noiseStart","Burst start",0,1.8,.05,.5," s")}${rangeControl("noiseEnd","Burst end",.1,2,.05,1.5," s")}
        ${rangeControl("cutLow","Cut low",300,9000,50,4900," Hz")}${rangeControl("cutHigh","Cut high",500,10000,50,5500," Hz")}`
      :`${selectControl("operation","Edit operation",[["cut","Attenuate band"],["boost","Boost band"],["isolate","Isolate band"],["lowpass","Low-pass"]])}
        ${rangeControl("cutLow","Low frequency",50,9000,50,300," Hz")}${rangeControl("cutHigh","High frequency",100,11000,50,3000," Hz")}
        ${rangeControl("gain","Boost gain",.5,3,.05,1.5,"×")}${rangeControl("softness","Edge softness",0,1000,10,120," Hz")}
        ${rangeControl("segmentStart","Segment start",0,1.9,.05,0," s")}${rangeControl("segmentEnd","Segment end",.1,2,.05,1," s")}`;
  return `<section class="demo-card"><h2>1 · Choose the input sound</h2><div class="demo-controls">${sourceControls}</div>
    <div class="metric-grid">${metric("audioDuration","Duration")}${metric("audioRate","Sample rate")}${metric("audioPeak","Peak amplitude")}${metric("audioSamples","Samples")}</div>
    ${canvasPanel("audioWave","Input signal",true)}</section>
    <section class="demo-card"><h2>${isConv?"2 · Choose a system impulse response h[n]":isNoise?"2 · Add a timed noise burst":"2 · Edit a frequency band"}</h2>
    <div class="demo-controls">${specific}${button("processButton",isConv?"⚡ CONVOLVE":isNoise?"🩺 INJECT & CANCEL":"✂ APPLY EDIT")}</div>
    ${isConv?canvasPanel("impulsePlot","Impulse response h[n]",true):""}
    ${isConv?'<div class="metric-grid">'+metric("tapCount","Response length")+metric("nonzeroTaps","Nonzero taps")+metric("impulseSum","Σ |h[n]|")+"</div>":""}
    ${isNoise?`<div class="demo-grid">${canvasPanel("audioSpectrum","Clean reference spectrum",true)}${canvasPanel("noisyWave","Signal after injection",true)}</div>`:canvasPanel("audioSpectrum","Input magnitude spectrum",true)}</section>
    <section class="demo-card"><h2>3 · Listen and compare</h2><div class="demo-controls">
      ${button("playInput","▶ PLAY INPUT")} ${button("playOutput","▶ PLAY OUTPUT")} ${button("stopAudio","■ STOP")}
      ${rangeControl("outputGain","Output gain",.1,2,.05,1,"×")}
      <label class="checkbox"><input id="normalize" type="checkbox" checked> Normalize for safe listening</label>
      </div>${canvasPanel("outputWave","Processed output",true)}
      <div class="metric-grid">${metric("outputDuration","Output duration")}${metric("outputPeak","Output peak")}${metric("filterState","Status","Ready")}</div></section>`;
}
function transformMarkup(){
  if(labId==="series-to-transform"){
    return `<section class="demo-card"><h2>Experiment controls</h2><div class="demo-controls">
      ${selectControl("pulseShape","Pulse shape",[["rect","Rectangular"],["triangle","Triangle"],["gaussian","Gaussian"]])}
      ${rangeControl("period","Period T",2,30,.1,6," s")}${rangeControl("halfWidth","Half-width",.2,2,.05,1," s")}
      ${rangeControl("omegaMax","Frequency window",2,40,1,25," rad/s")}
      ${button("animateButton","▶ INCREASE PERIOD")} ${button("resetButton","↺ RESET")}
    </div><div class="metric-grid">${metric("omega0","Fundamental ω₀")}${metric("deltaOmega","Spacing Δω")}${metric("sampleCount","Visible samples")}</div></section>
    <section class="demo-card"><div class="demo-grid">${canvasPanel("periodPlot","Repeated pulses",true)}${canvasPanel("spectrumPlot","Samples and transform envelope",true)}</div></section>`;
  }
  const isCompression=labId==="image-compression",isEdge=labId==="edge-finder",isDenoise=labId==="image-denoising";
  const sceneOptions=isDenoise?[["stripes","Striped landscape"],["geometry","Geometric scene"],["portrait","Color blocks"]]:[["geometry","Geometric scene"],["stripes","Striped landscape"],["portrait","Color blocks"]];
  return `<section class="demo-card"><h2>${isCompression?"Image source and compression":"Image and noise"}</h2><div class="demo-controls">
    ${selectControl("scene","Source image",sceneOptions)}
    <label class="file-label">UPLOAD IMAGE<input id="imageFile" type="file" accept="image/*"></label>
    ${isCompression
      ?`${selectControl("method","Method",[["largest","Largest coefficients"],["radial","Radial cutoff"]])}${selectControl("colorMode","Color",[["color","Color"],["gray","Grayscale"]])}${rangeControl("keepRatio","Keep coefficients",1,50,1,8,"%")}${rangeControl("quantization","Quantization",1,40,1,18)}`
      :isEdge
        ?`${selectControl("filterType","Filter",[["gaussian","Soft high-pass"],["ideal","Ideal high-pass"]])}${rangeControl("cutoff","Cutoff radius",2,44,1,14," px")}${rangeControl("softness","Softness",1,25,1,8)}${rangeControl("edgeStrength","Edge strength",.2,3,.1,1.3,"×")}${rangeControl("threshold","Threshold",0,100,1,24,"%")}<label class="checkbox"><input id="invert" type="checkbox"> Invert</label>`
        :`${selectControl("noiseType","Noise type",[["periodic","Periodic pattern"],["gaussian","Random grain"],["mixed","Both patterns"]])}${rangeControl("noiseAmount","Noise amount",0,60,1,20,"%")}
          ${selectControl("filterType","Filter",[["notch","Targeted notch"],["lowpass","Low-pass"]])}${rangeControl("cutoff","Cutoff radius",2,44,1,32," px")}${rangeControl("notchWidth","Notch width",.5,12,.5,.5)}${rangeControl("softness","Filter softness",0,20,1,4)}`}
    ${button("processButton",isCompression?"⚡ COMPRESS":isEdge?"⚡ FIND EDGES":"🫧 CLEAN IMAGE")} <span id="filterStatus" class="demo-status">Ready</span>
  </div><p class="demo-note">${isCompression?"Keep a smaller coefficient budget for stronger compression; the reconstruction makes the quality tradeoff visible.":isEdge?"High-pass filtering emphasizes rapid changes but also brings out fine texture and noise.":"Targeted notches work best when periodic noise peaks do not overlap with useful image detail."}</p></section>
  <section class="demo-card"><div class="demo-grid three">
    ${canvasPanel("cleanImage","Original / reference",true,true)}
    ${canvasPanel(isDenoise?"noisyImage":"spectrumImage",isDenoise?"Noisy input":"Frequency spectrum",true,true)}
    ${canvasPanel("maskImage",isCompression?"Kept frequencies":isEdge?"High-pass mask":"Filter mask",true,true)}
    ${canvasPanel("resultImage",isCompression?"Reconstructed image":isEdge?"Edge-like output":"Denoised image",true,true)}
    ${canvasPanel("errorImage",isCompression?"Reconstruction error":"What changed?",true,true)}
    ${isDenoise?canvasPanel("spectrumImage","Frequency spectrum",true,true):""}
  </div><div class="metric-grid">${metric("imageError","RMSE")}${metric("noiseError","Input RMSE")}${metric("keptMetric","Kept / retained")}${metric("ratioMetric","Size / mask weight")}</div></section>`;
}
function render(){
  document.title=`${lab.title} | Stand Signal Lab`;
  const kind=labId==="vibrating-string"||labId==="heat-diffusion"?"string":
    ["series-builder","epicycles-1d","epicycles-2d"].includes(labId)?"series":
    ["listen-convolution","frequency-scissors","noise-cancellation"].includes(labId)?"audio":
    labId==="series-to-transform"||["image-denoising","edge-finder","image-compression"].includes(labId)?"transform":"";
  const body=kind==="string"?stringMarkup(labId==="heat-diffusion"):kind==="series"?seriesMarkup():kind==="audio"?audioMarkup():kind==="transform"?transformMarkup():"<section class='demo-card'>Select a lab from the gallery.</section>";
  $("labApp").innerHTML=`<header class="demo-header"><div><div class="section-label"><span>${lab.icon}</span>${lab.category} · STAND SIGNAL LAB</div><h1>${lab.title}</h1><p>${lab.intro}</p></div><div class="demo-icon" aria-hidden="true">${lab.icon}</div></header>${body}`;
  wireRangeReadouts();
  if(kind==="string")initString();
  if(kind==="series")initSeries();
  if(kind==="audio")initAudio();
  if(kind==="transform")initTransform();
  if(!state.resizeBound){window.addEventListener("resize",redraw);state.resizeBound=true}
}
render();
window.addEventListener("hashchange",()=>{
  if(animationFrame){cancelAnimationFrame(animationFrame);animationFrame=null}
  state.playing=false;state.draw=false;state.t=0;state.lastFrame=0;
  labId=location.hash.slice(1);lab=labs[labId]||labs["listen-convolution"];render();
});

function canvasContext(id){
  const canvas=$(id);if(!canvas)return null;
  const dpr=window.devicePixelRatio||1,w=canvas.clientWidth||300,h=canvas.clientHeight||220;
  const W=Math.round(w*dpr),H=Math.round(h*dpr);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  const ctx=canvas.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);
  return{canvas,ctx,w,h};
}
function plotFrame(ctx,w,h,dark=false){
  ctx.clearRect(0,0,w,h);ctx.fillStyle=dark?"#171329":"#fbfbfe";ctx.fillRect(0,0,w,h);
  return{x:38,y:12,w:w-50,h:h-34};
}
function plotGrid(ctx,R,xMin,xMax,yMin,yMax,dark=false){
  const X=x=>R.x+(x-xMin)/(xMax-xMin)*R.w,Y=y=>R.y+R.h-(y-yMin)/(yMax-yMin)*R.h;
  ctx.strokeStyle=dark?"#332d46":"#e7e4ed";ctx.lineWidth=1;
  for(let i=0;i<=5;i++){const x=R.x+R.w*i/5;ctx.beginPath();ctx.moveTo(x,R.y);ctx.lineTo(x,R.y+R.h);ctx.stroke()}
  for(let i=0;i<=4;i++){const y=R.y+R.h*i/4;ctx.beginPath();ctx.moveTo(R.x,y);ctx.lineTo(R.x+R.w,y);ctx.stroke()}
  const zero=Math.max(yMin,Math.min(yMax,0));ctx.strokeStyle=dark?"#827991":"#aaa3b6";ctx.beginPath();ctx.moveTo(R.x,Y(zero));ctx.lineTo(R.x+R.w,Y(zero));ctx.stroke();
  return{X,Y};
}
function drawFunction(id,fn,{xMin=-1,xMax=1,yMin=-1,yMax=1,color="#8a2be2",dark=false,fill=false,samples=500}={}){
  const fit=canvasContext(id);if(!fit)return;
  const{ctx,w,h}=fit,R=plotFrame(ctx,w,h,dark),{X,Y}=plotGrid(ctx,R,xMin,xMax,yMin,yMax,dark);
  ctx.beginPath();
  if(fill)ctx.moveTo(X(xMin),Y(0));
  for(let i=0;i<=samples;i++){const x=xMin+(xMax-xMin)*i/samples,y=Math.max(yMin,Math.min(yMax,fn(x)));i===0?ctx.moveTo(X(x),Y(y)):ctx.lineTo(X(x),Y(y))}
  if(fill){ctx.lineTo(X(xMax),Y(0));ctx.closePath();ctx.globalAlpha=.23;ctx.fillStyle=color;ctx.fill();ctx.globalAlpha=1}
  ctx.beginPath();
  for(let i=0;i<=samples;i++){const x=xMin+(xMax-xMin)*i/samples,y=Math.max(yMin,Math.min(yMax,fn(x)));i===0?ctx.moveTo(X(x),Y(y)):ctx.lineTo(X(x),Y(y))}
  ctx.strokeStyle=color;ctx.lineWidth=2.2;ctx.stroke();
  return{...fit,R,X,Y};
}
function metricText(id,value){const el=$(id);if(el)el.textContent=value}
function setRangeLabel(id,unit){const input=$(id);if(input)input.parentElement.dataset.unit=unit}
function wireRangeReadouts(){
  const units={time:" s",sampleTime:" s",period:" s",halfWidth:" s",omega:" rad/s",omegaMax:" rad/s",phase:" rad",volume:"%",speed:"×",fundamental:"×",systemAmount:"×",gain:"×",noiseHz:" Hz",noiseStart:" s",noiseEnd:" s",cutLow:" Hz",cutHigh:" Hz",cutoff:" px",keepRatio:"%",noiseAmount:"%",threshold:"%"};
  for(const input of document.querySelectorAll("#labApp input[type=range]")){
    const output=$(input.id+"Value"),step=Number(input.step)||1,precision=step<1?String(step).split(".")[1]?.length||1:0;
    const update=()=>{if(output)output.textContent=Number(input.value).toFixed(precision)+(units[input.id]||"")};
    input.addEventListener("input",update);update();
  }
}

function initialProfile(x,preset){
  if(preset==="sine")return Math.sin(Math.PI*x);
  if(preset==="step")return x<.5?.8:-.2;
  if(preset==="bell")return Math.exp(-Math.pow((x-.5)/.18,2));
  if(preset==="pluck")return x<.38?x/.38:(1-x)/.62;
  return x<.5?2*x:2*(1-x);
}
function getProfileCoefficients(){
  const M=Math.round(parseFloat($("modes")?.value||24)),N=256;
  const isHeat=labId==="heat-diffusion",insulated=isHeat&&$("boundary").value==="insulated";
  const coeff=[0];
  if(insulated){let mean=0;for(let j=0;j<N;j++)mean+=state.shape[j]/N;coeff[0]=mean}
  for(let n=1;n<=M;n++){
    let sum=0;
    for(let j=0;j<N;j++){
      const x=(j+.5)/N,basis=insulated?Math.cos(n*Math.PI*x):Math.sin(n*Math.PI*x);
      sum+=state.shape[j]*basis;
    }
    coeff[n]=2*sum/N;
  }
  return{coeff,M,insulated};
}
function profileValue(x,t,info){
  let value=info.insulated?info.coeff[0]:0;
  for(let n=1;n<=info.M;n++){
    const c=info.coeff[n]||0;
    if(labId==="vibrating-string")value+=c*Math.sin(n*Math.PI*x)*Math.cos(n*Math.PI*(parseFloat($("waveSpeed").value))*t);
    else value+=c*(info.insulated?Math.cos(n*Math.PI*x):Math.sin(n*Math.PI*x))*Math.exp(-parseFloat($("diffusivity").value)*Math.PI*Math.PI*n*n*t);
  }
  return value;
}
function drawString(){
  const info=getProfileCoefficients(),time=state.t,values=[];
  for(let j=0;j<320;j++)values.push(profileValue(j/319,time,info));
  let min=Math.min(-.2,...values),max=Math.max(.2,...values),pad=(max-min)*.12;min-=pad;max+=pad;
  drawFunction("profilePlot",x=>profileValue(x,time,info),{xMin:0,xMax:1,yMin:min,yMax:max,color:labId==="heat-diffusion"?"#ff8b38":"#8a2be2",fill:true});
  const fit=canvasContext("modePlot");if(fit){
    const{ctx,w,h}=fit,R=plotFrame(ctx,w,h,false),base=R.y+R.h;
    const maxCoeff=Math.max(.0001,...info.coeff.slice(1).map(Math.abs)),barW=R.w/info.M*.7;
    for(let n=1;n<=info.M;n++){const v=info.coeff[n]||0,x=R.x+(n-.5)*R.w/info.M,bar=Math.abs(v)/maxCoeff*(R.h-8);ctx.fillStyle=v<0?"#ff7979":"#9d54de";ctx.fillRect(x-barW/2,base-bar,barW,bar)}
  }
    const contributions=canvasContext("contributionPlot");
    if(contributions){
      const{ctx,w,h}=contributions,R=plotFrame(ctx,w,h,false);plotGrid(ctx,R,0,1,-1.2,1.2,false);
      const top=Array.from({length:info.M},(_,i)=>i+1).sort((a,b)=>Math.abs(info.coeff[b])-Math.abs(info.coeff[a])).slice(0,Number($("showModes").value));
      const colors=["#ff5b5b","#8a2be2","#257b68","#e59b20","#3779cf","#c74393","#73952b","#8d5c3b","#4950a7","#1b9b9b"];
      for(let index=0;index<top.length;index++){
        const n=top[index],c=info.coeff[n],factor=labId==="vibrating-string"?Math.cos(n*Math.PI*parseFloat($("waveSpeed").value)*time):Math.exp(-parseFloat($("diffusivity").value)*Math.PI*Math.PI*n*n*time);
        ctx.strokeStyle=colors[index%colors.length];ctx.lineWidth=1.5;ctx.beginPath();
        for(let j=0;j<=220;j++){const x=j/220,basis=info.insulated?Math.cos(n*Math.PI*x):Math.sin(n*Math.PI*x),value=c*basis*factor,px=R.x+x*R.w,py=R.y+R.h/2-value/2.4*R.h;j?ctx.lineTo(px,py):ctx.moveTo(px,py)}
        ctx.stroke();
      }
    }
  const avg=state.shape.reduce((a,b)=>a+b,0)/state.shape.length,rms=Math.sqrt(state.shape.reduce((a,b)=>a+b*b,0)/state.shape.length);
  const current=labId==="heat-diffusion"?Array.from({length:200},(_,i)=>profileValue(i/199,time,info)):state.shape;
  const currentMean=current.reduce((a,b)=>a+b,0)/current.length,spread=Math.max(...current)-Math.min(...current);
  metricText("profileMean",(labId==="heat-diffusion"?currentMean:rms).toFixed(3));metricText("spreadMetric",spread.toFixed(3));
  metricText("activeModes",String(info.M));
  metricText("boundaryValue",info.insulated?`mean ${avg.toFixed(2)}`:`${profileValue(0,time,info).toFixed(2)} / ${profileValue(1,time,info).toFixed(2)}`);
}
function initString(){
  const preset=$("preset");state.shape=Array.from({length:256},(_,i)=>initialProfile(i/255,preset.value));
  preset.addEventListener("change",()=>{state.shape=Array.from({length:256},(_,i)=>initialProfile(i/255,preset.value));drawString()});
  for(const id of ["modes","waveSpeed","diffusivity","boundary","showModes"])$(id)?.addEventListener("input",drawString),$(id)?.addEventListener("change",drawString);
  setRangeLabel("time"," s");
  $("time").addEventListener("input",()=>{state.t=parseFloat($("time").value);$("timeValue").textContent=state.t.toFixed(2)+" s";drawString()});
  $("drawButton").addEventListener("click",event=>{state.draw=!state.draw;event.currentTarget.classList.toggle("primary",state.draw);event.currentTarget.textContent=state.draw?"✓ DRAWING — DRAG":"✎ DRAW INITIAL"});
  $("animateButton").addEventListener("click",toggleAnimation);
  const canvas=$("profilePlot");
  canvas.addEventListener("pointerdown",event=>{if(!state.draw)return;canvas.setPointerCapture(event.pointerId);drawProfileAt(event)});
  canvas.addEventListener("pointermove",event=>{if(state.draw&&canvas.hasPointerCapture(event.pointerId))drawProfileAt(event)});
  drawString();
}
function drawProfileAt(event){
  const r=$("profilePlot").getBoundingClientRect(),x=Math.max(0,Math.min(1,(event.clientX-r.left)/r.width)),y=Math.max(-1,Math.min(1,1-2*(event.clientY-r.top)/r.height));
  const i=Math.round(x*(state.shape.length-1));state.shape[i]=y;
  for(let d=-3;d<=3;d++){const j=i+d;if(j>=0&&j<state.shape.length)state.shape[j]=y*(1-Math.abs(d)/4)+state.shape[j]*Math.abs(d)/4}
  drawString();
}

function complex(re=0,im=0){return{re,im}}
function cAdd(a,b){return complex(a.re+b.re,a.im+b.im)}
function cMul(a,b){return complex(a.re*b.re-a.im*b.im,a.re*b.im+a.im*b.re)}
function cMag(a){return Math.hypot(a.re,a.im)}
function expi(a){return complex(Math.cos(a),Math.sin(a))}
function drawBars(id,values,color="#8a2be2"){
  const fit=canvasContext(id);if(!fit)return;
  const{ctx,w,h}=fit,R=plotFrame(ctx,w,h,false),max=Math.max(.00001,...values.map(Math.abs)),base=R.y+R.h,width=R.w/values.length*.72;
  values.forEach((v,i)=>{const bh=Math.abs(v)/max*(R.h-6);ctx.fillStyle=v<0?"#ff7979":color;ctx.fillRect(R.x+(i+.5)*R.w/values.length-width/2,base-bh,width,bh)});
}
function coefficientWave(type,x){
  if(type==="triangle")return 1-4*Math.abs(Math.round(x)-x);
  if(type==="saw")return 2*(x-Math.floor(x+.5));
  if(type==="pulse")return (x-Math.floor(x))<.25?1:-.25;
  if(type==="custom"&&state.customWave?.length)return state.customWave[Math.floor(((x%1+1)%1)*state.customWave.length)]||0;
  return Math.sin(2*Math.PI*x)>=0?1:-1;
}
function dftSamples(samples,k){
  const n=samples.length;let re=0,im=0;
  for(let i=0;i<n;i++){const a=-2*Math.PI*k*i/n,s=samples[i];re+=s*Math.cos(a)/n;im+=s*Math.sin(a)/n}
  return complex(re,im);
}
function getWaveCoefficients(type,K=40,N=256){
  const samples=Array.from({length:N},(_,i)=>coefficientWave(type,i/N));
  const result={};for(let k=-K;k<=K;k++)result[k]=dftSamples(samples,k);
  return{result,samples};
}
function shapePoint(type,t){
  const a=2*Math.PI*t;
  if(type==="square")return complex(Math.cos(a)>=0?.75:-.75,Math.sin(a)>=0?.75:-.75);
  if(type==="triangle")return complex(1.3*(2/Math.PI)*Math.asin(Math.sin(a)),1.0*(2/Math.PI)*Math.asin(Math.sin(a+Math.PI/2)));
  if(type==="heart"){const x=16*Math.pow(Math.sin(a),3)/18,y=(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/18;return complex(x,-y)}
  if(type==="star"){const r=1.1*(.62+.38*Math.cos(5*a));return complex(r*Math.cos(a),r*Math.sin(a))}
  if(type==="custom"&&state.customCurve?.length)return state.customCurve[Math.floor((t%1)*state.customCurve.length)]||complex();
  if(type==="circle")return complex(Math.cos(a),Math.sin(a));
  // triangle preset for drawn closed shapes
  const q=(t%1+1)%1,seg=Math.floor(q*3),u=q*3-seg;
  const pts=[[complex(0,-1),complex(1,.8)],[complex(1,.8),complex(-1,.8)],[complex(-1,.8),complex(0,-1)]];
  return complex(pts[seg][0].re*(1-u)+pts[seg][1].re*u,pts[seg][0].im*(1-u)+pts[seg][1].im*u);
}
function closedCoefficients(type,K,N=128){
  const pts=Array.from({length:N},(_,i)=>shapePoint(type,i/N)),out={};
  for(let k=-K;k<=K;k++){let re=0,im=0;for(let n=0;n<N;n++){const p=pts[n],a=-2*Math.PI*k*n/N;re+=(p.re*Math.cos(a)-p.im*Math.sin(a))/N;im+=(p.re*Math.sin(a)+p.im*Math.cos(a))/N}out[k]=complex(re,im)}
  return{coeff:out,points:pts};
}
function orderedHarmonics(coeff,K){
  const order=[0];for(let n=1;n<=K;n++)order.push(n,-n);return order.filter(k=>coeff[k]);
}
function builderAt(t){
  let sum=0;const coeff=state.builderCoeffs||{};
  for(const[k,c]of Object.entries(coeff)){const n=Number(k),a=n*parseFloat($("omega").value)*t+parseFloat($("phase").value);sum+=c.re*Math.cos(a)-c.im*Math.sin(a)}
  return sum;
}
function drawSeries(){
  if(labId==="series-builder"){
    const K=3;
    const wave=drawFunction("wavePlot",x=>builderAt(x),{xMin:0,xMax:2*Math.PI,yMin:-3,yMax:3,color:"#8a2be2"});
    if(wave){const period=2*Math.PI/parseFloat($("omega").value),sample=((state.t%period)+period)%period;wave.ctx.strokeStyle="#ff5b5b";wave.ctx.setLineDash([4,3]);wave.ctx.beginPath();wave.ctx.moveTo(wave.X(sample),wave.R.y);wave.ctx.lineTo(wave.X(sample),wave.R.y+wave.R.h);wave.ctx.stroke();wave.ctx.setLineDash([])}
    const fit=canvasContext("vectorPlot");
    if(fit){const{ctx,w,h}=fit;plotFrame(ctx,w,h,false);let x=w/2,y=h*.68,scale=Math.min(w,h)*.15;
      const coeff=state.builderCoeffs||{};
      for(let k=-K;k<=K;k++){const c=coeff[k]||complex(),a=k*parseFloat($("omega").value)*state.t+parseFloat($("phase").value),v=cMul(c,expi(a)),dx=v.re*scale,dy=-v.im*scale;ctx.strokeStyle="#8a2be2";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx,y+dy);ctx.stroke();x+=dx;y+=dy;ctx.fillStyle="#ff5b5b";ctx.beginPath();ctx.arc(x,y,3,0,7);ctx.fill()}
    }
    drawBars("spectrumPlot",[-3,-2,-1,0,1,2,3].map(k=>(state.builderCoeffs[k]?.re||0)), "#a854db");return;
  }
  const K=Math.round(parseFloat($("harmonics").value));
  const values=labId==="epicycles-2d"?closedCoefficients($("shapeType").value,K):getWaveCoefficients($("shapeType").value,K);
  state.seriesCoeffs=values.result||values.coeff;
  const t=state.t*parseFloat($("fundamental").value),order=orderedHarmonics(state.seriesCoeffs,K);
  const ep=canvasContext("epicyclePlot");
  if(ep){
    const{ctx,w,h}=ep;plotFrame(ctx,w,h,false);
    let x=w/2,y=h/2,scale=Math.min(w,h)*(labId==="epicycles-2d"?.30:.20);
    for(const k of order){
      const c=state.seriesCoeffs[k],rot=cMul(c,expi(2*Math.PI*k*t)),dx=rot.re*scale,dy=-rot.im*scale;
      if($("showCircles").checked){ctx.strokeStyle="#d8cde7";ctx.lineWidth=1;ctx.beginPath();ctx.arc(x,y,cMag(c)*scale,0,2*Math.PI);ctx.stroke()}
      if($("showVectors").checked){ctx.strokeStyle="#8a2be2";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx,y+dy);ctx.stroke()}
      x+=dx;y+=dy;
    }
    ctx.fillStyle="#ff5b5b";ctx.beginPath();ctx.arc(x,y,4,0,7);ctx.fill();
  }
  if(labId==="epicycles-2d"){
    drawFunction("wavePlot",x=>0,{xMin:0,xMax:1,yMin:-1.3,yMax:1.3,color:"#aaa"});
    const wave=canvasContext("wavePlot");
    if(wave&&$("showTrace").checked){const{ctx,w,h}=wave,R=plotFrame(ctx,w,h,false);ctx.strokeStyle="#8a2be2";ctx.lineWidth=2;ctx.beginPath();
      for(let i=0;i<=200;i++){const u=i/200;let z=complex();for(const k of order)z=cAdd(z,cMul(state.seriesCoeffs[k],expi(2*Math.PI*k*u)));const px=R.x+R.w/2+z.re*R.w*.36,py=R.y+R.h/2-z.im*R.h*.36;i?ctx.lineTo(px,py):ctx.moveTo(px,py)}if($("closeCurve").checked)ctx.closePath();ctx.stroke()}
    const orig=canvasContext("sourcePlot");
    if(orig){const{ctx,w,h}=orig,R=plotFrame(ctx,w,h,false),points=state.customCurve||Array.from({length:128},(_,i)=>shapePoint($("shapeType").value,i/128));plotFrame(ctx,w,h,false);if($("showOriginal").checked){ctx.strokeStyle="#ff5b5b";ctx.beginPath();for(let i=0;i<points.length;i++){const z=points[i],x=R.x+R.w/2+z.re*R.w*.36,y=R.y+R.h/2-z.im*R.h*.36;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}if($("closeCurve").checked)ctx.closePath();ctx.stroke()}}
    let error=0;const source=state.customCurve||Array.from({length:128},(_,i)=>shapePoint($("shapeType").value,i/128));
    for(let i=0;i<source.length;i++){let estimate=complex();for(const k of order)estimate=cAdd(estimate,cMul(state.seriesCoeffs[k],expi(2*Math.PI*k*i/source.length)));error+=(source[i].re-estimate.re)**2+(source[i].im-estimate.im)**2}
    metricText("reconstructionError",Math.sqrt(error/source.length).toFixed(3));
  }else{
    const waveAt=x=>{let v=0;for(const k of order)v+=state.seriesCoeffs[k].re*Math.cos(2*Math.PI*k*x)-state.seriesCoeffs[k].im*Math.sin(2*Math.PI*k*x);return v};
    if($("showWave").checked)drawFunction("wavePlot",waveAt,{xMin:0,xMax:1,yMin:-1.5,yMax:1.5,color:"#8a2be2"});
    else{const hidden=canvasContext("wavePlot");if(hidden)plotFrame(hidden.ctx,hidden.w,hidden.h,false)}
    drawFunction("sourcePlot",x=>coefficientWave($("shapeType").value,x),{xMin:0,xMax:1,yMin:-1.5,yMax:1.5,color:"#ff5b5b"});
  }
  drawBars("spectrumPlot",order.map(k=>cMag(state.seriesCoeffs[k])),"#8a2be2");
  metricText("currentTime",state.t.toFixed(2));metricText("shownCoefficients",String(order.length));
  if(labId==="epicycles-1d"){
    const target=values.samples;let error=0;
    for(let i=0;i<target.length;i++){let estimate=0;const t=i/target.length;for(const k of order)estimate+=state.seriesCoeffs[k].re*Math.cos(2*Math.PI*k*t)-state.seriesCoeffs[k].im*Math.sin(2*Math.PI*k*t);error+=(target[i]-estimate)**2}
    metricText("reconstructionError",Math.sqrt(error/target.length).toFixed(3));
  }
}
function initSeries(){
  if(labId==="series-builder"){
    state.builderCoeffs={};for(let k=-3;k<=3;k++)state.builderCoeffs[k]=complex(k===0?.1:k===1||k===-1?.7:k===2||k===-2?.2:0,0);
    const container=$("coeffControls");
    container.innerHTML=Array.from({length:7},(_,i)=>i-3).map(k=>`<div class="coefficient-row"><b>a<sub>${k}</sub></b><label>Re <input data-k="${k}" data-part="re" type="range" min="-1.5" max="1.5" step=".05" value="${state.builderCoeffs[k].re}"></label><label>Im <input data-k="${k}" data-part="im" type="range" min="-1.5" max="1.5" step=".05" value="${state.builderCoeffs[k].im}"></label></div>`).join("");
    container.addEventListener("input",event=>{
      const input=event.target.closest("[data-k]");if(!input)return;
      const k=Number(input.dataset.k),part=input.dataset.part,v=parseFloat(input.value);state.builderCoeffs[k][part]=v;
      if($("realLock").checked&&k!==0){const mirror=state.builderCoeffs[-k];mirror[part]=part==="im"?-v:v;const counterpart=container.querySelector(`[data-k="${-k}"][data-part="${part}"]`);if(counterpart)counterpart.value=mirror[part]}
      if(k===0&&part==="im")state.builderCoeffs[0].im=0;
      drawSeries();
    });
    for(const id of ["omega","phase"])$(id).addEventListener("input",drawSeries);
    $("sampleTime").addEventListener("input",()=>{state.t=parseFloat($("sampleTime").value);drawSeries()});
    $("realLock").addEventListener("change",()=>{if($("realLock").checked){for(let k=1;k<=3;k++){state.builderCoeffs[-k].re=state.builderCoeffs[k].re;state.builderCoeffs[-k].im=-state.builderCoeffs[k].im}drawSeries()}});
    $("playButton").addEventListener("click",()=>playGenerated(2,22050,builderAudioAt));
    $("stopButton").addEventListener("click",stopPlayback);
  }else{
    const initial=closedCoefficients($("shapeType").value,40);
    state.customCurve=initial.points;
    state.customWave=Array.from({length:256},(_,i)=>coefficientWave($("shapeType").value,i/256));
    $("shapeType").addEventListener("change",()=>{if($("shapeType").value==="custom")startDrawing();drawSeries()});
    $("drawButton").addEventListener("click",event=>{state.draw=!state.draw;event.currentTarget.textContent=state.draw?"✓ DRAWING — RELEASE TO CLOSE":"✎ DRAW CUSTOM";});
    $("animateButton").addEventListener("click",toggleAnimation);
    for(const id of ["harmonics","speed","fundamental","showCircles","showVectors","showTrace","showOriginal","closeCurve","showWave"])$(id)?.addEventListener("input",drawSeries),$(id)?.addEventListener("change",drawSeries);
    setupDrawingPad();
  }
  drawSeries();
}
function startDrawing(){state.draw=true}
function setupDrawingPad(){
  const canvas=$("drawPad");let points=[],drawing=false;
  const point=e=>{const r=canvas.getBoundingClientRect();return complex((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height*2-1))};
  const begin=e=>{if(!state.draw||drawing)return;drawing=true;points=[point(e)];if(e.pointerId!==undefined)canvas.setPointerCapture(e.pointerId)};
  const move=e=>{if(!drawing)return;const next=point(e),last=points[points.length-1];if(Math.hypot(next.re-last.re,next.im-last.im)>.003)points.push(next);drawDrawPad(points)};
  canvas.addEventListener("pointerdown",begin);canvas.addEventListener("mousedown",begin);
  canvas.addEventListener("pointermove",move);canvas.addEventListener("mousemove",move);
  const finish=()=>{
    if(!drawing)return;drawing=false;
    if(points.length<=8)return;
    if(labId==="epicycles-2d")state.customCurve=resamplePoints([...points,points[0]],128);
    else{
      points.sort((a,b)=>a.re-b.re);state.customWave=Array.from({length:256},(_,i)=>{
        const x=i/255;let j=1;while(j<points.length-1&&points[j].re<x*2-1)j++;
        const left=points[j-1],right=points[j],target=x*2-1,f=(target-left.re)/Math.max(1e-8,right.re-left.re);
        return left.im*(1-f)+right.im*f;
      });
    }
    $("shapeType").value="custom";state.draw=false;$("drawButton").textContent="✎ DRAW CUSTOM";drawSeries();
  };
  canvas.addEventListener("pointerup",finish);canvas.addEventListener("pointercancel",finish);canvas.addEventListener("mouseup",finish);
  window.addEventListener("pointerup",finish);window.addEventListener("mouseup",finish);
  drawDrawPad([]);
}
function drawDrawPad(points){
  const fit=canvasContext("drawPad");if(!fit)return;const{ctx,w,h}=fit;ctx.fillStyle="#fbfbfe";ctx.fillRect(0,0,w,h);ctx.strokeStyle="#8a2be2";ctx.lineWidth=2;ctx.beginPath();
  points.forEach((p,i)=>{const x=(p.re+1)*w/2,y=(1-p.im)*h/2;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke();
}

function syncAnimateButton(){
  const button=$("animateButton");if(button)button.textContent=state.playing?"Ⅱ PAUSE":"▶ PLAY";
}
function toggleAnimation(){
  state.playing=!state.playing;syncAnimateButton();
  if(state.playing&&!animationFrame)animationFrame=requestAnimationFrame(animationTick);
}
function animationTick(timestamp){
  if(!state.playing){animationFrame=null;return}
  if(!state.lastFrame)state.lastFrame=timestamp;
  const dt=Math.min(.05,(timestamp-state.lastFrame)/1000);state.lastFrame=timestamp;
  if(labId==="vibrating-string"||labId==="heat-diffusion"){
    const timeInput=$("time"),max=parseFloat(timeInput.max);
    state.t+=dt*.35;if(state.t>max)state.t=0;
    timeInput.value=state.t.toFixed(2);$("timeValue").textContent=state.t.toFixed(2)+" s";drawString();
  }else if(labId==="series-to-transform"){
    const period=$("period");state.periodValue=state.periodValue??parseFloat(period.value);
    state.periodValue=Math.min(Number(period.max),state.periodValue+dt*2);period.value=state.periodValue.toFixed(1);
    period.dispatchEvent(new Event("input"));if(Number(period.value)>=Number(period.max)){state.playing=false;syncAnimateButton()}
  }else{
    state.t+=dt*parseFloat($("speed").value)*parseFloat($("fundamental").value);
    drawSeries();
  }
  if(state.playing)animationFrame=requestAnimationFrame(animationTick);else animationFrame=null;
}

function redraw(){
  if(["vibrating-string","heat-diffusion"].includes(labId))drawString();
  else if(["series-builder","epicycles-1d","epicycles-2d"].includes(labId))drawSeries();
  else if(["listen-convolution","frequency-scissors","noise-cancellation"].includes(labId))drawAudio();
  else if(labId==="series-to-transform")drawSeriesTransform();
  else if(["image-denoising","edge-finder","image-compression"].includes(labId))drawImages();
}
function resamplePoints(points,count){
  const d=[0];for(let i=1;i<points.length;i++)d[i]=d[i-1]+Math.hypot(points[i].re-points[i-1].re,points[i].im-points[i-1].im);
  const total=d[d.length-1]||1,out=[];for(let i=0;i<count;i++){const target=i/count*total;let j=1;while(j<d.length-1&&d[j]<target)j++;const f=(target-d[j-1])/Math.max(1e-8,d[j]-d[j-1]);out.push(complex(points[j-1].re*(1-f)+points[j].re*f,points[j-1].im*(1-f)+points[j].im*f))}
  return out;
}

function nextPowerOfTwo(n){let out=1;while(out<n)out*=2;return out}
function fft(re,im,inverse=false){
  const n=re.length;
  for(let i=1,j=0;i<n;i++){
    let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;
    if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}
  }
  for(let len=2;len<=n;len<<=1){
    const angle=(inverse?2:-2)*Math.PI/len,wlenR=Math.cos(angle),wlenI=Math.sin(angle);
    for(let i=0;i<n;i+=len){
      let wr=1,wi=0;
      for(let j=0;j<len/2;j++){
        const uR=re[i+j],uI=im[i+j],vR=re[i+j+len/2]*wr-im[i+j+len/2]*wi,vI=re[i+j+len/2]*wi+im[i+j+len/2]*wr;
        re[i+j]=uR+vR;im[i+j]=uI+vI;re[i+j+len/2]=uR-vR;im[i+j+len/2]=uI-vI;
        const nextWr=wr*wlenR-wi*wlenI;wi=wr*wlenI+wi*wlenR;wr=nextWr;
      }
    }
  }
  if(inverse)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n}
}
function getAudioContext(){
  if(!audioContext)audioContext=new(window.AudioContext||window.webkitAudioContext)();
  return audioContext.resume().then(()=>audioContext);
}
function createGeneratedSound(type,duration=2,rate=22050){
  const count=Math.floor(duration*rate),samples=new Float32Array(count);
  for(let i=0;i<count;i++){
    const t=i/rate,envelope=.72*(.55+.45*Math.sin(Math.PI*t/duration));
    if(type==="sweep")samples[i]=envelope*Math.sin(2*Math.PI*(170*t+1500*t*t/duration));
    else if(type==="pulse")samples[i]=envelope*(Math.sin(2*Math.PI*180*t)>0?.8:-.35);
    else if(type==="noise")samples[i]=envelope*(Math.random()*2-1)*.55;
    else samples[i]=envelope*(.5*Math.sin(2*Math.PI*220*t)+.3*Math.sin(2*Math.PI*330*t)+.2*Math.sin(2*Math.PI*440*t));
  }
  return samples;
}
function startAudioSource(samples,rate,normalize=true,gain=1){
  stopPlayback();
  return getAudioContext().then(ctx=>{
    const copy=new Float32Array(samples),peak=Math.max(.00001,...copy.map(Math.abs));
    const factor=(normalize?1/peak:1)*gain;
    for(let i=0;i<copy.length;i++)copy[i]*=factor;
    const buffer=ctx.createBuffer(1,copy.length,rate);buffer.copyToChannel(copy,0);
    const source=ctx.createBufferSource(),amp=ctx.createGain();source.buffer=buffer;amp.gain.value=1;source.connect(amp);amp.connect(ctx.destination);
    source.onended=()=>{if(state.playSource===source)state.playSource=null};
    state.playSource=source;source.start();return source;
  });
}
function stopPlayback(){if(state.playSource){try{state.playSource.stop()}catch{}state.playSource=null}}
function playGenerated(duration,rate,fn){
  const n=Math.floor(duration*rate),data=new Float32Array(n);for(let i=0;i<n;i++)data[i]=fn(i/rate);
  return startAudioSource(data,rate,true,parseFloat($("volume")?.value||35)/35);
}
function downsampleBuffer(buffer,maxSamples=65536){
  const input=buffer.getChannelData(0),step=Math.max(1,Math.ceil(input.length/maxSamples)),out=new Float32Array(Math.ceil(input.length/step));
  for(let i=0,j=0;i<input.length;i+=step,j++)out[j]=input[i];
  return{data:out,rate:buffer.sampleRate/step};
}
function setAudio(data,rate,status="Ready"){
  state.audio=new Float32Array(data);state.audioRate=rate;state.noisyAudio=null;state.outputAudio=null;
  state.audioSpectrum=audioSpectrum(state.audio);metricText("audioDuration",`${(data.length/rate).toFixed(2)} s`);
  metricText("audioRate",`${Math.round(rate)} Hz`);metricText("audioPeak",Math.max(...data.map(Math.abs)).toFixed(3));metricText("audioSamples",data.length.toLocaleString());
  metricText("audioStatus",status);metricText("filterState","Ready");drawAudio();
}
function audioSpectrum(samples){
  const n=Math.min(8192,nextPowerOfTwo(samples.length)),re=new Float64Array(n),im=new Float64Array(n);
  const hop=Math.max(1,Math.floor(samples.length/n));
  for(let i=0;i<n;i++){const j=Math.min(samples.length-1,i*hop);re[i]=(samples[j]||0)*(.5-.5*Math.cos(2*Math.PI*i/(n-1)))}
  fft(re,im);return{re,im,n};
}
function drawWaveCanvas(id,samples,dark=false,color="#8a2be2"){
  if(!samples)return;
  const fit=canvasContext(id);if(!fit)return;
  const{ctx,w,h}=fit,R=plotFrame(ctx,w,h,dark);plotGrid(ctx,R,0,1,-1.1,1.1,dark);
  const N=Math.min(1500,samples.length);ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.beginPath();
  for(let i=0;i<N;i++){const index=Math.floor(i*(samples.length-1)/(N-1)),x=R.x+R.w*i/(N-1),y=R.y+R.h/2-(samples[index]||0)*R.h*.43;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}
  ctx.stroke();
}
function drawSpectrumCanvas(id,spectrum,rate){
  const fit=canvasContext(id);if(!fit)return;
  const{ctx,w,h}=fit,R=plotFrame(ctx,w,h,false);plotGrid(ctx,R,0,rate/2,0,1,false);
  if(!spectrum)return;
  const mags=[];for(let i=0;i<spectrum.n/2;i++)mags.push(Math.hypot(spectrum.re[i],spectrum.im[i]));
  const max=Math.max(.000001,...mags),N=Math.min(800,mags.length);ctx.strokeStyle="#8a2be2";ctx.lineWidth=1.5;ctx.beginPath();
  for(let j=0;j<N;j++){const i=Math.floor(j*(mags.length-1)/(N-1)),x=R.x+R.w*j/(N-1),y=R.y+R.h-(mags[i]/max)*R.h;j?ctx.lineTo(x,y):ctx.moveTo(x,y)}
  ctx.stroke();
}
function impulseResponse(kind,amount,rate){
  if(kind==="lowpass")return Float32Array.from([.2,.2,.2,.2,.2]);
  if(kind==="unstable")return Float32Array.from([1,amount,amount*amount,amount*amount*amount,amount**4]);
  const taps=kind==="echo"?[0,.18,.38,.62]:kind==="delay"?[0,.25,.5]:kind==="ring"?Array.from({length:12},(_,i)=>i*.035):kind==="comb"?Array.from({length:18},(_,i)=>i*.025):[0,.08,.16,.24];
  const length=Math.floor(Math.max(...taps)*rate)+1,h=new Float32Array(length);
  h[0]=1;
  for(let i=1;i<taps.length;i++){const pos=Math.round(taps[i]*rate);if(pos<length)h[pos]+=Math.pow(amount,i)*(kind==="ring"||kind==="comb"?(i%2?-1:1):1)}
  return h;
}
function convolveSparse(input,h){
  const taps=[];for(let i=0;i<h.length;i++)if(Math.abs(h[i])>1e-8)taps.push([i,h[i]]);
  const out=new Float32Array(input.length+h.length-1);
  for(const[offset,gain]of taps)for(let i=0;i<input.length;i++)out[i+offset]+=input[i]*gain;
  return out;
}
function filterAudio(input,rate,config){
  const n=nextPowerOfTwo(input.length),re=new Float64Array(n),im=new Float64Array(n);
  for(let i=0;i<input.length;i++)re[i]=input[i];fft(re,im);
  const bins=n/2;
  for(let k=0;k<=bins;k++){
    const f=k*rate/n,low=config.low||0,high=config.high||rate/2,soft=Math.max(1,config.soft||0),within=f>=low&&f<=high;
    let gain=1;
    if(config.type==="lowpass")gain=1/(1+Math.pow(f/Math.max(1,high),8));
    else if(config.type==="notch"||config.type==="cut")gain=within?(config.factor??.02):1;
    else if(config.type==="isolate")gain=within?1:.015;
    else if(config.type==="boost")gain=within?(config.gain||2):1;
    if(config.type==="softcut"||config.type==="notch"){
      const lower=Math.min(1,Math.max(0,(f-low)/soft)),upper=Math.min(1,Math.max(0,(high-f)/soft));
      const edge=Math.min(lower,upper);gain=1-(1-(config.factor??.02))*edge;
    }
    re[k]*=gain;im[k]*=gain;if(k>0&&k<bins){re[n-k]*=gain;im[n-k]*=gain}
  }
  fft(re,im,true);return Float32Array.from(re.slice(0,input.length));
}
function injectTone(input,rate,frequency,amplitude,start,end){
  const out=new Float32Array(input);
  for(let i=0;i<out.length;i++){const t=i/rate;if(t>=start&&t<=end){const edge=Math.min(1,(t-start)*35,(end-t)*35);out[i]+=amplitude*Math.max(0,edge)*Math.sin(2*Math.PI*frequency*t)}}
  return out;
}
function initAudio(){
  setAudio(createGeneratedSound($("audioSource").value),22050);
  $("audioSource").addEventListener("change",()=>setAudio(createGeneratedSound($("audioSource").value),22050,"Generated sound ready"));
  $("audioFile").addEventListener("change",async event=>{
    const file=event.target.files?.[0];if(!file)return;
    try{const ctx=await getAudioContext(),buffer=await ctx.decodeAudioData(await file.arrayBuffer()),decoded=downsampleBuffer(buffer);setAudio(decoded.data,decoded.rate,`Loaded ${file.name}`)}
    catch(error){metricText("audioStatus",`Could not decode audio: ${error.message}`)}
  });
  $("recordButton").addEventListener("click",toggleRecording);
  $("processButton").addEventListener("click",processAudio);
  $("playInput").addEventListener("click",()=>state.audio&&startAudioSource(state.noisyAudio||state.audio,state.audioRate,$("normalize").checked,parseFloat($("outputGain").value)));
  $("playOutput").addEventListener("click",()=>state.outputAudio&&startAudioSource(state.outputAudio,state.outputRate||state.audioRate,$("normalize").checked,parseFloat($("outputGain").value)));
  $("stopAudio").addEventListener("click",stopPlayback);
  for(const id of ["system","systemAmount","operation","cutLow","cutHigh","gain","softness","noiseHz","noiseAmp","noiseStart","noiseEnd","segmentStart","segmentEnd"])$(id)?.addEventListener("input",updateAudioLabels),$(id)?.addEventListener("change",updateAudioLabels);
  setupAudioSpectrumDrag();setupNoiseTimeDrag();
  updateAudioLabels();
}
function updateAudioLabels(){
  for(const id of ["systemAmount","cutLow","cutHigh","gain","softness","noiseHz","noiseAmp","noiseStart","noiseEnd","segmentStart","segmentEnd"]){const input=$(id),out=$(id+"Value");if(input&&out){let unit="";if(id.includes("Hz"))unit=" Hz";if(id.includes("Start")||id.includes("End"))unit=" s";out.textContent=(Number(input.value)%1?Number(input.value).toFixed(2):input.value)+unit}}
  drawAudio();
}
let recorder=null,recordedChunks=[];
async function toggleRecording(){
  const button=$("recordButton");
  if(recorder?.state==="recording"){recorder.stop();button.textContent="● RECORD";return}
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){metricText("audioStatus","Microphone recording is not supported in this browser.");return}
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:true});recorder=new MediaRecorder(stream);recordedChunks=[];
    recorder.ondataavailable=event=>{if(event.data.size)recordedChunks.push(event.data)};
    recorder.onstop=async()=>{try{const ctx=await getAudioContext(),data=await new Blob(recordedChunks).arrayBuffer(),buffer=await ctx.decodeAudioData(data),decoded=downsampleBuffer(buffer);setAudio(decoded.data,decoded.rate,"Microphone recording loaded")}catch(error){metricText("audioStatus",`Recording decode failed: ${error.message}`)}finally{stream.getTracks().forEach(track=>track.stop())}};
    recorder.start();button.textContent="■ STOP RECORDING";metricText("audioStatus","Recording microphone…");
  }catch(error){metricText("audioStatus",`Microphone unavailable: ${error.message}`)}
}
function processAudio(){
  if(!state.audio)return;
  if(labId==="listen-convolution"){
    const h=impulseResponse($("system").value,parseFloat($("systemAmount").value),state.audioRate);
    state.outputAudio=convolveSparse(state.audio,h);state.outputRate=state.audioRate;
  }else if(labId==="noise-cancellation"){
    const noisy=injectTone(state.audio,state.audioRate,parseFloat($("noiseHz").value),parseFloat($("noiseAmp").value),parseFloat($("noiseStart").value),parseFloat($("noiseEnd").value));
    state.noisyAudio=noisy;const lo=Math.min(parseFloat($("cutLow").value),parseFloat($("cutHigh").value)),hi=Math.max(parseFloat($("cutLow").value),parseFloat($("cutHigh").value));
    const start=Math.min(noisy.length-1,Math.floor(parseFloat($("noiseStart").value)*state.audioRate)),end=Math.max(start+1,Math.min(noisy.length,Math.floor(parseFloat($("noiseEnd").value)*state.audioRate)));
    state.outputAudio=new Float32Array(noisy);state.outputAudio.set(filterAudio(noisy.slice(start,end),state.audioRate,{type:"notch",low:lo,high:hi,soft:100,factor:.005}),start);
  }else{
    const low=Math.min(parseFloat($("cutLow").value),parseFloat($("cutHigh").value)),high=Math.max(parseFloat($("cutLow").value),parseFloat($("cutHigh").value));
    const operation=$("operation").value;
    const start=Math.min(state.audio.length-1,Math.floor(parseFloat($("segmentStart").value)*state.audioRate)),end=Math.max(start+1,Math.min(state.audio.length,Math.floor(parseFloat($("segmentEnd").value)*state.audioRate)));
    state.outputAudio=new Float32Array(state.audio);state.outputAudio.set(filterAudio(state.audio.slice(start,end),state.audioRate,{type:operation==="cut"?"notch":operation,low,high,gain:parseFloat($("gain").value),soft:parseFloat($("softness").value),factor:.03}),start);
  }
  state.outputRate=state.audioRate;state.outputSpectrum=audioSpectrum(state.outputAudio);
  metricText("outputDuration",`${(state.outputAudio.length/state.outputRate).toFixed(2)} s`);
  const outputPeak=Math.max(...state.outputAudio.map(Math.abs));
  metricText("outputPeak",outputPeak.toFixed(3));
  metricText("filterState",outputPeak>1?($("normalize").checked?"Peak exceeds ±1; playback is normalized.":"Peak exceeds ±1; playback may clip."):`Processed ${state.outputAudio.length.toLocaleString()} samples`);
  drawAudio();
}
function drawAudio(){
  if(!state.audio)return;
  drawWaveCanvas("audioWave",state.audio,false,"#8a2be2");
  drawSpectrumCanvas("audioSpectrum",state.audioSpectrum,state.audioRate);
  drawSpectrumBand();
  drawWaveCanvas("noisyWave",state.noisyAudio||state.audio,false,"#ff5b5b");
  drawNoiseTimeMarkers();
  drawWaveCanvas("outputWave",state.outputAudio||new Float32Array(2),false,"#277c63");
  drawImpulse();
}
function drawImpulse(){
  if(labId!=="listen-convolution")return;
  const fit=canvasContext("impulsePlot");if(!fit)return;
  const{ctx,w,h}=fit,R=plotFrame(ctx,w,h,false),amount=parseFloat($("systemAmount").value),response=impulseResponse($("system").value,amount,state.audioRate),max=Math.max(.1,...response.map(Math.abs)),visible=Math.min(response.length,1200);
  plotGrid(ctx,R,0,visible,-max*1.2,max*1.2,false);ctx.strokeStyle="#8a2be2";ctx.lineWidth=1;
  const zero=R.y+R.h/2;
  for(let i=0;i<visible;i++){const x=R.x+i/visible*R.w,y=R.y+R.h/2-(response[i]/(max*2.4))*R.h;ctx.beginPath();ctx.moveTo(x,zero);ctx.lineTo(x,y);ctx.stroke()}
  metricText("tapCount",String(response.length));metricText("nonzeroTaps",String(response.reduce((count,value)=>count+(Math.abs(value)>1e-8),0)));metricText("impulseSum",response.reduce((a,b)=>a+Math.abs(b),0).toFixed(2));
}
function drawSpectrumBand(){
  if(!state.audio||!$("cutLow"))return;
  const fit=canvasContext("audioSpectrum");if(!fit)return;
  const{ctx,w,h}=fit,R={x:38,y:12,w:w-50,h:h-34},max=state.audioRate/2;
  const low=Math.min(parseFloat($("cutLow").value),parseFloat($("cutHigh").value)),high=Math.max(parseFloat($("cutLow").value),parseFloat($("cutHigh").value));
  const x1=R.x+Math.min(1,low/max)*R.w,x2=R.x+Math.min(1,high/max)*R.w;
  ctx.fillStyle="rgba(255,91,91,.12)";ctx.fillRect(x1,R.y,x2-x1,R.h);
  ctx.strokeStyle="#ff5b5b";ctx.lineWidth=2;
  for(const x of [x1,x2]){ctx.beginPath();ctx.moveTo(x,R.y);ctx.lineTo(x,R.y+R.h);ctx.stroke()}
}
function drawNoiseTimeMarkers(){
  if(labId!=="noise-cancellation"||!state.audio)return;
  const fit=canvasContext("noisyWave");if(!fit)return;
  const{ctx,w,h}=fit,R={x:38,y:12,w:w-50,h:h-34},duration=state.audio.length/state.audioRate;
  const values=[parseFloat($("noiseStart").value),parseFloat($("noiseEnd").value)];
  ctx.strokeStyle="#ff5b5b";ctx.lineWidth=2;ctx.setLineDash([4,3]);
  for(const v of values){const x=R.x+v/duration*R.w;ctx.beginPath();ctx.moveTo(x,R.y);ctx.lineTo(x,R.y+R.h);ctx.stroke()}
  ctx.setLineDash([]);
}
function setupAudioSpectrumDrag(){
  const canvas=$("audioSpectrum");if(!canvas||!$("cutLow"))return;
  let active=null;
  const frequencyAt=e=>{const r=canvas.getBoundingClientRect();return Math.max(0,Math.min(state.audioRate/2,(e.clientX-r.left-38)/(r.width-50)*(state.audioRate/2)))};
  canvas.addEventListener("pointerdown",e=>{
    const low=parseFloat($("cutLow").value),high=parseFloat($("cutHigh").value),f=frequencyAt(e);
    active=Math.abs(f-low)<Math.abs(f-high)?"cutLow":"cutHigh";canvas.setPointerCapture(e.pointerId);updateFrequency(e);
  });
  const updateFrequency=e=>{if(!active)return;const input=$(active);input.value=Math.max(Number(input.min),Math.min(Number(input.max),Math.round(frequencyAt(e)/Number(input.step))*Number(input.step)));input.dispatchEvent(new Event("input",{bubbles:true}))};
  canvas.addEventListener("pointermove",updateFrequency);canvas.addEventListener("pointerup",()=>active=null);canvas.addEventListener("pointercancel",()=>active=null);
}
function setupNoiseTimeDrag(){
  const canvas=$("noisyWave");if(!canvas||labId!=="noise-cancellation")return;
  let active=null;
  const timeAt=e=>{const r=canvas.getBoundingClientRect(),duration=state.audio.length/state.audioRate;return Math.max(0,Math.min(duration,(e.clientX-r.left-38)/(r.width-50)*duration))};
  const update=e=>{if(!active)return;const input=$(active);input.value=Math.max(Number(input.min),Math.min(Number(input.max),Math.round(timeAt(e)/Number(input.step))*Number(input.step)));input.dispatchEvent(new Event("input",{bubbles:true}))};
  canvas.addEventListener("pointerdown",e=>{const t=timeAt(e),start=parseFloat($("noiseStart").value),end=parseFloat($("noiseEnd").value);active=Math.abs(t-start)<Math.abs(t-end)?"noiseStart":"noiseEnd";canvas.setPointerCapture(e.pointerId);update(e)});
  canvas.addEventListener("pointermove",update);canvas.addEventListener("pointerup",()=>active=null);canvas.addEventListener("pointercancel",()=>active=null);
}

function pulseValue(shape,t,a){
  if(shape==="triangle")return Math.max(0,1-Math.abs(t)/a);
  if(shape==="gaussian")return Math.exp(-Math.pow(t/(a*.55),2));
  return Math.abs(t)<=a?1:0;
}
function pulseTransform(shape,omega,a){
  const steps=500,lo=-Math.max(4*a,4),hi=-lo,dt=(hi-lo)/steps;let re=0,im=0;
  for(let i=0;i<steps;i++){const t=lo+(i+.5)*dt,v=pulseValue(shape,t,a),phase=omega*t;re+=v*Math.cos(phase)*dt;im-=v*Math.sin(phase)*dt}
  return Math.hypot(re,im);
}
function drawSeriesTransform(){
  const T=parseFloat($("period").value),a=parseFloat($("halfWidth").value),maxW=parseFloat($("omegaMax").value),shape=$("pulseShape").value,omega0=2*Math.PI/T;
  metricText("omega0",omega0.toFixed(3));metricText("deltaOmega",omega0.toFixed(3));metricText("sampleCount",String(Math.floor(2*maxW/omega0)+1));
  const range=Math.max(4,T*.6);
  drawFunction("periodPlot",t=>{
    let total=0;for(let m=-3;m<=3;m++)total+=pulseValue(shape,t-m*T,a);return total;
  },{xMin:-range,xMax:range,yMin:-.2,yMax:1.4,color:"#8a2be2",fill:true});
  const fit=canvasContext("spectrumPlot");if(!fit)return;
  const{ctx,w,h}=fit,R=plotFrame(ctx,w,h,false),{X,Y}=plotGrid(ctx,R,-maxW,maxW,0,Math.max(1,pulseTransform(shape,0,a)*1.2));
  ctx.beginPath();for(let i=0;i<=300;i++){const omega=-maxW+2*maxW*i/300,v=pulseTransform(shape,omega,a);i?ctx.lineTo(X(omega),Y(v)):ctx.moveTo(X(omega),Y(v))}
  ctx.strokeStyle="#8a2be2";ctx.lineWidth=2;ctx.stroke();
  for(let k=Math.ceil(-maxW/omega0);k<=Math.floor(maxW/omega0);k++){
    const omega=k*omega0,v=pulseTransform(shape,omega,a);ctx.strokeStyle=k===0?"#ff5b5b":"#b9a2d0";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(X(omega),Y(0));ctx.lineTo(X(omega),Y(v));ctx.stroke();
  }
}
function initTransform(){
  if(labId==="series-to-transform"){
    for(const id of ["period","halfWidth","omegaMax","pulseShape"])$(id).addEventListener("input",drawSeriesTransform),$(id).addEventListener("change",drawSeriesTransform);
    $("animateButton").addEventListener("click",toggleAnimation);$("resetButton").addEventListener("click",()=>{$("period").value=6;state.playing=false;syncAnimateButton();drawSeriesTransform()});
    drawSeriesTransform();return;
  }
  state.cleanImage=createScene($("scene").value);state.noisyImage=null;state.resultImage=null;
  if(labId==="image-denoising"){
    $("imageErrorLabel").textContent="Denoised RMSE";$("noiseErrorLabel").textContent="Noisy RMSE";$("keptMetricLabel").textContent="Average mask weight";$("ratioMetricLabel").textContent="Image dimensions";
  }else if(labId==="edge-finder"){
    $("imageErrorLabel").textContent="Edge energy";$("noiseErrorLabel").textContent="Filter weight";$("keptMetricLabel").textContent="Cutoff radius";
  }else{
    $("imageErrorLabel").textContent="Reconstruction RMSE";$("noiseErrorLabel").textContent="Raw size";$("keptMetricLabel").textContent="Kept coefficients";$("ratioMetricLabel").textContent="Estimated ratio";
  }
  $("scene").addEventListener("change",()=>{state.cleanImage=createScene($("scene").value);state.noisyImage=null;runImageLab()});
  $("imageFile").addEventListener("change",loadImageFile);
  $("processButton").addEventListener("click",runImageLab);
  for(const id of ["noiseType","noiseAmount","filterType","cutoff","notchWidth","softness","edgeStrength","threshold","invert","method","colorMode","keepRatio","quantization"])$(id)?.addEventListener("input",()=>metricText("filterStatus","Settings changed — run the transform to update the result."));
  runImageLab();
}
function createScene(type){
  const n=64,out=new Uint8ClampedArray(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4,u=x/n,v=y/n;let r,g,b;
    if(type==="stripes"){
      const band=Math.floor((u*5+v*2)*2)%2;r=band?244:44;g=band?176:78;b=band?68:150;
    }else if(type==="portrait"){
      const face=(x-32)**2/420+(y-28)**2/680<1,shirt=y>43&&Math.abs(x-32)<26;
      if(face){r=242;g=187;b=145}else if(shirt){r=87;g=45;b=125}else if(y<16){r=55;g=38;b=82}else{r=70+Math.floor(v*80);g=112+Math.floor(u*50);b=152}
    }else{
      const sky=v<.64,sun=(x-45)**2+(y-14)**2<45,mountain=Math.abs(y-(34+Math.sin(x*.17)*5+Math.sin(x*.39)*2))<4;
      if(sun){r=255;g=216;b=96}else if(sky){r=75+Math.floor(v*90);g=126+Math.floor(v*60);b=183+Math.floor(v*40)}
      else if(mountain){r=48;g=68;b=94}else{r=46+Math.floor(u*35);g=106+Math.floor(u*35);b=78}
      if((x%16<2||y%16<2)&&type==="geometry"){r=239;g=231;b=215}
    }
    out[i]=r;out[i+1]=g;out[i+2]=b;out[i+3]=255;
  }
  return out;
}
async function loadImageFile(event){
  const file=event.target.files?.[0];if(!file)return;
  try{
    const url=URL.createObjectURL(file),img=new Image();
    await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error("The selected image could not be decoded."));img.src=url});
    URL.revokeObjectURL(url);
    const canvas=document.createElement("canvas");canvas.width=64;canvas.height=64;const ctx=canvas.getContext("2d");
    ctx.drawImage(img,0,0,64,64);state.cleanImage=new Uint8ClampedArray(ctx.getImageData(0,0,64,64).data);state.noisyImage=null;runImageLab();
  }catch(error){metricText("filterStatus",error.message)}
}
function putImage(id,data){
  const canvas=$(id);if(!canvas||!data)return;
  canvas.width=64;canvas.height=64;
  canvas.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(data),64,64),0,0);
}
function fft2d(re,im,n,inverse=false){
  for(let y=0;y<n;y++)fft(re.subarray(y*n,(y+1)*n),im.subarray(y*n,(y+1)*n),inverse);
  const colR=new Float64Array(n),colI=new Float64Array(n);
  for(let x=0;x<n;x++){
    for(let y=0;y<n;y++){colR[y]=re[y*n+x];colI[y]=im[y*n+x]}
    fft(colR,colI,inverse);
    for(let y=0;y<n;y++){re[y*n+x]=colR[y];im[y*n+x]=colI[y]}
  }
}
function pixelChannel(image,channel){
  const result=new Float64Array(64*64);for(let i=0;i<4096;i++)result[i]=image[i*4+channel];return result;
}
function spectrumOf(image){
  const re=pixelChannel(image,0),im=new Float64Array(re.length);fft2d(re,im,64);
  return{re,im,mag:Float64Array.from(re,(v,i)=>Math.hypot(v,im[i]))};
}
function centeredIndex(i,n){return i<=n/2?i:i-n}
function radialMask(x,y,cutoff,soft,highpass=false){
  const radius=Math.hypot(centeredIndex(x,64),centeredIndex(y,64));
  const low=Math.max(0,Math.min(1,(cutoff+soft-radius)/Math.max(1,soft*2)));
  const smooth=low*low*(3-2*low);return highpass?1-smooth:smooth;
}
function imageNotchMask(x,y,width){
  const targets=[[8,0],[-8,0],[0,6],[0,-6]],fx=centeredIndex(x,64),fy=centeredIndex(y,64);
  let mask=1;for(const[tx,ty]of targets){const d=Math.hypot(fx-tx,fy-ty);if(d<width)mask*=Math.min(1,d/Math.max(.5,width))}
  return mask;
}
function filteredImage(image,maskFn){
  const out=new Uint8ClampedArray(64*64*4),magSpectrum=new Float64Array(4096);
  for(let c=0;c<3;c++){
    const re=pixelChannel(image,c),im=new Float64Array(4096);fft2d(re,im,64);
    for(let y=0;y<64;y++)for(let x=0;x<64;x++){
      const i=y*64+x,mag=Math.hypot(re[i],im[i]);if(c===0)magSpectrum[i]=mag;
      const m=maskFn(x,y,mag);re[i]*=m;im[i]*=m;
    }
    fft2d(re,im,64,true);
    for(let i=0;i<4096;i++)out[i*4+c]=Math.max(0,Math.min(255,re[i]));
  }
  for(let i=0;i<4096;i++)out[i*4+3]=255;
  return{image:out,spectrum:magSpectrum};
}
function makeNoisyImage(image,type,amount){
  const out=new Uint8ClampedArray(image),scale=amount/100*125;let seed=1234567;
  const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const i=(y*64+x)*4,grain=(random()+random()+random()-1.5)*scale;
    let periodic=0;if(type==="periodic"||type==="mixed")periodic=scale*.7*(Math.sin(2*Math.PI*8*x/64)+Math.sin(2*Math.PI*6*y/64));
    const noise=type==="gaussian"?grain:type==="periodic"?periodic:periodic+grain;
    for(let c=0;c<3;c++)out[i+c]=Math.max(0,Math.min(255,image[i+c]+noise));
  }
  return out;
}
function createMaskImage(maskFn){
  const img=new Uint8ClampedArray(64*64*4);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){const i=(y*64+x)*4,v=Math.round(Math.max(0,Math.min(1,maskFn(x,y)))*255);img[i]=v;img[i+1]=Math.round(v*.8);img[i+2]=Math.round(255-v*.5);img[i+3]=255}
  return img;
}
function drawSpectrumImage(id,mag){
  const canvas=$(id);if(!canvas||!mag)return;
  let max=0;for(const v of mag)if(v>max)max=v;
  const img=new Uint8ClampedArray(64*64*4);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const sx=(x+32)%64,sy=(y+32)%64,v=Math.log1p(mag[sy*64+sx])/Math.log1p(max||1),i=(y*64+x)*4;
    img[i]=Math.round(30+210*v);img[i+1]=Math.round(15+145*v);img[i+2]=Math.round(45+210*v);img[i+3]=255;
  }
  putImage(id,img);
}
function imageRmse(a,b){
  let total=0;for(let i=0;i<a.length;i+=4)for(let c=0;c<3;c++)total+=(a[i+c]-b[i+c])**2;
  return Math.sqrt(total/(64*64*3));
}
function makeErrorImage(a,b){
  const out=new Uint8ClampedArray(a.length);for(let i=0;i<a.length;i+=4){const d=Math.min(255,Math.hypot(a[i]-b[i],a[i+1]-b[i+1],a[i+2]-b[i+2])*2);out[i]=d;out[i+1]=Math.round(d*.35);out[i+2]=Math.round(40+d*.4);out[i+3]=255}return out;
}
function runImageLab(){
  if(!state.cleanImage)return;
  const image=state.cleanImage;
  putImage("cleanImage",image);
  if(labId==="image-denoising"){
    const type=$("noiseType").value,amount=parseFloat($("noiseAmount").value),noisy=makeNoisyImage(image,type,amount);
    state.noisyImage=noisy;putImage("noisyImage",noisy);
    let mask;
    if($("filterType").value==="notch")mask=(x,y)=>imageNotchMask(x,y,parseFloat($("notchWidth").value));
    else mask=(x,y)=>radialMask(x,y,parseFloat($("cutoff").value),parseFloat($("softness").value));
    const result=filteredImage(noisy,mask);state.resultImage=result.image;
    putImage("resultImage",result.image);putImage("maskImage",createMaskImage(mask));drawSpectrumImage("spectrumImage",result.spectrum);
    putImage("errorImage",makeErrorImage(image,result.image));
    let maskWeight=0;for(let y=0;y<64;y++)for(let x=0;x<64;x++)maskWeight+=mask(x,y);
    metricText("noiseError",imageRmse(image,noisy).toFixed(2));metricText("imageError",imageRmse(image,result.image).toFixed(2));metricText("keptMetric",(maskWeight/4096).toFixed(3));
    metricText("ratioMetric","64 × 64 px");
    metricText("filterStatus","Image processed");
    return;
  }
  if(labId==="edge-finder"){
    const cutoff=parseFloat($("cutoff").value),soft=parseFloat($("softness").value),mask=(x,y)=>radialMask(x,y,cutoff,soft,true);
    const result=filteredImage(image,mask),edge=new Uint8ClampedArray(result.image.length),strength=parseFloat($("edgeStrength").value),threshold=parseFloat($("threshold").value)*2.55;
    let sum=0;
    for(let i=0;i<result.image.length;i+=4){
      const v=Math.hypot(result.image[i],result.image[i+1],result.image[i+2])/Math.sqrt(3);sum+=v*v;
      let value=Math.max(0,(v-threshold)*strength);if($("invert").checked)value=255-value;
      edge[i]=edge[i+1]=edge[i+2]=Math.min(255,value);edge[i+3]=255;
    }
    state.resultImage=edge;putImage("resultImage",edge);putImage("maskImage",createMaskImage(mask));drawSpectrumImage("spectrumImage",result.spectrum);
    putImage("errorImage",makeErrorImage(image,edge));metricText("imageError",Math.sqrt(sum/(64*64)).toFixed(2));
    let maskWeight=0;for(let y=0;y<64;y++)for(let x=0;x<64;x++)maskWeight+=mask(x,y);
    metricText("noiseError",(maskWeight/4096).toFixed(3));metricText("keptMetric",`${cutoff} px`);metricText("ratioMetric",`${soft} px softness`);
    metricText("filterStatus","Edges extracted");
    return;
  }
  runCompression(image);
}
function runCompression(image){
  const n=64,channels=$("colorMode").value==="gray"?1:3,data=[];
  if(channels===1){const gray=new Float64Array(n*n);for(let i=0;i<n*n;i++)gray[i]=.299*image[i*4]+.587*image[i*4+1]+.114*image[i*4+2];data.push(gray)}
  else for(let c=0;c<3;c++)data.push(pixelChannel(image,c));
  const transformed=data.map(input=>{const re=new Float64Array(input),im=new Float64Array(n*n);fft2d(re,im,n);return{re,im}});
  const entries=[];
  for(let c=0;c<channels;c++)for(let i=0;i<n*n;i++)entries.push({c,i,mag:Math.hypot(transformed[c].re[i],transformed[c].im[i])});
  const total=entries.length,keep=Math.max(1,Math.floor(total*parseFloat($("keepRatio").value)/100));
  if($("method").value==="largest")entries.sort((a,b)=>b.mag-a.mag);
  else entries.sort((a,b)=>{
    const ra=Math.hypot(centeredIndex(a.i%64,64),centeredIndex(Math.floor(a.i/64),64));
    const rb=Math.hypot(centeredIndex(b.i%64,64),centeredIndex(Math.floor(b.i/64),64));return ra-rb;
  });
  const mask=new Uint8Array(total);for(let j=0;j<keep;j++){const e=entries[j];mask[e.c*n*n+e.i]=1}
  const quant=parseFloat($("quantization").value),out=new Uint8ClampedArray(64*64*4),maskVisual=new Uint8ClampedArray(64*64*4);
  for(let c=0;c<channels;c++){
    const{re,im}=transformed[c];
    for(let i=0;i<n*n;i++){
      if(!mask[c*n*n+i]){re[i]=0;im[i]=0}
      else if(quant>1){re[i]=Math.round(re[i]/quant)*quant;im[i]=Math.round(im[i]/quant)*quant}
    }
    fft2d(re,im,n,true);
    for(let i=0;i<n*n;i++)out[i*4+c]=Math.max(0,Math.min(255,re[i]));
  }
  for(let i=0;i<n*n;i++){
    if(channels===1)out[i*4+1]=out[i*4+2]=out[i*4];
    out[i*4+3]=255;
    const count=(mask[i]?1:0)+(channels===3&&mask[n*n+i]?1:0)+(channels===3&&mask[2*n*n+i]?1:0);
    const v=count?100+count*50:10;maskVisual[i*4]=30;maskVisual[i*4+1]=v;maskVisual[i*4+2]=v;maskVisual[i*4+3]=255;
  }
  state.resultImage=out;putImage("resultImage",out);putImage("maskImage",maskVisual);putImage("errorImage",makeErrorImage(image,out));
  const spectrum=spectrumOf(image);drawSpectrumImage("spectrumImage",spectrum.mag);
  metricText("imageError",imageRmse(image,out).toFixed(2));metricText("keptMetric",`${keep.toLocaleString()} / ${total.toLocaleString()}`);
  const raw=64*64*channels,estimate=keep*8;metricText("ratioMetric",`${(raw/estimate).toFixed(1)}:1 est.`);
  metricText("noiseError",`${raw.toLocaleString()} B`);
  metricText("filterStatus","Image compressed");
}
function drawImages(){if(state.cleanImage)runImageLab()}
