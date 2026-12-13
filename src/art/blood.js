// Extraído de docs/art/concept.html: sellos de sangre y empapado del abrigo.
import {pi,tau,clamp,random,sheet,at,oval,box,stroke,shape,burin,printTone,shade,silhouette} from './print.js';
// Sangre en coordenadas del suelo. La misma semilla tiene el mismo borde en las dos tintas.
// kind: 0 remanso, 1 lobulado, 2 corrido hacia +x, 3 estallido.
function pool(c,p,r,seed=5,kind=3){
 const rnd=random(seed);
 at(c,0,0,r,0,()=>{
  const amp=[.14,.2,.3,.41][kind],waves=[3,5,8,13,22,47].map(n=>[n,tau*rnd()]);
  function radius(a){
   const run=kind===2?.5+.95*Math.max(0,Math.cos(a))**2:1;
   return run*(.86+waves.reduce((s,[n,b])=>s+amp*Math.sin(a*n+b)/Math.pow(n,.74),0))
  }
  function stain(size,color,noise){
   c.beginPath();
   for(let j=0;j<620;j++){
    const a=tau*j/620,l=size*(radius(a)+noise*rnd()**4);
    c.lineTo(l*Math.cos(a),l*Math.sin(a))
   }
   c.closePath();c.fillStyle=color;c.fill()
  }
  const lobes=kind===1?[[0,0,.74],[.62*Math.cos(seed),.55*Math.sin(seed),.5],[-.5*Math.cos(seed*1.7),.62*Math.sin(seed*1.7+1),.36]]:[[0,0,1]];
  // Borde de tinta continuo. El halo apenas asoma entre las barbas de la estampa.
  for(let [x,y,k] of lobes)at(c,x,y,k,x*7,()=>{c.save();c.globalAlpha*=.18;stain(1.018,p.mid,.09);c.restore();stain(1,p.ink,.055)});
  for(let [x,y,k] of lobes)at(c,x,y,k,x*7,()=>{
   stain(kind?.62:.54,p.dark,.075);
   // menisco: un filo de papel sigue el borde en luz
   const rim=kind===2?.32:.54;
   c.beginPath();c.arc(0,0,rim,pi*1.06,pi*1.36);c.lineWidth=.034;c.strokeStyle=p.paper;c.stroke();
   c.beginPath();c.arc(0,0,rim-.08,pi*1.12,pi*1.26);c.lineWidth=.02;c.stroke()
  });
  for(let i=0;i<[110,200,300,420][kind];i++){
   let a=tau*rnd(),l=radius(a)+rnd()**4*.62,s=.004+.033*rnd()**4;
   oval(c,l*Math.cos(a),l*Math.sin(a),s*1.52,s,i%5?p.ink:p.dark,a)
  }
  for(let i=0;i<91;i++){
   const x=rnd()*1.34-.72,y=rnd()*1.2-.56;
   if(x*x+y*y<.38)oval(c,x,y,.005+rnd()**5*.115,.003+rnd()*.006,i%4?p.ink:p.paper,-.25)
  }
 },r*.78)
}
function spray(c,p,seed=38,reach=90){
 const rnd=random(seed);
 at(c,0,0,reach/90,0,()=>{
  for(let i=0;i<12;i++){
   const l=23+rnd()**2*53,w=rnd()*2.2;
   at(c,0,0,1,(rnd()-.5)*.8,()=>{
    shape(c,'M-3 '+(-w)+'Q'+l*.6+' '+(-w*2)+' '+l+' 0Q'+l*.24+' '+(-w*.8)+' 0 '+(w*2)+'Z',i%3?p.ink:p.mid);
    oval(c,l+2,0,w*1.1,w*.6,p.ink)
   })
  }
  for(let i=0;i<195;i++){
   const l=6+rnd()*84,a=(rnd()-.5)*(.35+rnd()**2*1.3),b=.15+1.6*rnd()**7;
   oval(c,l*Math.cos(a),l*Math.sin(a),b*(1+rnd()*2),b,i%4?p.ink:p.dark,a)
  }
 })
}
// Chorro arterial: tres pulsos de cuentas decrecientes sobre una curva.
function arterial(c,p,seed=3,len=84){
 const rnd=random(seed),bend=(rnd()-.5)*46;
 for(let i=0;i<64;i++){
  const t=i/63,pulse=Math.abs(Math.sin(t*pi*3+.5)),x=len*t,y=bend*t*t+5*Math.sin(t*9);
  const b=(.5+2.6*pulse)*(1-.62*t)*(.7+.6*rnd()),ang=Math.atan2(2*bend*t+45*Math.cos(t*9)/len*6,len);
  oval(c,x,y+(rnd()-.5)*2.4,b*(1.6+rnd()),b,i%6?p.ink:p.dark,ang);
  if(pulse>.86)for(let j=0;j<3;j++)oval(c,x+rnd()*8-2,y+(rnd()-.5)*13,.5+rnd(),.4+rnd()*.5,p.ink,rnd()*pi)
 }
}
// Proyección del arma: lágrimas radiales sobre el arco del golpe.
function castoff(c,p,seed=4,radius=64){
 const rnd=random(seed);
 for(let i=0;i<30;i++){
  const a=(i/29-.5)*2.25+(rnd()-.5)*.05,l=radius+(rnd()-.5)*5+8*Math.sin(i*.4),b=.6+1.5*rnd()**2;
  at(c,l*Math.cos(a),l*Math.sin(a),1,a,()=>{
   shape(c,`M${-b*4} 0Q0 ${-b} ${b*1.4} 0Q0 ${b} ${-b*4} 0Z`,i%4?p.ink:p.dark)
  })
 }
}
function mist(c,p,seed=6,reach=70){
 const rnd=random(seed);
 for(let i=0;i<230;i++){
  const l=4+reach*rnd()**1.6,a=(rnd()-.5)*1.25,b=.25+.9*rnd()**3;
  oval(c,l*Math.cos(a),l*Math.sin(a),b*1.3,b,i%5?p.ink:p.mid,a)
 }
}
// Goterones de caída vertical: disco, corona y satélites.
function drops(c,p,seed=7,n=7){
 const rnd=random(seed);
 for(let i=0;i<n;i++){
  const x=(rnd()-.5)*30,y=(rnd()-.5)*24,r=1.3+2.6*rnd()**2;
  oval(c,x,y,r,r*.86,p.ink);oval(c,x+.2*r,y+.2*r,r*.5,r*.4,p.dark);
  for(let j=0;j<7;j++){const a=tau*rnd(),l=r*(1.25+rnd()*.9);stroke(c,`M${x+r*.8*Math.cos(a)} ${y+r*.8*Math.sin(a)}L${x+l*Math.cos(a)} ${y+l*Math.sin(a)}`,p.ink,.5+rnd()*.5)}
 }
}
// Arrastre de 18 px: cerdas desiguales con calvas de papel y cabeza cargada.
function smear(c,p,seed=8,len=18,width=14){
 const rnd=random(seed);
 for(let i=0;i<11;i++){
  const y=(i/10-.5)*width+(rnd()-.5),x0=-3+rnd()*5,x1=len*(.66+.5*rnd());
  stroke(c,`M${x0} ${y}Q${len*.5} ${y+(rnd()-.5)*2.4} ${x1} ${y+(rnd()-.5)*1.5}`,i%3?p.ink:p.dark,.7+1.5*rnd());
  if(rnd()<.5)stroke(c,`M${x1+2} ${y}l${2+rnd()*5} 0`,p.ink,.6)
 }
 for(let i=0;i<6;i++)stroke(c,`M${rnd()*len*.7} ${(rnd()-.5)*width}l${3+rnd()*5} .4`,p.paper,.55);
 oval(c,len,0,4.5,width*.46,p.ink)
}
// Suela de 5 × 11 con hueco antes del talón y tres barras de dibujo.
function sole(c,p,left){
 at(c,0,0,left?-1:1,0,()=>{
  shape(c,'M-2.2 -5.5Q-3 -1.5 -2.1 .6L2 .6Q3 -2 1.8 -5Q0 -6.6 -2.2 -5.5ZM-1.9 2H1.8Q2.2 4.6 .2 5.5Q-2 5 -1.9 2Z',p.ink);
  stroke(c,'M-1.7 -3.6h3.3M-1.9 -2h3.6M-1.6 -.5h3.2M-1.2 3.6h2.4',p.paper,.45)
 },1)
}
// Empapado por sobreimpresión. Sube desde el dobladillo; la línea del grabado sigue visible.
function soak(art,p,stage,f,origin){
 const n=art.width,wash=sheet(n),c=wash.getContext('2d'),rnd=random(63);
 c.translate(origin,origin);c.scale(f,f);
 const top=44-[0,.16,.34,.52,.7][stage]*112;
 for(let [dy,color] of [[0,p.ink],[30,p.dark]]){
  c.beginPath();c.moveTo(-120,130);
  for(let x=-120;x<=120;x+=5)c.lineTo(x,top+dy+11*Math.sin(x*.21+dy)+7*Math.sin(x*.47)+ (dy?8:0));
  c.lineTo(120,130);c.closePath();c.fillStyle=color;c.fill()
 }
 // lenguas que trepan y salpicaduras por encima de la marea
 for(let i=0;i<[0,5,9,14,18][stage];i++){
  const x=rnd()*84-42,h=8+rnd()*22,w=1.5+rnd()*3.5;
  shape(c,`M${x-w} ${top+8}Q${x-w*.6} ${top-h*.6} ${x} ${top-h}Q${x+w*.6} ${top-h*.6} ${x+w} ${top+8}Z`,p.ink)
 }
 for(let i=0;i<[0,10,22,36,52][stage];i++){
  const x=rnd()*96-48,y=top-rnd()**1.5*70,d=.8+rnd()**2*4.2;if(y<-99)continue;
  oval(c,x,y,d*.7,d,i%3?p.ink:p.dark,.4);if(i%2)stroke(c,`M${x} ${y}l${-d*.5} ${d*2.6}`,p.ink,d*.3)
 }
 c.resetTransform();c.globalCompositeOperation='destination-in';c.drawImage(art,0,0);
 const g=art.getContext('2d');g.save();g.globalCompositeOperation='multiply';g.drawImage(wash,0,0);g.restore()
}
export {pool,spray,arterial,castoff,mist,drops,smear,sole,soak};
