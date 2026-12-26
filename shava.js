/* Shava.ai — an original articulated antelope. All of the annotation landmarks
   are projections of the same joints used to animate the animal. */
(() => {
  'use strict';
  const stage = document.getElementById('shava-stage');
  const canvas = document.getElementById('shava-canvas');
  const ctx = canvas.getContext('2d', {alpha:true});
  const switcher = document.querySelector('.tracking-toggle');
  const hint = document.getElementById('scene-help');
  const logo = document.querySelector('.shava-logo');
  const pause = document.getElementById('shava-pause');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const {sin,cos,PI,min,max,sqrt} = Math;
  const circle = PI*2;
  const clamp = (v,low,high) => max(low,min(high,v));
  const add = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const mult = (a,k) => [a[0]*k,a[1]*k,a[2]*k];
  const lerp = (a,b,k) => add(a,mult(sub(b,a),k));
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mult(a,1/(sqrt(dot(a,a))||1));
  const smoothMax = (a,b) => (a+b+sqrt((a-b)**2+.0008))/2;
  const sideAxis=[0,0,1];
  const tau = i => ((i%1)+1)%1;
  let w=0,h=0,scale=1,elapsed=0,visible=false,paused=false,labels=true,frame=0,last=0;
  let originY=0,space=0,turn=0,tilt=0,grab=null;
  let co=1,si=0,cp=1,sp=0;
  const project = ([x,y,z]) => {
    const dx=x*co-z*si,dz=z*co+x*si,dy=y-1.70;
    const depth=dz*cp+dy*sp;
    const s=scale*10.5/(10.5-depth);
    return [w*.50+s*dx,originY-s*(dy*cp-dz*sp),depth];
  };
  const path = (points,colour,width=1,close=false) => {
    ctx.beginPath();
    for(let i=0;i<points.length;i++) ctx.lineTo(points[i][0],points[i][1]);
    if(close)ctx.closePath();
    ctx.lineWidth=width;ctx.strokeStyle=colour;ctx.stroke();
  };
  function disc(x,y,r,fill){
    ctx.beginPath();ctx.arc(x,y,r,0,circle);ctx.fillStyle=fill;ctx.fill();
  }
  // A full stride. Each row describes a phase and four angles measured
  // from vertical. A short lead between the left and right legs separates
  // the two contacts at each end of the gallop.
  const fore = [
    [0,-7,57,54,53],[.11,-19,35,28,35],[.19,-42,19,-4,15],
    [.29,-56,-3,-32,-16],[.37,-61,-14,-60,-81],[.48,-52,23,-87,-124],
    [.60,-31,57,-81,-128],[.72,-18,74,-56,-95],[.85,-8,72,-3,-37],[.94,-5,66,39,22]
  ];
  const rear = [
    [0,-4,-61,-51,-48],[.14,-8,-68,-44,-67],[.25,14,-75,-20,-60],
    [.38,56,-61,21,-26],[.49,73,-39,42,12],[.59,54,-18,34,26],
    [.67,42,-20,22,22],[.74,30,-29,-4,7],[.83,13,-40,-14,2],[.91,4,-48,-32,-18]
  ];
  function pose(keys,phase) {
    const n=keys.length;
    let i=0;
    while(i<n-1 && phase>=keys[i+1][0])i++;
    const a=keys[(i+n-1)%n],b=keys[i],c=keys[(i+1)%n],d=keys[(i+2)%n];
    const t=(phase-b[0])/((c[0]||1)-b[0]);
    return [1,2,3,4].map(k=>(2*b[k]+t*(c[k]-a[k]+t*(2*a[k]-5*b[k]+4*c[k]-d[k]+t*(3*(b[k]-c[k])+d[k]-a[k]))))*PI/360);
  }
  function limb(front,side,p){
    const phase=tau(p+side*(front ? .059 : .055));
    const angles=pose(front?fore:rear,phase);
    const bones=front?[.41,.54,.55,.18]:[.47,.55,.54,.18];
    const root=[front ? .78 : -.91,front ? -.045 : .055,side*.228];
    const joints=[root];
    for(let i=0;i<4;i++){
      const angle=angles[i],length=bones[i];
      joints.push(add(joints[i],[length*sin(angle),-length*cos(angle),side*[.035,-.027,-.026,0][i]]));
    }
    return {joints,front,side,reach:-joints[4][1]+.025};
  }

  const faces=[];
  const palette={
    coat:[[3,64,69],[17,176,162],[159,255,223]],
    under:[[16,105,109],[78,212,184],[215,255,231]],
    dark:[[4,42,49],[10,96,101],[71,198,174]],
    bone:[[19,105,109],[114,233,204],[228,255,227]],
    tip:[[2,25,31],[13,47,54],[50,121,120]],
    ear:[[8,65,74],[47,155,152],[102,206,188]]
  };
  const ramp = {};
  Object.entries(palette).forEach(([name,[a,b,c]])=>{
    ramp[name]=Array.from({length:128},(_,i)=>{
      const rgb=i<66?lerp(a,b,i/66):lerp(b,c,(i-66)/61);
      return 'rgb('+rgb.map(Math.round).join(',')+')';
    });
  });
  // Project a triangulated surface and light it in camera space. Seams
  // inherit the surface colour so the result scales to high-DPI screens.
  function face(a,b,c,center,material){
    const pa=a.screen,pb=b.screen,pc=c.screen;
    const n=unit(cross(sub(b.pos,a.pos),sub(c.pos,a.pos)));
    const offset=sub(a.pos,center);
    const normal = dot(n,offset)<0?mult(n,-1):n;
    const nx=normal[0]*co-normal[2]*si;
    const rawZ=normal[0]*si+normal[2]*co;
    const nz=rawZ*cp+normal[1]*sp;
    const ny=normal[1]*cp-rawZ*sp;
    if(nz<-.13)return;
    const rim=(1-Math.abs(nz))**3;
    const key=ny*.78+nx*.32+nz*.49;
    const glint=Math.pow(max(0,ny*.60-nx*.5+nz*.625),12);
    const x=(pa[0]+pb[0]+pc[0])/3;
    const y=(pa[1]+pb[1]+pc[1])/3;
    const sweep=max(0,1-Math.abs((x+y*.3)/w-lightShift)*7);
    const shine=.30+key*.42+rim*.30+glint*.30;
    const value=clamp(Math.round(127*(shine+a.tint+sweep*.26)),0,127);
    const colour=ramp[material][value];
    faces.push({a:pa,b:pb,c:pc,z:(pa[2]+pb[2]+pc[2])/3,colour,rim});
  }

  // A section consists of its 3D centre, its two radii, and optionally
  // a cross-section normal. The broad torso has vertical, asymmetric ribs.
  let lightShift=.5;
  function loft(sections,count,material='coat',belly=false){
    let prev;
    for(let i=0;i<sections.length;i++) {
      const [p,ry,rz,axis]=sections[i];
      const tangent=axis||unit(sub(sections[min(sections.length-1,i+1)][0],sections[max(0,i-1)][0]));
      const up=unit(cross(Math.abs(tangent[2])>.96?[0,1,0]:sideAxis,tangent));
      const right=cross(tangent,up);
      const ring=[];
      for(let j=0;j<count;j++){
        const angle=(j+(i%2 ? .23 : 0))*circle/count;
        const pos=add(p,add(mult(up,ry*cos(angle)),mult(right,rz*sin(angle))));
        ring.push({pos,screen:project(pos),tint:.068*sin(27*i+44*j+10*count)});
      }
      if(prev){
        const center=lerp(p,sections[i-1][0],.5);
        for(let j=0;j<count;j++){
          const k=(j+1)%count;
          const style=belly && cos((j+.5)*circle/count)<-.78?'under':material;
          face(prev[j],prev[k],ring[j],center,style);
          face(ring[k],prev[k],ring[j],center,style);
        }
      }
      prev=ring;
    }
  }
  function legMesh({joints,front,side}) {
    const [a,b,c,d,e]=joints;
    const far=side*co<0;
    const limbTone=far?'dark':'coat';
    const muscle=front ? .206 : .249;
    loft([[add(a,[0,.19,0]),.05,.078],[a,muscle,.148],[lerp(a,b,.5),muscle*.83,.127],[b,.115,.096],
      [lerp(b,c,.35),.086,.070],[lerp(b,c,.81),.043,.043],[c,.058,.054],
      [lerp(c,d,.24),.037,.034],[lerp(c,d,.84),.031,.031],[d,.044,.04],
      [lerp(d,e,.54),.032,.031]],7,limbTone);
    const hoof=unit(sub(e,d));
    loft([[lerp(d,e,.48),.034,.033],[lerp(d,e,.81),.052,.044],[e,.038,.042],[add(e,mult(hoof,.016)),.002,.003]],6,far?'tip':'dark');
  }

  function createAntelope(time){
    const p=tau(time/2.05+.982),stride=circle*p;
    const legs=[limb(true,-1,p),limb(false,-1,p),limb(true,1,p),limb(false,1,p)];
    const y=legs.reduce((level,leg)=>smoothMax(level,leg.reach),1.535+.233*cos(2*stride+.05));
    const slope=-.072*sin(stride-.17),rise=.038*cos(stride*2);
    function body(x,height,z=0){return [x,y+height+slope*x,z];}
    for(const leg of legs){
      const bob=slope*leg.joints[0][0];
      const support=clamp((leg.reach+.025-y)*12,0,1);
      leg.joints.forEach((point,i)=>{
        point[1]+=y+bob*(1-i/4)-support*(y-leg.reach)*i/4;
      });
      legMesh(leg);
    }
    const spine=[1,slope,0];
    const ribs=[
      [-1.34,.03,.09,.10],[-1.20,.04,.326,.247],[-.97,.018,.438,.355],
      [-.70,.015,.42,.335],[-.42,.027,.377,.293],[-.10,.004,.413,.329],
      [.23,-.026,.465,.359],[.58,-.016,.50,.363],[.83,.00,.47,.32],
      [1.03,.03,.35,.25],[1.135,.075,.126,.125],[1.15,.08,.001,.001]
    ].map(([x,v,a,b])=>[body(x,v),a,b,spine]);
    loft(ribs,10,'coat',true);
    const neck=.045*Math.sin(stride+.4);
    const crown=body(1.42+neck,.63+rise-slope*.61);
    const head=(x,v,z=0)=>add(crown,[x,v+x*(slope*.33-rise),z]);
    loft([[body(.63,.036),.44,.32],[body(.88,.22),.377,.288],[body(1.04,.33),.29,.218],
      [head(-.22,-.145),.218,.177],[head(-.086,-.01),.171,.154],[crown,.129,.126]],10,'coat',true);
    const skull=[[-.19,-.018,.105,.102],[-.083,.029,.189,.174],[.077,.031,.216,.18],
      [.245,-.036,.158,.127],[.407,-.125,.106,.089],[.515,-.166,.072,.077]];
    loft(skull.map(([x,v,a,b])=>[head(x,v),a,b,[1,-.25,0]]),9,'under');
    loft([[head(.459,-.145),.083,.088],[head(.53,-.17),.077,.076],[head(.564,-.185),.025,.045]],8,'tip');

    const eyes=[];
    for(const side of [-1,1]){
      const horn=(x,v,z)=>head(x,v,side*z);
      loft([[horn(-.014,.178,.085),.067,.063],[horn(-.05,.314,.113),.058,.056],
        [horn(-.164,.478,.162),.049,.047],[horn(-.325,.624,.228),.04,.036],
        [horn(-.50,.768,.27),.029,.028],[horn(-.60,.93,.286),.015,.014],
        [horn(-.644,1.069,.276),.001,.001]],7,'bone');
      const twitch=.035*sin(3*stride+side);
      loft([[horn(-.082,.105,.122),.037,.023],[horn(-.235,.151,.257),.084,.046],
        [horn(-.312,.187+twitch,.32),.066,.031],[horn(-.454,.239+twitch,.39),.002,.002]],6,'ear');
      const eye=head(.139,.054,.166*side);
      if(side*co>.065)eyes.push(project(eye));
    }
    const tail=(a,b,c)=>body(a,b,c+.10*sin(2*stride+a));
    const wave=.125*sin(2*stride+.15);
    loft([[tail(-1.14,.216,0),.092,.085],[tail(-1.38,.186,0),.061,.059],
      [tail(-1.57,.171+wave*.6,0),.038,.036],[tail(-1.81,.15+wave,0),.022,.023]],6,'under');
    loft([[tail(-1.7,.16+wave,0),.026,.021],[tail(-1.87,.112+wave,0),.063,.051],
      [tail(-2.10,.085+wave*1.25,0),.001,.001]],6,'bone');
    return {legs,eyes,crown,neck:body(1,.32,.126*(co>0?1:-1)),spine:body(-.04,.16,.283*(co>0?1:-1))};
  }

  // The ground, projected shadow and drifting samples share the stride clock.
  let seed=49;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const flecks=Array.from({length:155},()=>[rand(),rand(),rand(),rand()]);
  let grid=null;
  function background(){
    grid=document.createElement('canvas');
    grid.width=canvas.width;grid.height=canvas.height;
    const g=grid.getContext('2d');
    g.scale(canvas.width/w,canvas.height/h);
    const spacing=clamp(w/26,12,29);
    for(let i=0;i<34;i++){
      for(let j=0;j<34;j++){
        const x=w*.5+(i-16)*spacing, y=h*.5+(j-16)*spacing;
        g.fillStyle='rgba(133,255,227,'+(.235*min(1,.09*min(16-Math.abs(i-16),16-Math.abs(j-16))))+')';
        g.fillRect(x,y,1.2,1.2);
      }
    }
    const flare=g.createRadialGradient(w*.49,h*.51,0,w*.49,h*.51,h*.48);
    flare.addColorStop(0,'#17e5b42c');flare.addColorStop(1,'#00d98a00');
    g.fillStyle=flare;g.fillRect(0,0,w,h);
  }
  function atmosphere(t){
    ctx.clearRect(0,0,w,h);
    if(grid)ctx.drawImage(grid,0,0,w,h);
    const floor=project([0,0,0])[1];
    ctx.save();
    ctx.translate(w*.5,floor);
    ctx.scale(scale*1.86,scale*.167);
    const shadow=ctx.createRadialGradient(0,0,0,0,0,1);
    shadow.addColorStop(0,'#010d12a0');shadow.addColorStop(.72,'#041a1c4d');shadow.addColorStop(1,'#02111700');
    ctx.fillStyle=shadow;ctx.fillRect(-1,-1,2,2);ctx.restore();
    for(let i=0;i<flecks.length;i++){
      const [a,b,c,d]=flecks[i],u=tau(a-t*(.10+c*.105));
      if(i<48){
        const floorPoint=project([6*(u-.5),-.004,(b-.5)*1.88]);
        const end=project([6*(u-.5)+.085+c*.27,-.004,(b-.5)*1.88]);
        path([floorPoint,end],'rgba(119,255,226,'+(.32*sin(PI*u)*d)+')',.8);
      }else{
        const alpha=sin(PI*u)*(.15+.42*d);
        const x=w*(.035+.93*u);
        const y=h*(.19+b*.62)+sin(t*2.1+d*44)*h*.018;
        disc(x,y,.37+c*w*.0017,'rgba(133,255,226,'+alpha+')');
        if(i%5===0)path([[x,y],[x-w*.039*(1-c),y]],'rgba(77,255,195,'+(alpha*.36)+')',.9);
      }
    }
  }
  function paint(geometry,t){
    const {eyes,legs,crown,neck,spine}=geometry;
    let left=Infinity,top=Infinity,right=0,bottom=0;
    faces.sort((a,b)=>a.z-b.z);
    ctx.lineJoin='round';
    for(const f of faces){
      const {a,b,c}=f;
      ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath();
      ctx.fillStyle=f.colour;ctx.fill();
      ctx.lineWidth=.66;ctx.strokeStyle=f.colour;ctx.stroke();
      ctx.lineWidth=.48;ctx.strokeStyle=f.rim>.25?'#b7ffe450':'#dcfff930';ctx.stroke();
      left=min(left,a[0],b[0],c[0]);right=max(right,a[0],b[0],c[0]);
      top=min(top,a[1],b[1],c[1]);bottom=max(bottom,a[1],b[1],c[1]);
    }
    for(const eye of eyes){
      disc(...eye.slice(0,2),scale*.042,'#003332');disc(eye[0]+.008*scale,eye[1]-.006*scale,scale*.019,'#ecfff5');
    }
    if(!labels)return;
    // The corners follow the actual projected bounds, including horn tips.
    const pad=scale*.114,size=clamp(w*.027,7,18);
    ctx.save();ctx.lineWidth=1.15;
    for(const [x,k] of [[left-pad,1],[right+pad,-1]]){
      for(const [y,m] of [[top-pad,1],[bottom+pad,-1]]){
        path([[x+k*size,y],[x,y],[x,y+m*size]],'#71efcbce',1.2);
      }
    }
    ctx.restore();
    const near=legs.filter(leg=>leg.side*co>=0);
    const chain=near.map(leg=>leg.joints.map(project));
    if(chain.length<2)return;
    const lead=[chain[1][0],project(spine),chain[0][0],project(neck),project(crown)];
    const lines=[chain[0],chain[1],lead];
    ctx.lineCap='round';
    for(const points of lines){
      path(points,'#012d2c80',clamp(scale*.024,1.4,2.7));
      path(points,'#e4ff9ddc',clamp(scale*.012,.85,1.6));
    }
    const joints=[...chain.flat(),...lead.slice(1).filter((_,i)=>i!==1)];
    const active=Math.floor(t*3.4)%joints.length;
    joints.forEach(([x,y],i)=>{
      const r=clamp(scale*(i%5===0 ? .034 : .026),1.7,4.3);
      disc(x,y,r+1,'#062b28');disc(x,y,r,'#d8ff64');
      if(i===active){
        ctx.beginPath();ctx.arc(x,y,r*(2.4+.7*sin(t*4)),0,circle);
        ctx.strokeStyle='#dfff94af';ctx.lineWidth=1;ctx.stroke();
      }
    });
  }

  const motionAllowed=()=>!reduce.matches && document.documentElement.dataset.motion!=='off';
  const playing=()=>visible && !paused && motionAllowed() && !document.hidden && !grab && w>0 && h>0;
  function draw(){
    if(!w||!h)return;
    const yaw = turn+.355+.094*sin(.68*elapsed);
    const pitch = tilt+.07;
    co=cos(yaw);si=sin(yaw);cp=cos(pitch);sp=sin(pitch);
    // Leave clearance for the far hoof when the viewer tilts the model.
    const oblique = Math.abs(si)*Math.abs(tilt);
    scale=min(w*.204,space/(3.98+oblique*2.12));
    faces.length=0;
    lightShift=tau(.34+.242*elapsed)*1.7-.25;
    atmosphere(elapsed);
    paint(createAntelope(elapsed),elapsed);
  }
  function tick(now){
    frame=0;
    if(!playing())return;
    const delta = now-last;
    if(!last || delta>=1000/30-1){
      if(last)elapsed+=min(delta,90)/1000;
      last=now;draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    const stop=paused||!motionAllowed();
    pause.hidden=!motionAllowed();
    pause.setAttribute('aria-label',stop?'Play animation':'Pause animation');
    pause.title=stop?'Play animation':'Pause animation';
    pause.querySelector('.play-symbol').toggleAttribute('hidden',!stop);
    pause.querySelector('.pause-symbol').toggleAttribute('hidden',stop);
    if(playing()){
      if(!frame){last=0;frame=requestAnimationFrame(tick);}
    }else{
      cancelAnimationFrame(frame);frame=0;
      if(visible && !document.hidden)draw();
    }
  }
  function size(){
    const {width,height}=stage.getBoundingClientRect();
    if(!width||!height){w=0;h=0;sync();return;}
    if(w===width&&h===height)return;
    w=width;h=height;
    // Reserve the controls' measured space, including on narrow phones.
    const top=max(logo.offsetTop+logo.offsetHeight,switcher.offsetTop+switcher.offsetHeight)+7;
    const bottom=hint.offsetTop-7;
    space=max(1,bottom-top);
    originY=top+.516*space;
    const ratio=min(devicePixelRatio||1,w>560?1.6:2);
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    background();draw();sync();
  }
  switcher.hidden=false;
  switcher.addEventListener('click',()=>{
    labels=!labels;switcher.setAttribute('aria-pressed',String(labels));draw();
  });
  pause.addEventListener('click',()=>{paused=!paused;sync();});
  stage.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    grab={id:e.pointerId,x:e.clientX,y:e.clientY,turn,tilt};
    stage.setPointerCapture(e.pointerId);sync();
  });
  stage.addEventListener('pointermove',e=>{
    if(!grab||e.pointerId!==grab.id)return;
    turn=grab.turn+(e.clientX-grab.x)/w*circle;
    if(e.pointerType!=='touch')tilt=clamp(grab.tilt+(e.clientY-grab.y)/h*2,-.42,.5);
    draw();
  });
  function release(e){
    if(!grab||e.pointerId!==grab.id)return;
    grab=null;sync();
  }
  ['pointerup','pointercancel','lostpointercapture'].forEach(type=>stage.addEventListener(type,release));
  stage.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='ArrowLeft')turn-=.18;
    if(e.key==='ArrowRight')turn+=.18;
    if(e.key==='ArrowDown')tilt=clamp(tilt+.08,-.42,.5);
    if(e.key==='ArrowUp')tilt=clamp(tilt-.08,-.42,.5);
    if(e.key==='Home')turn=tilt=0;
    draw();
  });

  if('ResizeObserver' in window)new ResizeObserver(size).observe(stage);
  else window.addEventListener('resize',size,{passive:true});
  if('IntersectionObserver' in window){
    new IntersectionObserver(entries=>{
      visible=entries[0].isIntersecting;
      if(visible)size();
      sync();
    },{rootMargin:'100px'}).observe(stage);
  }else{visible=true;size();}
  new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});
  document.addEventListener('visibilitychange',sync);
  if(reduce.addEventListener)reduce.addEventListener('change',sync);
  else reduce.addListener(sync);
  size();
})();
