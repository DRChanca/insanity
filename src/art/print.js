// Extraído de docs/art/concept.html: conversión de gris a trama y buril. No redibujar.
const blue={ink:'#1232B0',mid:'#1B3FCC',dark:'#0A1D66',paper:'#F6F1E3',hot:false},
      red={ink:'#BB1929',mid:'#DE3040',dark:'#660F20',paper:'#F6F1E3',hot:true};
const pi=Math.PI,tau=2*pi,clamp=x=>Math.min(1,Math.max(0,x));
function random(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
function sheet(w,h=w){let a=document.createElement('canvas');a.width=w;a.height=h;return a}
function at(c,x,y,s,r,fn,sy=s){
 c.save();c.translate(x,y);c.rotate(r);c.scale(s,sy);fn();c.restore()
}
function oval(c,x,y,a,b,f,r=0){c.beginPath();c.ellipse(x,y,a,b,r,0,tau);c.fillStyle=f;c.fill()}
function box(c,x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h)}
function stroke(c,d,k,w=1){
 c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.strokeStyle=k;c.stroke(new Path2D(d))
}
function shape(c,d,f,k,w=1){
 const path=new Path2D(d);c.fillStyle=f;c.fill(path);if(k)stroke(c,path,k,w);return path
}
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
// Una matriz de valores continuos. La retícula gira en el espacio del original.
function printTone(source,p,step=5,seed=701){
 const w=source.width,h=source.height,a=sheet(w,h),c=a.getContext('2d');
 const im=source.getContext('2d').getImageData(0,0,w,h),b=im.data,n=w*h;
 const [stock,light,full,deep]=[p.paper,p.mid,p.ink,p.dark].map(rgb);
 const cos=Math.cos(pi/8)/step,sin=Math.sin(pi/8)/step,back=step*step;
 // Oscuridad del original en un plano aparte: −1 fuera de la pieza.
 const dark=new Float32Array(n);
 for(let j=0;j<n;j++)dark[j]=b[4*j+3]?1-b[4*j]/255:-1;
 let s=seed>>>0;const rnd=()=>(s=Math.imul(s,1664525)+1013904223>>>0)/4294967296;
 for(let y=0,q=0;y<h;y++)for(let x=0;x<w;x++,q++){
  const tone=dark[q];if(tone<0)continue;
  const i=4*q,u=x*cos+y*sin,v=y*cos-x*sin,X=Math.round(u),Y=Math.round(v);
  let sx=Math.round((X*cos-Y*sin)*back),sy=Math.round((Y*cos+X*sin)*back);
  sx=sx<0?0:sx>=w?w-1:sx;sy=sy<0?0:sy>=h?h-1:sy;
  const node=dark[sx+w*sy];
  // Conservar los blancos de buril y los negros de contorno, incluso entre dos celdas.
  const t=clamp(.65*tone+.35*(node<0?0:node)+(rnd()-.5)*.09);
  const d=Math.hypot(u-X,v-Y);
  const coverage=tone<.036?0:tone>.92?1:clamp(.5+(Math.sqrt(t/pi)+.15*t**6-d)*step);
  const k=clamp((tone-.79)*3.1),noise=(rnd()-.5)*18;
  const ink=coverage*(rnd()<.018?.42:1);
  for(let m=0;m<3;m++){
   let col=tone<.35?light[m]:full[m]+(deep[m]-full[m])*k;
   b[i+m]=stock[m]+(col-stock[m])*ink+noise
  }
 }
 c.putImageData(im,0,0);return a
}
// Valores en gris, 0 negro, 255 reserva. Los haces siguen dos curvas del volumen.
function burin(c){
 const g=t=>typeof t==='number'?'rgb('+[t,t,t]+')':t;
 function grad(x,y,X,Y,...values){
  const f=c.createLinearGradient(x,y,X,Y);
  values.forEach((v,i)=>f.addColorStop(i/(values.length-1),g(v)));return f
 }
 function P(d,f=250,w=1.2,k=8){return shape(c,d,g(f),w?g(k):null,w)}
 function L(d,w=.8,v=5){stroke(c,d,g(v),w)}
 function E(x,y,a,b,t=0,r=0){oval(c,x,y,a,b,g(t),r)}
 function hatch(from,to,n,v=0,w=.53){
  for(let i=0;i<n;i++){
   let a=from.map((x,j)=>x+(to[j]-x)*i/(n-1));
   L('M'+a.slice(0,2)+'Q'+a.slice(2),w*(.76+.24*Math.cos(i*13.9)),v)
  }
 }
 return {P,L,E,grad,hatch}
}
// Matriz del suelo. Todo el rayado se corta contra los límites de la sombra.
function shade(c,d,p,pitch=2.1,angle=-.55,alpha=.14){
 c.save();const mask=new Path2D(d);c.clip(mask);c.globalAlpha*=alpha;
 box(c,-500,-200,1400,1300,p.ink);
 c.globalAlpha*=2.6;c.rotate(angle);c.beginPath();
 for(let y=-1100;y<1300;y+=pitch){c.moveTo(-1100,y);c.lineTo(1300,y)}
 c.strokeStyle=p.ink;c.lineWidth=.52;c.stroke();c.restore()
}
function grain(c,w,h,seed=45){
 const rnd=random(seed);c.save();c.globalAlpha=.155;
 for(let i=0;i<w*h/8;i++)box(c,rnd()*w,rnd()*h,1+rnd()*2,1,rnd()<.48?'#a79364':'#fffde8');c.restore()
}
function silhouette(art,color){
 const a=sheet(art.width,art.height),g=a.getContext('2d');g.drawImage(art,0,0);
 g.globalCompositeOperation='source-in';box(g,0,0,a.width,a.height,color);return a
}
export {blue,red,pi,tau,clamp,random,sheet,at,oval,box,stroke,shape,rgb,printTone,burin,shade,grain,silhouette};
