"use strict";
const lines = [
  "Snowflakes, snowflakes", "Dance all around.", "Snowflakes, snowflakes", "Touch the ground.",
  "Snowflakes, snowflakes", "In the air.", "Snowflakes, snowflakes", "Everywhere!"
];
let serial = 0;
const poem = lines.map(line => line.split(" ").map(token => {
  const [,text,punc] = token.match(/^([A-Za-z]+)([,.!]?)$/);
  return {id:serial++,text,punc};
}));
const words = poem.flat();
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const ico = name => '<svg class="icon" aria-hidden="true"><use href="#'+name+'"/></svg>';
const btn = (act,label,icon="",primary=false,disabled=false) =>
  '<button data-action="'+act+'"'+(primary?' class="primary"':'')+(disabled?' disabled':'')+'>'+(icon?ico(icon):'')+label+'</button>';
const titles = ["Melt the ice","Disappearing words","Catch the words","Catch the words","Snowflake challenge","You are a Snowflake Star!"];
const navLabels = ["Melt the ice","Disappearing words","Catch · Part 1","Catch · Part 2","Snowflake challenge"];
const instructions = ["Rub the ice away to discover the poem!","Read the poem. Tap a word to make it disappear!","Catch the words and put them in the correct order!","Can you finish the poem?","Can you say the poem by heart?","Great job! You practised your winter poem!"];
const captions = ["Use your magic mitten.","Can you remember the missing words?","Part 1 of 2","Part 2 of 2","Tap a snowflake if you need help.",""];
const media = $("#voice");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let stage = 0, soundEffects = true, snowfall = !reduced.matches, context, activeClip = "", frame, iceObserver, dragItem;
const pic = new Image();
pic.src="assets/images/frozen-window.webp";
const scratch = document.createElement("canvas");
scratch.width=384; scratch.height=320;
const mask = scratch.getContext("2d",{willReadFrequently:true});
function shuffle(ids) {
  const result=[...ids];
  for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
  return result;
}
function puzzle(part, previous=[]) {
  const rows=poem.slice(part*4,part*4+4);
  const target=rows.flat().map(w=>w.id);
  let bank=shuffle(target);
  const sequence=ids=>ids.map(id=>words[id].text.toLowerCase()).join(" ");
  while(sequence(bank)===sequence(target)||sequence(bank)===sequence(previous))bank=shuffle(target);
  return {rows,target,bank,slots:target.map(()=>null),solved:false,bad:new Set(),feedback:""};
}
function initial() {return {cleared:false,percent:0,listened:false,hidden:new Set(),puzzles:[puzzle(0),puzzle(1)],shown:new Set(),hints:new Set(),done:new Set(),showedPoem:false};}
let state=initial();
function announce(message){$("#announce").textContent=message;}
function stop(){
  media.pause();cancelAnimationFrame(frame);activeClip="";
  $$(".lit").forEach(el=>el.classList.remove("lit"));
  const stopButton=$('[data-action="stop"]');if(stopButton)stopButton.disabled=true;
}
function highlight(){
  const stamps=lineStarts[activeClip];
  let line=-1;
  if(stamps)line=stamps.findLastIndex(t=>t<=media.currentTime)+(activeClip==="part-2"?4:0);
  else if(activeClip.startsWith("line-"))line=Number(activeClip.slice(5))-1;
  $$("[data-line]").forEach(el=>el.classList.toggle("lit",Number(el.dataset.line)===line));
  if(!media.paused)frame=requestAnimationFrame(highlight);
}
async function listen(id){
  stop();activeClip=id;media.src=recordings[id];
  const stopButton=$('[data-action="stop"]');if(stopButton)stopButton.disabled=false;
  try{
    await media.play();
    if(activeClip!==id)return;
    if(id==="poem" && stage===0){state.listened=true;const el=$('[data-action="listen"]');if(el)el.innerHTML=ico("repeat")+"Listen again";}
    highlight();
  }catch(error){if(error.name!=="AbortError" && activeClip===id){stop();const el=$(".notice");if(el)el.textContent="The audio could not play. Tap Listen to try again.";}}
}
media.addEventListener("ended",stop);
function sound(kind){
  if(!soundEffects)return;
  try{
    context??=new (window.AudioContext||window.webkitAudioContext)();
    if(context.state==="suspended")context.resume().catch(()=>{});
    const t=context.currentTime;
    if(kind==="rub"){
      const buffer=context.createBuffer(1,Math.ceil(context.sampleRate*.13),context.sampleRate);
      const data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.exp(-5*i/data.length);
      const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
      source.buffer=buffer;filter.type="lowpass";filter.frequency.value=1700;gain.gain.value=.10;
      source.connect(filter).connect(gain).connect(context.destination);source.start();return;
    }
    const notes={hide:[740,540],show:[640,890],card:[380],right:[620,780,930],hint:[1050],finish:[523,660,784,1047]}[kind]||[620];
    notes.forEach((f,i)=>{const osc=context.createOscillator(),gain=context.createGain(),start=t+i*.085;
      osc.type="sine";osc.frequency.value=f;gain.gain.setValueAtTime(.0001,start);
      gain.gain.exponentialRampToValueAtTime(kind==="card"?.032:.045,start+.007);
      gain.gain.exponentialRampToValueAtTime(.0001,start+(kind==="card"?.07:.32));
      osc.connect(gain).connect(context.destination);osc.start(start);osc.stop(start+.34);
    });
  }catch{/* Visual feedback also works when the audio device is unavailable. */}
}
function settings(){
  $("#fx").innerHTML=ico(soundEffects?"speaker":"soundoff");$("#fx").setAttribute("aria-pressed",soundEffects);
  $("#snowToggle").innerHTML=ico("flake");$("#snowToggle").setAttribute("aria-pressed",snowfall);$("#snow").hidden=!snowfall;
}
$("#fx").onclick=()=>{soundEffects=!soundEffects;settings()};
$("#snowToggle").onclick=()=>{snowfall=!snowfall;settings()};
for(let i=0;i<36;i++){const dot=document.createElement("i");const k=Math.random(),size=(1+Math.random()*3)+"px";
  Object.assign(dot.style,{left:(i%4===0?100*k:i%2?7*k:100-7*k)+"%",width:size,height:size,opacity:.2+k*.6});
  dot.style.setProperty("--dur",12+k*21+"s");dot.style.setProperty("--delay",-Math.random()*30+"s");$("#snow").append(dot);
}
settings();
function navigation(){
  $(".journey").innerHTML=navLabels.map((s,i)=>'<button data-go="'+i+'" aria-label="'+titles[i]+(i===2||i===3?' — '+captions[i]:'')+'"'+(stage===i?' aria-current="step"':'')+' class="'+(state.done.has(i)?'done':'')+'">'+ico("flake")+'<span>'+s+'</span></button>').join("");
  const canNext=stage===0?state.cleared:stage===2||stage===3?state.puzzles[stage-2].solved:true;
  $("#paging").innerHTML=stage===5?btn("start","Back to start","back"):btn("back","Back","back",false,stage===0)+btn("next",stage===3?"Final challenge":stage===4?"I did it!":"Next","right",true,!canNext);
}
function poemHTML(mode){
  return '<div class="poem '+(mode==="listen"?'listen-poem':mode)+'">'+(mode!=="challenge"?'<h2>Snowflakes, Snowflakes</h2>':'')+poem.map((row,i)=>{
    const lineButton=mode==="listen"?'<button class="line-listen" data-audio="line-'+(i+1)+'" aria-label="Listen to line '+(i+1)+'">'+ico("speaker")+'</button>':'';
    return '<div data-line="'+i+'" class="line '+(i===4?'verse':'')+'">'+lineButton+row.map((w,j)=>{
      if(mode==="listen")return '<span>'+w.text+w.punc+'</span>';
      const hidden=mode==="hide"?state.hidden.has(w.id):!state.shown.has(w.id);
      const label=hidden?'Show word '+(j+1)+' in line '+(i+1):'Hide '+w.text;
      return '<span class="token"><button data-word="'+w.id+'" aria-label="'+label+'" class="word '+(hidden?(mode==="hide"?"hidden-word":"covered"):"")+'"><span class="letters" aria-hidden="true">'+w.text+'</span>'+(mode==="challenge"?'<span class="word-flake">'+ico("flake")+'</span>':'')+'</button>'+w.punc+'</span>';
    }).join("")+'</div>';
  }).join("")+'</div>';
}
function paintWords(){
  $$("[data-word]").forEach(el=>{
    const id=Number(el.dataset.word),hidden=stage===1?state.hidden.has(id):!state.shown.has(id);
    el.classList.toggle(stage===1?"hidden-word":"covered",hidden);
    const line=Number(el.closest("[data-line]").dataset.line);
    el.setAttribute("aria-label",hidden?"Show word "+(poem[line].findIndex(w=>w.id===id)+1)+" in line "+(line+1):"Hide "+words[id].text);
  });
  const count=$(".counter");if(count)count.textContent=stage===1?"Words hidden: "+state.hidden.size+" / "+words.length:"Hints used: "+state.hints.size;
}
function dust(el){
  if(reduced.matches)return;
  const scene=$(".scene"),rect=scene.getBoundingClientRect(),at=el.getBoundingClientRect();
  for(let i=0;i<8;i++){const p=document.createElement("i");p.className="particle";const a=Math.PI*2*i/8;
    Object.assign(p.style,{width:"3px",height:"3px",left:at.x-rect.x+at.width/2+"px",top:at.y-rect.y+at.height/2+"px"});
    p.style.setProperty("--dx",Math.cos(a)*25+"px");p.style.setProperty("--dy",Math.sin(a)*18+"px");scene.append(p);p.onanimationend=()=>p.remove();}
}
function puzzleHTML(){
  const p=state.puzzles[stage-2];let index=0;
  return '<div class="build"><div class="slots">'+p.rows.map((row,r)=>'<div class="slot-line" data-line="'+(r+(stage===3?4:0))+'">'+row.map((w,c)=>{
    const n=index++,id=p.slots[n],placed=id!==null;
    const value=placed?(p.solved?w.text:words[id].text):"";
    return '<span class="slot-wrap"><button class="slot '+(placed?'filled ':'')+(p.bad.has(n)?'bad ':'')+(p.solved?'good':'')+'" data-slot="'+n+'" aria-label="Line '+(r+1)+', word '+(c+1)+(placed?', '+value:', empty')+'" draggable="'+(placed&&!p.solved)+'"'+(p.solved?' disabled':'')+'>'+value+'</button>'+w.punc+'</span>';
  }).join("")+'</div>').join("")+'</div><div class="bank" aria-label="Word bank">'+p.bank.map(id=>'<button class="chip '+(p.slots.includes(id)?'used':'')+'" data-chip="'+id+'" draggable="true">'+words[id].text+'</button>').join("")+'</div></div>';
}
function patchPuzzle(focus){
  const scene=$(".scene");scene.innerHTML=puzzleHTML();
  const p=state.puzzles[stage-2];$(".notice").textContent=p.feedback;
  $('[data-action="check"]').disabled=p.solved;$('[data-action="hint"]').disabled=p.solved;
  navigation();if(focus)scene.querySelector(focus)?.focus({preventScroll:true});
}
function place(id,target){
  const p=state.puzzles[stage-2];if(p.solved||target<0||!p.bank.includes(id))return;
  const old=p.slots.indexOf(id);
  if(old>=0)p.slots[old]=p.slots[target];
  p.slots[target]=id;p.bad.clear();p.feedback="";sound("card");patchPuzzle('[data-slot="'+target+'"]');
}
function readControls(label){return btn("listen",label,"speaker",true)+btn("stop","Stop","stop",false,!activeClip);}
function render(){
  if(iceObserver){iceObserver.disconnect();iceObserver=null;}
  const copyTitle=titles[stage],p=stage===2||stage===3?state.puzzles[stage-2]:null;
  let primary="",tools="",counter="",scene="",notice="",sceneClass="";
  if(stage===0){
    scene=poemHTML("listen");
    if(!state.cleared){
      scene='<div class="under-ice" inert>'+scene+'</div><div class="ice"><canvas aria-label="Frozen window. Rub with your pointer, or press Enter to reveal the poem." tabindex="0"></canvas><div class="demo-mitten" aria-hidden="true"><svg class="trail" viewBox="0 0 165 80"><path d="M5 61Q48 78 71 59T62 45Q28 44 43 58T108 51Q137 39 155 17" fill="none" stroke="#fcffff" stroke-width="4" stroke-linecap="round" stroke-dasharray="3 8"/></svg><img src="assets/images/mitten.svg" alt=""></div><img class="cursor" src="assets/images/mitten.svg" alt=""></div>';
      tools=btn("reveal","Reveal all","eye");
      counter='<div class="meter"><div class="meter-label"><span>Ice cleared</span><span id="percent">'+state.percent+'%</span></div><div class="track"><i style="width:'+state.percent+'%"></i></div></div>';
    }else{primary=readControls(state.listened?"Listen again":"Listen to the poem");notice="You found the poem!";}
  }else if(stage===1){
    counter='<p class="counter"></p>';primary=readControls("Listen");tools=btn("show","Show all","eye")+btn("hide","Hide all");scene=poemHTML("hide");
  }else if(p){
    scene=puzzleHTML();primary=btn("check","Check","spark",true,p.solved)+btn("hint","Hint","eye",false,p.solved);tools=btn("listen","Listen","speaker")+btn("stop","Stop","stop",false,!activeClip)+btn("reset","Reset","repeat");notice=p.feedback;
  }else if(stage===4){
    scene=poemHTML("challenge");counter='<p class="counter"></p>';tools=btn("hide","Hide all")+btn("show","Show poem","eye")+btn("retry","Try again","repeat");
  }else{
    primary=btn("practise","Practise again","repeat",true);tools=btn("listen","Listen to the poem","speaker")+btn("stop","Stop","stop",false,!activeClip);
    scene=ico("flake").replace('class="icon"','class="winflake"');sceneClass="star-scene";notice=!state.hints.size&&!state.showedPoem?"No hints used!":"";
  }
  const wordPlayer=stage===1 ? '<details class="word-player"><summary>Listen to a word</summary><div>'+[...new Set(words.map(w=>w.text.toLowerCase()))].map(s=>'<button data-audio="word-'+s+'">'+s+'</button>').join("")+'</div></details>' : "";
  $("#stage").innerHTML='<div class="copy"><div class="section-label">'+(stage<5?'Activity '+String(stage+1).padStart(2,"0")+' / 05':'Poem complete')+'</div><h1>'+copyTitle+'</h1><p class="instruction">'+instructions[stage]+'</p>'+(captions[stage]?'<p class="sub">'+captions[stage]+'</p>':'')+'<div class="controls">'+counter+'<div class="primary-tools">'+primary+'</div><div class="tools">'+tools+'</div>'+wordPlayer+'<p class="notice" role="status">'+notice+'</p></div></div><section class="scene '+sceneClass+'" aria-label="'+(stage===0&&!state.cleared?'Frozen window':copyTitle)+'">'+scene+'</section>';
  navigation();
  if(stage===1||stage===4)paintWords();
  if(stage===0&&!state.cleared)initIce();
  if(stage===5)celebrate(true);
}
function go(next){
  stop();dragItem=null;stage=next;render();$("#stage").focus({preventScroll:true});window.scrollTo({top:0,behavior:"instant"});
}
function reveal(){
  if(state.cleared||stage!==0)return;
  state.cleared=true;state.percent=100;state.done.add(0);
  const el=$(".ice");el?.classList.add("gone");if(el)el.inert=true;
  const pct=$("#percent");if(pct){pct.textContent="100%";$(".track i").style.width="100%";}
  const finish=()=>{if(stage===0 && $(".ice")===el){render();$('[data-action="listen"]')?.focus({preventScroll:true});}};
  if(reduced.matches)finish();else setTimeout(finish,420);
}
function initIce(){
  const ice=$(".ice"),canvas=ice.querySelector("canvas"),cursor=ice.querySelector(".cursor"),demo=ice.querySelector(".demo-mitten"),ctx=canvas.getContext("2d");
  let down=null,previous=null,measured=0;
  if(state.percent||mask.getImageData(0,0,384,320).data.some(v=>v))demo.hidden=true;
  function paint(){
    if(!canvas.isConnected)return;
    const b=ice.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,1.5);
    canvas.width=Math.max(1,Math.round(b.width*dpr));canvas.height=Math.max(1,Math.round(b.height*dpr));
    draw();
  }
  function draw(){
    const w=canvas.width,h=canvas.height;ctx.globalCompositeOperation="source-over";ctx.fillStyle="#c0dde7";ctx.fillRect(0,0,w,h);
    if(pic.complete&&pic.naturalWidth){const scale=Math.max(w/pic.width,h/pic.height);const bw=pic.width*scale,bh=pic.height*scale;ctx.drawImage(pic,(w-bw)/2,(h-bh)/2,bw,bh);}
    ctx.globalCompositeOperation="destination-out";ctx.drawImage(scratch,0,0,w,h);ctx.globalCompositeOperation="source-over";
  }
  function point(e){const b=canvas.getBoundingClientRect();return {x:(e.clientX-b.left)/b.width*scratch.width,y:(e.clientY-b.top)/b.height*scratch.height};}
  function measure(){
    const data=mask.getImageData(0,0,scratch.width,scratch.height).data;
    let sum=0;for(let i=3;i<data.length;i+=16)sum+=data[i];
    state.percent=Math.min(100,Math.round(sum/(scratch.width*scratch.height/4*255)*100));
    $("#percent").textContent=state.percent+"%";$(".track i").style.width=state.percent+"%";if(state.percent>=85)reveal();
  }
  const stamp=document.createElement("canvas");stamp.width=stamp.height=66;const brush=stamp.getContext("2d"),grad=brush.createRadialGradient(33,33,17,33,33,33);
  grad.addColorStop(0,"#000");grad.addColorStop(1,"transparent");brush.fillStyle=grad;brush.fillRect(0,0,66,66);
  function stroke(p){const a=previous||p,n=Math.max(1,Math.ceil(Math.hypot(p.x-a.x,p.y-a.y)/5));
    for(let i=1;i<=n;i++)mask.drawImage(stamp,a.x+(p.x-a.x)*i/n-33,a.y+(p.y-a.y)*i/n-33);
    previous=p;draw();if(performance.now()-measured>110){measure();measured=performance.now();}
  }
  function cursorAt(e){const b=canvas.getBoundingClientRect();cursor.style.left=e.clientX-b.left-24+"px";cursor.style.top=e.clientY-b.top-18+"px";cursor.style.transform="rotate("+Math.max(-20,Math.min(20,e.movementX||0))+"deg)";cursor.style.display="block";}
  canvas.onpointerdown=e=>{if(state.cleared||down!==null)return;down=e.pointerId;canvas.setPointerCapture(down);previous=null;demo.hidden=true;cursorAt(e);sound("rub");stroke(point(e));};
  canvas.onpointermove=e=>{if(state.cleared)return;if(e.pointerType!=="touch"||down!==null)cursorAt(e);if(down===e.pointerId)stroke(point(e));};
  canvas.onpointerleave=()=>{if(down===null)cursor.style.display="none";};
  canvas.onpointerup=canvas.onpointercancel=e=>{if(down!==e.pointerId)return;down=null;previous=null;cursor.style.display="none";if(!state.cleared)measure();};
  canvas.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();reveal();}};
  iceObserver=new ResizeObserver(paint);iceObserver.observe(ice);paint();
  if(!pic.complete)pic.addEventListener("load",()=>{if(canvas.isConnected)draw();},{once:true});
}
function celebrate(star=false){
  if(reduced.matches)return;const scene=$(".scene");
  for(let i=0;i<(star?38:14);i++){
    const item=document.createElement("span"),angle=i*2.39996;item.setAttribute("aria-hidden","true");
    if(star){item.className="burst";item.style.setProperty("--dx",Math.cos(angle)*scene.clientWidth*.55+"px");item.style.setProperty("--dy",Math.sin(angle)*scene.clientHeight*.51+"px");
      const arm=Math.round(angle/(Math.PI/3))*Math.PI/3,r=12+(i%6)*12;
      item.style.setProperty("--tx",Math.cos(arm)*r+"px");item.style.setProperty("--ty",Math.sin(arm)*r+"px");
    }else{item.className="spark-edge";item.innerHTML=ico("flake");item.style.left=(i%2?92:3)+"%";item.style.top=(5+Math.random()*86)+"%";}
    scene.append(item);item.onanimationend=()=>item.remove();
  }
}
function attempt(){state.hints.clear();state.shown.clear();state.showedPoem=false;state.done.delete(4);}
function action(act){
  const p=stage===2||stage===3?state.puzzles[stage-2]:null;
  switch(act){
    case "back":if(stage>0)go(stage-1);break;
    case "next":if(stage===0&&!state.cleared||p&&!p.solved)return;state.done.add(stage);if(stage===4)sound("finish");go(stage+1);break;
    case "reveal":reveal();break;
    case "listen":listen(p?"part-"+(stage-1):"poem");break;
    case "stop":stop();break;
    case "hide":if(stage===1)state.hidden=new Set(words.map(w=>w.id));else state.shown.clear();paintWords();break;
    case "show":if(stage===1)state.hidden.clear();else{state.shown=new Set(words.map(w=>w.id));for(const w of words)state.hints.add(w.id);state.showedPoem=true;}paintWords();break;
    case "retry":attempt();paintWords();navigation();announce("New attempt.");break;
    case "practise":attempt();go(4);break;
    case "start":state=initial();mask.clearRect(0,0,scratch.width,scratch.height);go(0);break;
    case "reset":state.puzzles[stage-2]=puzzle(stage-2,p.bank);state.done.delete(stage);patchPuzzle();announce("Words shuffled.");break;
    case "hint":{
      const target=p.target.findIndex((id,n)=>p.slots[n]===null||words[p.slots[n]].text.toLowerCase()!==words[id].text.toLowerCase());
      if(target<0){p.feedback="Ready? Tap Check.";patchPuzzle();break;}
      const wanted=words[p.target[target]].text.toLowerCase();
      const id=p.bank.find(id=>{const n=p.slots.indexOf(id);return words[id].text.toLowerCase()===wanted&&(n<0||words[p.target[n]].text.toLowerCase()!==wanted);});
      place(id,target);announce("Hint: "+words[id].text);break;
    }
    case "check":
      p.bad=new Set(p.target.map((id,i)=>p.slots[i]!==null&&words[p.slots[i]].text.toLowerCase()===words[id].text.toLowerCase()?-1:i).filter(n=>n>=0));
      p.solved=p.bad.size===0;p.feedback=p.solved?(stage===2?"Well done!":"Amazing! You put the whole poem together!"):"Try again!";
      if(p.solved){sound("right");state.done.add(stage);}patchPuzzle();if(p.solved)celebrate();break;
  }
}
document.addEventListener("click",e=>{
  const el=e.target.closest("button");if(!el||el.disabled)return;
  if(el.dataset.go!==undefined){go(Number(el.dataset.go));return;}
  if(el.dataset.action){action(el.dataset.action);return;}
  if(el.dataset.audio){listen(el.dataset.audio);return;}
  if(el.dataset.word!==undefined){
    const id=Number(el.dataset.word),set=stage===1?state.hidden:state.shown;
    if(set.has(id)){set.delete(id);sound(stage===1?"show":"hide");}else{
      set.add(id);if(stage===4)state.hints.add(id);sound(stage===1?"hide":"hint");dust(el);
    }paintWords();return;
  }
  if(stage!==2&&stage!==3)return;const p=state.puzzles[stage-2];if(p.solved)return;
  if(el.dataset.chip!==undefined){place(Number(el.dataset.chip),p.slots.indexOf(null));}
  if(el.dataset.slot!==undefined){const n=Number(el.dataset.slot),id=p.slots[n];if(id===null)return;
    p.slots[n]=null;p.feedback="";p.bad.clear();sound("card");patchPuzzle('[data-chip="'+id+'"]');}
});
document.addEventListener("dragstart",e=>{
  if(stage!==2&&stage!==3)return;const p=state.puzzles[stage-2],el=e.target.closest("[data-chip],[data-slot]");
  if(!el||p.solved)return;
  dragItem=el.dataset.chip!==undefined?Number(el.dataset.chip):p.slots[Number(el.dataset.slot)];
  if(dragItem===null){e.preventDefault();return;}e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",String(dragItem));
});
document.addEventListener("dragover",e=>{const el=e.target.closest("[data-slot]");if(el&&dragItem!=null){e.preventDefault();el.classList.add("dragover");e.dataTransfer.dropEffect="move";}});
document.addEventListener("dragleave",e=>e.target.closest("[data-slot]")?.classList.remove("dragover"));
document.addEventListener("drop",e=>{const el=e.target.closest("[data-slot]");if(el&&dragItem!=null){e.preventDefault();place(dragItem,Number(el.dataset.slot));}dragItem=null;});
document.addEventListener("dragend",()=>{dragItem=null;$$(".dragover").forEach(el=>el.classList.remove("dragover"));});
render();
// Touch dragging uses the same placement rules as the mouse and keyboard.
let touchDrag=null, suppressClick=false;
document.addEventListener("pointerdown",e=>{
  if(e.pointerType==="mouse" || (stage!==2 && stage!==3))return;
  const el=e.target.closest("[data-chip],[data-slot]"),p=state.puzzles[stage-2];
  if(!el||p.solved)return;
  const id=el.hasAttribute("data-chip")?Number(el.dataset.chip):p.slots[Number(el.dataset.slot)];
  if(id===null)return;
  touchDrag={id,pointer:e.pointerId,x:e.clientX,y:e.clientY,ghost:null};
  el.setPointerCapture(e.pointerId);
});
document.addEventListener("pointermove",e=>{
  if(!touchDrag||e.pointerId!==touchDrag.pointer)return;
  if(!touchDrag.ghost){
    if(Math.hypot(e.clientX-touchDrag.x,e.clientY-touchDrag.y)<7)return;
    const ghost=document.createElement("span");ghost.className="chip touch-drag";
    ghost.textContent=words[touchDrag.id].text;ghost.setAttribute("aria-hidden","true");document.body.append(ghost);touchDrag.ghost=ghost;
  }
  touchDrag.ghost.style.left=e.clientX+"px";touchDrag.ghost.style.top=e.clientY+"px";
  const target=document.elementFromPoint(e.clientX,e.clientY)?.closest("[data-slot]");
  $$(".slot").forEach(el=>el.classList.toggle("dragover",el===target));
});
function endTouch(e){
  if(!touchDrag||touchDrag.pointer!==e.pointerId)return;
  const drag=touchDrag;touchDrag=null;if(!drag.ghost)return;
  drag.ghost.remove();$$(".dragover").forEach(el=>el.classList.remove("dragover"));
  suppressClick=true;setTimeout(()=>suppressClick=false,350);
  const el=document.elementFromPoint(e.clientX,e.clientY)?.closest("[data-slot]");
  if(el&&e.type==="pointerup")place(drag.id,Number(el.dataset.slot));
}
document.addEventListener("pointerup",endTouch);document.addEventListener("pointercancel",endTouch);
document.addEventListener("click",e=>{if(suppressClick){suppressClick=false;e.preventDefault();e.stopImmediatePropagation();}},true);
document.addEventListener("pointerup",e=>{
  if(e.pointerType==="touch" && e.target.closest('[data-action="reveal"]'))reveal();
});
