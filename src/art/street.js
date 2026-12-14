// Extraído de docs/art/concept.html: la calle, vehículos y marcas de aviso.
import {pi,tau,clamp,random,sheet,at,oval,box,stroke,shape,burin,printTone,shade,silhouette} from './print.js';
function lamp(c,p){
 const {ink:I,dark:D,paper:F}=p;
 shape(c,'M-9 0L-10 -5L-6 -10L-5 -28L-2 -37L-2 -89L-6 -94L-10 -115L-14 -117L-3 -124L0 -131L3 -124L14 -117L10 -115L6 -94L2 -89L2 -37L5 -28L6 -10L10 -5L9 0Z',D);
 shape(c,'M-8 -114L-2 -114L-1 -96L-5 -96ZM0 -114L8 -114L5 -96L1 -96Z',F);
 stroke(c,'M-7 -4L7 -4M-5 -9L5 -9M-4 -28L4 -28M-10 -117L10 -117M-4 -121L0 -123M-1 -85L-1 -39M-3 -26L-4 -11',F,.8);
 for(let y of [-27,-32,-86,-91])oval(c,0,y,4,1.3,I);
 for(let s of [-1,1])at(c,0,-66,s,0,()=>stroke(c,'M0 -3C1 -12 12 -14 10 -7Q9 -5 7 -8M1 -5Q7 -9 11 2',D,1.2),1)
}
function sedan(c,p){
 const {ink:I,dark:D,paper:F}=p;
 shape(c,'M-31 -66Q-29 -84 0 -86Q29 -86 32 -69L37 -32L36 42Q37 79 25 86L-25 86Q-37 79 -36 42L-37 -32Z',F,D,1.5);
 shape(c,'M-27 -30Q-3 -37 28 -30L23 -9L-22 -8ZM-31 -25L-25 0L-26 37L-32 56ZM31 -25L25 0L26 37L32 56ZM-24 47Q0 50 24 47L26 64L-27 64Z',I);
 shade(c,'M-24 -68Q-2 -82 25 -68L23 -40L-24 -40ZM-21 -4L21 -4L23 43L-22 43Z',p,1.45,-.76,.26);
 stroke(c,'M-34 -21L-28 -65Q0 -73 28 -65L33 -24M0 -66V-36M-34 51L-28 73Q0 79 28 73L34 51M-31 81Q0 88 31 81',I,1.1);
 stroke(c,'M-23 -29L-16 -12M-18 -28L-10 -11M0 -32L0 -9M3 52L11 62M-32 19L-24 19M25 19L33 19',F,1.4);
 for(let s of [-1,1]){
  oval(c,26*s,-70,6,8,D);oval(c,26*s,-70,4,5,F);oval(c,40*s,-15,6,3,I);
  oval(c,32*s,71,3,7,I)
 }
}
function branches(c,p,seed){
 const rnd=random(seed);
 function branch(x,y,a,l,w){
  let X=x+l*Math.cos(a),Y=y+l*Math.sin(a);
  shape(c,'M'+(x-w)+' '+y+'Q'+((x+X)/2-1)+' '+((y+Y)/2)+' '+X+' '+Y+'Q'+((x+X)/2+w+2)+' '+((y+Y)/2)+' '+(x+w)+' '+y,p.ink);
  if(l>16)for(let s of [-1,1])branch(X,Y,a+s*(.22+rnd()*.7),l*(.58+rnd()*.21),w*.61);
  else for(let j=0;j<29;j++)oval(c,X+(rnd()-.5)*36,Y+(rnd()-.5)*30,.4+rnd()*1.8,1+rnd()*3,p.ink,rnd()*pi)
 }
 branch(-5,0,.92,71,5)
}
function street(c,p){
 const {ink:I,dark:D,paper:F}=p,rnd=random(43);
 box(c,0,0,390,844,F);
 shade(c,'M0 72H145L133 112L241 163L181 195L140 170L22 232L0 210ZM390 527L264 590L312 613L213 665L390 749Z',p,2.4,-.48,.083);
 shade(c,'M0 606L204 712L166 729L242 771L196 802L278 844H0Z',p,2.6,.47,.115);
 c.save();c.globalAlpha=.53;
 for(let s of [1,-1])at(c,s>0?0:390,0,s,0,()=>{
  const edge='M0 0H63V297Q63 328 0 352ZM0 510Q63 531 63 569V844H0Z';
  shape(c,edge,'#EFEBD9',D,1.4);
  shade(c,'M63 74H68V302Q69 332 0 358V352Q63 328 63 297ZM0 510Q63 531 63 569V844H70V563Q66 526 0 503Z',p,1.6,-.8,.34);
  c.save();c.clip(new Path2D(edge));
  for(let i=0;i<29;i++){
   let y=i*31;
   stroke(c,'M0 '+y+'l56 1m'+(-23-i%2*13)+' 0v30M54 '+y+'h8',I,.55);
   stroke(c,'M53 '+(y+1)+'l-8 0m-16 0l-7 0',I,.95)
  }
  stroke(c,'M55 0V299Q55 320 0 343M0 517Q55 536 55 564V844',D,1.2);c.restore();
  for(let y of [269,564]){
   box(c,69,y,14,25,D);
   for(let j=0;j<7;j++)box(c,70,y+2+j*3,11,1.45,F)
  }
 },1);
 // La pintura gastada del paso deja asomar el árido.
 c.globalAlpha=.17;box(c,0,363,390,132,I);c.globalAlpha=.87;
 for(let x=14;x<390;x+=38){
  box(c,x,371,22,116,F);
  for(let j=0;j<95;j++)box(c,x+rnd()*21,369+rnd()*119,.5+rnd(),rnd()*5,'#0000001a')
 }
 c.globalAlpha=.7;
 for(let i=0;i<2500;i++){
  const x=rnd()*390,y=rnd()*844;
  if(x>98&&x<294&&rnd()>.17)continue;
  oval(c,x,y,.13+rnd()*.52,.17+rnd()*.22,I)
 }
 at(c,280,292,1,-.28,()=>{
  oval(c,0,0,21,17,I);oval(c,0,0,19,15,F);oval(c,0,0,17,13,I);
  for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++)if(i*i+j*j<11)box(c,i*4.5-1.6,j*4-1,3,1.8,F);
  stroke(c,'M-46 6L-37 4L-32 8L-26 5L-18 7M-33 7L-29 17L-34 21',I,.7)
 });
 c.globalAlpha=.29;branches(c,p,87);
 at(c,410,874,1,pi,()=>branches(c,p,29));
 c.globalAlpha=.8;
 shade(c,'M29 299L101 262L98 256L128 241L139 247L110 267L106 264L37 307Z',p,1.2,-.55,.29);
 at(c,34,304,1,0,()=>lamp(c,p));
 at(c,384,660,.99,.065,()=>sedan(c,p));
 
 for(let y of [560,631,702,773]){
  shade(c,'M41 '+y+'l39 13l-4 4l-39 -12Z',p,1.4,-.7,.3);
  box(c,37,y-24,6,26,I);oval(c,40,y-24,4,4,D);box(c,37,y-19,6,2,F);box(c,38,y-15,1,13,F)
 }
 at(c,385,75,1,pi/2,()=>{
  for(let i=0;i<11;i++){let x=i*14;box(c,x,0,14,34,i%2?I:F);oval(c,x+7,34,7,6,i%2?I:F)}
  box(c,0,0,154,29,F);stroke(c,'M0 0H154V29H0Z',I,.9);c.font='bold 17px Times New Roman';c.fillStyle=I;c.fillText('T A B E R N A',22,22)
 });
 c.restore()
}
// Cruz de registro bajo el protagonista: reserva de papel y cuatro marcas de imprenta.
function register(c,p,x,y){
 at(c,x,y+21,1,0,()=>{
  oval(c,0,0,27,12.5,p.paper);oval(c,0,0,24,10.5,p.dark);oval(c,0,0,22.2,9.2,p.paper);
  stroke(c,'M-33 0h12M21 0h12M0 -17v8M0 9v8',p.dark,1.4)
 },1)
}
// Tanqueta vista desde arriba, en el mismo grabado que el sedán: casco de papel con filete oscuro,
// ruedas y faldones en tinta, chapa rayada en sombra a la derecha, torreta con cañón de agua y barra de luces.
function armour(c,p){
 const {ink:I,dark:D,paper:F,mid:M}=p;
 for(let s of [-1,1])for(let y of [-60,-22,24,60]){
  shape(c,`M${s*36} ${y-13}h${s*9}q${s*3} 0 ${s*3} 3v20q0 3 ${-s*3} 3h${-s*9}Z`,D);
  for(let j=-9;j<=9;j+=4.5)stroke(c,`M${s*38} ${y+j}h${s*7}`,F,1.1)
 }
 shape(c,'M-29 -88L29 -88L38 -66L39 82Q39 90 31 90L-31 90Q-39 90 -39 82L-38 -66Z',F,D,1.6);
 // glacis inclinado y visores blindados
 shape(c,'M-29 -88L29 -88L36 -66L-36 -66Z',F,D,1.1);
 shade(c,'M-29 -88L29 -88L36 -66L-36 -66Z',p,1.3,-.76,.3);
 shape(c,'M-24 -64L-4 -64L-5 -56L-23 -56ZM4 -64L24 -64L23 -56L5 -56Z',I);
 stroke(c,'M-20 -62L-14 -57M8 -62L14 -57',F,1.2);
 // faldones laterales y costados en sombra
 for(let s of [-1,1])shape(c,`M${s*33} -64L${s*39} -64L${s*39} 84L${s*33} 84Z`,s<0?F:I,D,1);
 shade(c,'M10 -54L33 -54L33 84L10 84Z',p,1.45,-.76,.26);
 // placas, juntas y remaches
 stroke(c,'M-33 -54H33M-33 -16H33M-33 30H33M-33 54H33M0 -54V-26M0 30V54',D,.9);
 for(let y of [-52,-18,28,52])for(let x=-30;x<=30;x+=10)oval(c,x,y,.9,.9,D);
 // escotillas traseras y rejilla del motor
 for(let s of [-1,1])shape(c,`M${s*4} 58h${s*24}v26h${-s*24}Z`,F,D,1);
 for(let y=61;y<82;y+=3.4)stroke(c,`M-26 ${y}H-6M6 ${y}H26`,I,1.4);
 // barra de luces
 box(c,-26,36,52,9,D);box(c,-24,38,22,5,F);box(c,2,38,22,5,M);
 // torreta con cañón de agua
 shape(c,'M-3 -20L3 -20L3 -88L-3 -88Z',D);box(c,-5,-92,10,6,D);stroke(c,'M-1.2 -24V-84',F,.8);
 oval(c,0,2,22,21,D);oval(c,0,2,20.2,19.2,F);
 shade(c,'M0 -20A20 19 0 0 1 0 22Z',p,1.4,-.76,.4);
 oval(c,-7,-4,7,7,D);oval(c,-7,-4,5,5,F);stroke(c,'M-11 -4h8M-7 -8v8',D,.9);
 for(let a of [-.6,.2,1])box(c,12*Math.cos(a)-2,2+12*Math.sin(a)-2,4,4,I);
 stroke(c,'M-20 2A20 19 0 0 1 20 2',D,.8);
 for(let i=0;i<10;i++){const a=tau*i/10;stroke(c,`M${36*Math.cos(a)} ${40+12*Math.sin(a)}L${(48+i%2*8)*Math.cos(a)} ${40+(20+i%2*6)*Math.sin(a)}`,D,1.4)}
}
function patrol(c,p,x,y,r,armoured=false){
 at(c,x,y,.62,r,()=>{
  if(armoured){armour(c,p);return}
  sedan(c,p);box(c,-27,-22,54,10,p.dark);box(c,-25,-20,24,6,p.paper);box(c,3,-20,22,6,p.mid);
  for(let s of [-1,1])for(let y=0;y<5;y++)box(c,s*31-3,-2+y*9,6,5,y%2?p.dark:p.paper);
  for(let i=0;i<10;i++){const a=tau*i/10;stroke(c,`M${40*Math.cos(a)} ${-17+16*Math.sin(a)}L${(54+i%2*10)*Math.cos(a)} ${-17+(26+i%2*8)*Math.sin(a)}`,p.dark,1.6)}
 })
}
// Aviso de tiro. Siguiendo: trazo discontinuo. Fijado: filete continuo con puntas, ya no gira.
function aim(c,p,x,y,tx,ty,locked){
 const a=Math.atan2(ty-y,tx-x),l=Math.hypot(tx-x,ty-y)+(locked?70:0);
 at(c,x,y,1,a,()=>{
  if(locked){stroke(c,`M16 0H${l}`,p.paper,3.6);stroke(c,`M16 0H${l}`,p.dark,1.4);for(let d=44;d<l;d+=34)stroke(c,`M${d-4} -4l4 4l-4 4`,p.dark,1.2)}
  else{c.setLineDash([5,5]);stroke(c,`M16 0H${l}`,p.paper,3);stroke(c,`M16 0H${l}`,p.dark,1);c.setLineDash([])}
 })
}
function flash(c,p,x,y,a){at(c,x,y,1,a,()=>shape(c,'M0 0L11 -10L9 -3L24 -6L13 0L26 7L9 3L12 11Z',p.paper,p.dark,1.2))}
function bullet(c,p,x,y,a){at(c,x,y,1,a,()=>{stroke(c,'M-16 0H0',p.paper,4.4);stroke(c,'M-16 0H0',p.dark,2.2);stroke(c,'M-29 0H-20',p.dark,1)})}
export {armour,lamp,sedan,branches,street,register,patrol,aim,flash,bullet};
