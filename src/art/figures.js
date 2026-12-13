// Extraído de docs/art/concept.html: una función de dibujo por figura. No redibujar.
import {pi,tau,clamp,random,sheet,at,oval,box,stroke,shape,burin,printTone,shade,silhouette} from './print.js';
function hand(c,x,y,r,s=1){
 const {P,L,grad,hatch}=burin(c);
 at(c,x,y,s,r,()=>{
  // dorso, cuatro dedos recogidos y pulgar
  P('M-4 -5Q-5 0 -6.5 3L-6 8Q-5.5 11 -4 10.4L-3.6 13Q-2.5 15.6 -1 14L-.6 15Q1 17 2.4 15L2.8 14Q4.6 15 5.4 12.4L6.6 7.4Q8.6 8 9 5.4Q8 1 5 -1L4 -5Z',grad(-5,1,7,7,255,246,150),1);
  L('M-3.7 8L-3.8 12.4M-.8 9L-.7 14.4M2.2 9L2.6 14.3M-5.4 4.4Q0 6 5.8 4.4M5 -.4Q6.6 3 6.6 7',.7);
  hatch([-2.6,-3,-3,0,-3.6,2.6],[3,-3,3.4,0,3.6,2.6],5,110,.42);
  L('M-4.6 6.4h1.6M-1.6 7h1.6M1.4 7h1.6',.5,90)
 })
}
function shoe(c,x,y,r,s=1){
 const {P,L}=burin(c);
 at(c,x,y,s,r,()=>{
  P('M-6 -4L6 -4L9 1Q13 4 18 5Q24 10 17 12Q10 14 -1 10L-7 10Z',5);
  L('M-6 7Q16 13 19 9M6 4Q13 7 15 6M-3 -1L1 0',.95,255)
 })
}
function trouser(c,front,phase=0){
 const {P,L,grad,hatch}=burin(c);
 at(c,front?8:-10,1,1,phase*(front?1:-1),()=>{
  if(front){
   P('M-16 -9L10 -7Q9 2 18 24L16 32L19 36L24 72L21 77L25 81L7 84L8 78L4 75L0 40L-5 35L-15 9Z',grad(-7,30,20,24,0,105,22,0));
   P('M-11 0L5 27L16 30L2 31L14 38L4 37L10 72L5 60L0 41Z',2,0);
   hatch([1,41,9,47,17,45],[8,72,16,76,21,71],12,235);
   hatch([4,38,10,57,9,65],[11,41,13,51,14,61],6,0,.68);
   L('M-4 2L9 26M3 32L11 36M10 40L16 71M9 78L18 76',.9,245);
   shoe(c,16,83,-.1)
  }else{
   P('M-14 -7L12 3L-7 34L-13 39L-16 44L-41 64L-45 60L-51 56L-46 51L-46 47L-26 26Z',grad(-28,15,-9,30,5,120,0,12));
   P('M-13 5L-19 29L-16 34L-25 34L-42 57L-7 35L9 5Z',0,0);
   L('M-17 13L-23 27L-20 30M-25 37L-44 52M-44 55L-37 58',.85,224);
   shoe(c,-46,58,1.14,.96)
  }
 })
}
function caseArm(c,phase=0,bare=false){
 const {P,L,grad,hatch}=burin(c);
 at(c,-22,-55,1,phase,()=>{
  P('M5 -4Q-9 -6 -11 9L-13 26L-11 29L-13 33L-10 53L3 52L6 36L3 28L9 7Z',grad(-12,23,5,22,116,14,0));
  hatch([-10,9,-7,14,2,13],[-12,26,-6,32,1,29],9,245);
  L('M-9 37L-6 48M-10 33L-4 29L-8 29',1,235);
  P('M-10 51L3 51L2 57L-10 56Z');hand(c,-4,59,-.2,.83);
  if(!bare)at(c,-5,69,-1,-.12,()=>{
   P('M-9 2L-7 -7L6 -7L9 2L5 2L4 -4L-5 -4L-5 2Z',15);
   P('M-24 0L22 0L27 5L27 32L-20 32L-24 29Z',grad(-20,0,-12,30,90,8,2),1.6);
   L('M-22 2L21 2L21 29L-21 29ZM-22 12Q0 16 21 12M23 3L24 29',.95,255);
   for(let i of [-14,12])P('M'+i+' 11h4v6h-4Z',255,.6);
  },1)
 })
}
function clerkHead(c,x=2,y=-73,s=1){
 const {P,L,E,grad,hatch}=burin(c);
 at(c,x,y,s,.17,()=>{
  P('M-11 7Q-20 -17 -3 -20Q16 -22 15 -5L14 0L18 6L14 8Q15 20 7 19L-5 16L-10 22L-15 13Z',grad(-6,-18,8,16,245,255,244,145));
  P('M-11 13Q-22 3 -16 -12Q-9 -23 2 -20Q-11 -15 -3 -11L6 -10L5 -7L-3 -4L-4 7L-8 5Z',5);
  hatch([-16,-7,-13,-13,-7,-14],[-11,1,-9,-5,-4,-5],5,235,.73);
  P('M-5 8Q-12 5 -10 0Q-8 -3 -5 1L-3 6',212,.7);
  L('M-8 4L-8 2L-6 4M-4 0L4 1M9 0L10 3L14 7L10 8M7 12L14 11M9 14L12 14',1.1);
  P('M1 -1L9 0Q10 8 4 6Q1 6 1 -1ZM11 0L17 -1Q17 5 14 5Z',232,1.4);
  E(6,2,1.1,1.4);E(14,2,1,1);
  L('M0 -3L7 -2M10 -3L14 -4M1 -6L11 -6',.8);
  hatch([-4,8,-2,11,0,12],[4,7,5,11,8,15],6)
 })
}
function maw(c){
 const {P,L,E,grad,hatch}=burin(c);
 P('M-16 -84C-34 -90 -40 -104 -32 -114C-30 -102 -20 -96 -8 -93Z',grad(-36,-110,-10,-90,250,150,30),1.5);P('M18 -92C22 -106 34 -112 44 -108C36 -104 32 -96 30 -84Z',grad(20,-100,44,-104,150,30),1.5);
 P('M-25 -53C-23 -87 -12 -98 6 -95Q30 -95 29 -68Q37 -46 33 -18Q36 11 15 13C-6 14 -11 -8 -15 -26Z',grad(-19,-56,31,-65,22,155,250,177,49),1.7);
 P('M-14 -52C-19 -78 19 -85 26 -64C30 -44 20 -29 27 -12Q25 12 11 5Q0 1 -3 -18Z',3,2);
 hatch([-23,-51,-20,-78,-8,-83],[-12,-53,-13,-72,4,-78],7);
 hatch([29,-61,31,-46,26,-30],[33,-41,32,-23,29,-17],5);
 P('M-17 -77Q-3 -84 7 -81Q18 -84 25 -79Q8 -82 -7 -76L-14 -70Z',0,0);
 L('M-14 -80Q-4 -86 9 -84M-10 -86Q0 -90 15 -87M1 -92Q7 -93 15 -91M21 -81L28 -73',.9);
 for(let i=0;i<8;i++){
  const u=i/7;
  at(c,-12+36*u,-63-10*Math.sin(pi*u),1,u-.5,()=>{
   let h=7+(i*7%5);P('M-2.8 -2Q-4 1 -2 '+h+'Q0 '+(h+2)+' 2 '+(h-1)+'L3 0Z',grad(0,-2,1,h,95,250,248),.85);L('M-1 1L0 4',.5)
  })
 }
 for(let i=0;i<7;i++)at(c,3+i*3.65,-9+10*Math.sin(i*pi/6),.83,(i-3)*.26,()=>P('M-2 0L-1 -9Q1 -13 3 -9L3 0Z',219,1));
 P('M6 -53C13 -40 2 -24 9 -15C20 0 45 -22 50 12C41 -11 22 14 6 -5Q-2 -18 6 -53Z',grad(11,-12,10,3,220,110,24));
 L('M7 -31C2 12 40 -16 47 4M-7 -41Q-5 -23 2 -16M19 -47L23 -24',1,244);
 for(let i=0;i<5;i++)L('M'+(1+i*3)+' -55Q'+(8+i*2)+' -68 20 -51',.6,167);
 L('M2 -62Q1 -43 4 -39M20 -62Q19 -38 22 -32M13 -64L15 -56',.69,240);
 for(let [x,y,h] of [[-2,-22,22],[14,-30,26],[21,-18,16]])P(`M${x-4} ${y}Q${x-6} ${y-h*.5} ${x+1} ${y-h}Q${x+2} ${y-h*.5} ${x+5} ${y-h*.4}Q${x+6} ${y-h*.2} ${x+4} ${y}Z`,246,.8)
}
function jaw(c,p,{step=0,kit,G=sideGait(0)}={}){
 const {P,L,grad,hatch}=burin(c);
 sideLeg(c,G.far,{t:[34,8,0,0]});sideLeg(c,G.near,{t:[140,70,8,0]});
 at(c,23,-53,1,-step,()=>{
  P('M-9 2Q5 -8 12 8L15 25L27 39L20 50L3 36L-7 19Z',grad(1,17,10,8,0,72,4));
  P('M20 48L27 39L32 44L25 53Z');hand(c,30,49,-.76,.86);
  L('M8 16L10 26L5 28L14 27M14 31L23 38',1,204)
 });
 P('M-25 -58L-9 -66L9 -65Q30 -61 29 -41L21 -19L27 4L10 9L4 3L-19 12L-34 9L-25 -20Z',grad(-23,-21,23,-30,10,98,3,51,0),1.8);
 P('M-14 -63L5 -26L12 -63Z');
 P('M-5 -59L5 -60L3 -54L9 -40L5 -26L-1 -42L1 -54Z',0);
 P('M-11 -66L-22 -55L-14 -52L-18 -47L7 -22L-4 -55ZM11 -63L18 -55L15 -53L19 -49L8 -29Z',67,1,240);
 hatch([-11,-37,-10,-29,-16,-22],[2,-22,-1,-18,-3,-9],8,5,.95);
 L('M-24 -11L-11 -13M5 -23L6 -3M13 -40L23 -42M-22 5L-4 2',1,255);
 hatch([-23,-39,-18,-32,-11,-32],[-22,-19,-13,-13,1,-14],10,217);
 caseArm(c,step+.1,!!kit);
 if(kit)kit();else if(p.hot)maw(c);else clerkHead(c)
}
function profile(c,x,y,angle,angry=false,covered=false){
 const {P,L,E,grad,hatch}=burin(c);
 at(c,x,y,1,angle,()=>{
  // frente, puente, nariz, labios y mentón en un solo perfil
  P('M-16 21L-16 0Q-15 -13 -8 -15L10 -14Q15 -12 15 -6L14.2 -2L19 5Q19.4 7.2 15.4 7.2L15.6 9Q16.4 10.2 14.8 11L15.2 13Q14.4 17.4 9 18L3 17.4L-5 13L-8 24Z',grad(-12,10,14,0,26,186,255,238));
  if(covered){P('M-14 -14L-5 -14L-4 5L-12 10Z',5)}else{
  P('M-13 3Q-23 -4 -21 -16L-25 -21L-15 -18Q-20 -21 -19 -26Q-11 -22 -3 -24Q10 -28 18 -19L23 -21Q22 -10 8 -11L13 -8L1 -10L-3 3L-9 5L-13 12Z',3);
  hatch([-19,-17,-9,-22,4,-22],[-7,-9,-6,-16,11,-14],7,225,.85);
  }
  P('M-3 6Q-10 4 -8.4 -2Q-4.6 -5 -3 1',233,.7);L('M-6.4 -.4Q-7.4 2 -5 3.4',.55);
  if(angry){P('M5 -5.4L15.4 -2.6L14.4 .8L8 .2Z',0,.6);L('M3.4 -8L15.6 -3.6',2.3);L('M10 -1.6l2.6 .5',.8,255)}
  else{L('M5 -5.4Q10 -7.6 14.6 -5',1.5);P('M7 -2Q10 -4.6 13.4 -2.6Q10 -1 7 -2Z',252,.7);E(11.2,-2.7,1.15,1.35);L('M7.4 -.6Q10 0 12.6 -1',.45)}
  L('M15.2 5.2Q13 6.4 13 4.2M15.4 9.2L11.4 9.7M14.6 11.2Q12.4 12.2 10.6 11M9 3.6Q7.2 8 9 11.4',.8,angry?20:0);
  hatch([-1,6,2,12,6,15.6],[3,3.6,5.4,8.4,8.6,11],5,70,.48);
  hatch([-3,6,0,12,4,14],[1,4,3,8,7,9],4);
  L('M9 18Q2 17 -4.6 11.4',.75)
 })
}
function player(c,p,{step=0,reach=0,G=sideGait(0)}={}){
 const {P,L,E,grad,hatch}=burin(c),hot=p.hot;
 sideLeg(c,G.far,{t:[34,8,0,0],w:9});sideLeg(c,G.near,{t:[146,74,8,0],w:9});
 at(c,21,-47,1+reach*.7,hot?-.83-reach*2.3:-step,()=>{
  P('M-8 -8Q5 -16 11 2L14 18L12 21L18 24L29 37L15 47L-1 31L-8 13Z',grad(-5,25,19,12,34,170,253,170),2);
  L('M1 22L12 21L4 26M11 40L23 31M7 36L12 38',1.3);
  hand(c,24,44,-.58,1.08)
 });
 // El faldón queda a contraluz, abierto por la zancada.
 P('M-14 -65L10 -61Q29 -56 28 -37L23 -25L23 -10L45 28L30 35L15 11L13 38Q-17 46 -66 21L-51 18L-30 -6L-25 -40Z',grad(-39,3,28,21,72,194,249,250,124,251),2.1);
 P('M-23 -38L-10 -27L-20 -5L-55 21L-25 16L-36 29L-8 -7Z',24,0);
 P('M8 -42L20 -11L18 28L14 35L12 -7Z',3,0);
 P('M-15 -63L-19 -48L-10 -48L-15 -42L12 -18L4 -50L13 -32L22 -51L14 -52L16 -64Z',248,1.6);
 hatch([-9,-45,-6,-37,2,-33],[-18,-38,-14,-29,-4,-27],8,4,.65);
 hatch([-36,17,-28,13,-24,7],[-34,28,-27,22,-23,14],8);
 hatch([22,-19,23,-14,22,-11],[37,18,40,25,40,28],9);
 L('M-26 -34L-7 -13L-23 27M-36 25L-20 1M-8 33L-3 2L2 -4M31 12L38 27M14 9L18 7',1.25);
 hatch([-12,24,-3,27,9,25],[-14,36,0,41,12,36],8);
 P('M-28 -12Q-10 -6 22 -13L24 -6Q-1 1 -29 -6Z',15);
 P('M5 -10L14 -11L15 -4L6 -3Z',245,.65);E(10,-7,2.4,1.5);
 at(c,-22,-48,1,hot?.83:step+.33,()=>{
  P('M6 -8Q-12 -13 -14 10L-20 27L-15 33L-10 55L6 53L3 29L9 11Z',grad(-18,20,8,26,118,254,232,40),1.9);
  P('M-18 25L-4 22L-15 30L0 30L-11 34L-8 46L-14 40Z',4,0);
  hatch([0,-3,9,-2,7,11],[-12,14,2,14,2,25],9);
  L('M-10 47L4 44M-11 50L4 47',1.4);
  hand(c,-2,57,.16,1.03)
 });
 profile(c,hot?14:4,-70,hot?.39:.18,hot);
 P('M-19 -69L6 -52L21 -56L12 -36L3 -44L-15 -51Z',8);
 P('M-12 -60C-38 -75 -48 -42 -77 -62Q-64 -44 -55 -45L-62 -40Q-35 -35 -26 -51L-10 -53Z',4);
 L('M-71 -56Q-56 -42 -38 -54M-55 -43Q-38 -45 -34 -52M-15 -61L2 -50L13 -49',1,243)
}
function sneaker(c,x,y,a){
 const {P,L}=burin(c);
 at(c,x,y,1,a,()=>{
  P('M-6 -5L4 -5Q8 2 17 2Q25 3 21 9Q13 13 0 9L-8 8Z',241,1.6);
  P('M-6 -3L1 -2L4 4L17 4L6 7L-6 4Z',0);
  L('M-7 6Q16 12 22 6M4 1L8 -1M7 3L11 1')
 })
}
function needle(c,p,{step=0,G=sideGait(0)}={}){
 const {P,L,E,grad,hatch}=burin(c),m=p.hot;
 if(m){L('M-46 44L50 -98',4.2);L('M-46 44L50 -98',1.6,210);P('M50 -99C28 -113 -2 -109 -24 -86C2 -99 26 -98 47 -91Z',grad(-22,-100,50,-100,252,150,30),1.4)}
 sideLeg(c,G.far,{t:[120,60,10,0],w:8,skin:true,sock:true,foot:'sneaker'});
 sideLeg(c,G.near,{t:[255,236,130,30],w:8,skin:true,sock:true,foot:'sneaker'});
 const sw=G.sw,rF=sw>0?0:sw<0?.5:.25,rN=sw>0?0:sw<0?-.8:-.4,piv=(x,y,r,fn)=>at(c,x,y,1,r,()=>at(c,-x,-y,1,0,fn));
 piv(24,-38,rF,()=>{P('M24 -46L42 -19L56 -40L62 -35L51 -8Q47 0 40 -5L19 -24Z',grad(36,-14,48,-29,10,186,249));
 hand(c,60,-40,-2.9,.78)});
 P('M-22 -8L7 -9L21 1L7 20L-7 17L-12 22L-31 13Z',4);
 L('M-19 -6L-27 12L-17 17M4 16L17 1M1 15L13 0',1.8,245);
 P('M-21 -10L-13 -24Q-9 -50 12 -59L29 -57Q23 -42 32 -33L26 -23L18 -20L8 -3Z',grad(-9,-32,23,-15,66,252,238,47),1.7);
 hatch([-34,-36,-29,-39,-23,-39],[-31,-29,-22,-32,-14,-32],5);
 P('M-18 -14L-12 -25L18 -20L10 -7Z',8);
 L('M-15 -16L10 -11M16 -50Q9 -31 26 -27',1.5,255);
 hatch([-6,-32,-3,-26,1,-26],[4,-42,6,-29,11,-28],6);
 piv(2,-48,rN,()=>{P('M10 -53Q-1 -58 -16 -46L-39 -40L-49 -12L-43 -6L-28 -29Q-9 -28 9 -39Z',grad(-10,-49,-8,-32,230,252,47,10),1.5);
 hand(c,-47,-9,.45,.82)});
 L('M-46 -17L-39 -13M-48 -14L-41 -10',2);
 P('M22 -77C-4 -98 -27 -59 -52 -80Q-40 -58 -20 -65C-35 -58 -43 -58 -58 -69Q-36 -45 -12 -64Q5 -75 18 -69Z',2);
 hatch([-50,-73,-29,-59,-7,-75],[-33,-68,-9,-82,11,-78],5,238,.74);
 if(!m){
  profile(c,26,-67,.04,false,true);
  P('M8 -78Q14 -94 32 -89L44 -78L56 -73Q46 -69 27 -74L9 -71Z',grad(20,-90,26,-71,252,208,120),1.5);
  L('M10 -75Q33 -80 53 -73',1.6)
 }else{
  // Parca: cogulla, calavera y sudario al viento
  P('M4 -62C0 -86 14 -99 34 -93Q48 -87 46 -70L40 -55L24 -49L10 -52Z',grad(8,-90,40,-60,70,10,96),2);
  P('M24 -85Q42 -87 44 -72L42 -64L44 -58L36 -53L28 -55L22 -66Z',grad(24,0,44,0,196,255),1.3);
  E(36,-73,4.3,4.7);E(37,-74,1.2,1.4,235);P('M42 -66L40 -61L43.4 -61Z',0,0);
  L('M30 -57L42 -58M33 -59v4M36 -59v4M39 -60v4',.8);hatch([24,-78,26,-70,25,-62],[30,-80,31,-70,29,-60],5,60,.5);
  L('M8 -64Q10 -86 30 -91',1,235)
 }
}
function parcel(c){
 const {P,L,hatch,grad}=burin(c);
 P('M-65 -69L-12 -82L12 -67L2 -1L-14 3L-69 -8Z',grad(-59,-60,2,-51,28,125,17,0),2);
 P('M-65 -69L-12 -82L12 -67L-15 -54Z',grad(-58,-69,-8,-79,241,141,52));
 P('M-65 -69L-15 -54L-16 -33L-66 -46Z',grad(-46,-68,-51,-43,111,12,70));
 L('M-65 -66L-18 -52L-18 -1M-65 -43L-19 -31M-32 -54L-32 -28L-25 -26L-25 -52M-60 -61L-60 -36L-54 -34L-54 -60',1,243);
 P('M-61 -30L-30 -23L-30 -11L-61 -18Z',247);
 hatch([-60,-27,-51,-26,-46,-24],[-60,-21,-52,-20,-46,-19],4);
 L('M-42 -23L-34 -21L-34 -16L-42 -18Z',1.2)
}
function eye(c,x,y,s,r=0){
 const {P,L,E,hatch}=burin(c);
 at(c,x,y,s,r,()=>{
  P('M-16 0Q-2 -16 17 -1Q2 12 -16 0Z',255,1.8);
  E(1,-1,6.6,6.8);E(1,-1,5,5,152);E(1,-1,3.8,5);E(-1,-3,1.7,1.6,255);
  L('M-15 -3Q0 -18 15 -4M-11 5Q-1 11 11 5',.88);
  hatch([-9,-8,-9,-10,-11,-11],[13,-6,16,-7,16,-9],8)
 })
}
// Trono: rueda dentro de la rueda, llanta sembrada de ojos, fuego en la base.
function throne(c,view='side'){
 const {P,L,E,grad,hatch}=burin(c),back=view==='back';
 const ring=(a,b)=>`M${-a} -42a${a} ${b} 0 1 0 ${2*a} 0a${a} ${b} 0 1 0 ${-2*a} 0`;
 for(let i=0;i<9;i++){const x=-52+i*13;P(`M${x-5} 6Q${x-8} -12 ${x} ${-24-i%3*5}Q${x+7} -12 ${x+5} 6Z`,i%2?250:196,.9)}
 L(ring(24,56),11.5);L(ring(24,56),7.5,220);L(ring(62,45),15);L(ring(62,45),11,238);L(ring(62,45),1,5);
 for(let i=0;i<12;i++){const a=tau*i/12+.26;eye(c,62*Math.cos(a),-42+45*Math.sin(a),.4,a+pi/2)}
 hatch([-20,-92,-25,-70,-27,-48],[-15,-95,-19,-70,-21,-48],4,5,.6);
 if(back){E(0,-42,13,13,5);E(0,-42,9,9,150);for(let i=0;i<8;i++)L(`M0 -42L${22*Math.cos(i*pi/4)} ${-42+22*Math.sin(i*pi/4)}`,1.2)}
 else eye(c,view==='side'?7:0,-42,1.55,0)
}
function carillon(c,view='side'){
 const {P,L,E,grad,hatch}=burin(c),front=view==='front',back=view==='back';
 P('M-16 -84Q-22 -100 -8 -104Q6 -106 3 -87L-3 -86Q-1 -99 -8 -98Q-14 -96 -10 -85Z',75,1.7);
 P('M-77 -5C-46 -36 -73 -81 -18 -91C45 -100 34 -43 73 -26L77 -15L-73 7Z',grad(-64,-56,46,-82,8,105,225,249,108,5,71),2);
 for(let i=0;i<13;i++){
  const x=-55+i*8;
  L('M'+(-20+i*2)+' -86Q'+x+' -69 '+(x*1.24)+' '+(-6-i*1.4),i%4?1:2.1,i%4?35:249)
 }
 hatch([-54,-56,-53,-52,-30,-58],[-60,-17,-51,-9,-24,-23],17);
 P('M-76 -7Q-8 -50 74 -26L79 -14Q11 -34 -75 9Z',grad(-70,3,65,-21,23,244,72,232,26),2);
 P('M-75 7C-77 -14 67 -43 79 -15C75 10 -53 28 -75 7Z',0,1.8);
 L('M-72 7C-49 -14 48 -34 74 -15M-43 12Q18 14 64 -6',1,251);
 for(let i=0;i<16;i++){
  let x=-62+i*8,y=5-.15*x-.0017*x*x;if(x>-19&&x<18)continue;
  P('M'+x+' '+y+'q-3 15 '+(i%3*6-7)+' '+(23+i*7%25)+'q12 -23 11 -41Z',grad(x,y,x+8,y,0,200,7),.91)
 }
 P('M-8 -13L9 -16Q6 10 17 20Q25 37 6 46Q-15 44 -12 27L-6 14Z',grad(-10,26,15,23,40,255,219,24),1.8);
 if(back){L('M3 16Q8 30 4 42M-2 18Q-4 30 0 44',1.2);L('M-14 -88Q-30 -50 -36 -8',2.4,249);L('M-10 -88Q-25 -50 -31 -9',1.1)}
 else{eye(c,front?2:3,front?30:29,front?.95:.83,front?0:-.35);eye(c,front?-2:-9,front?-50:-54,front?1.62:1.25,front?-.12:-.2)}
 L('M-40 -76Q-34 -67 18 -82M-41 -72Q-32 -64 20 -79M-44 -66Q-35 -60 24 -75',1.1)
}
function bell(c,p,{step=0,G=sideGait(0)}={}){
 const {P,L,grad,hatch}=burin(c);
 sideLeg(c,G.far,{t:[34,8,0,0],w:10.5});sideLeg(c,G.near,{t:[140,70,8,0],w:10.5});
 if(p.hot){throne(c);return}
 parcel(c);
 P('M1 -55L33 -60Q51 -45 39 -16L29 3L-10 10L-27 4L-20 -20Z',grad(-16,-28,39,-7,0,76,241,152,0),2);
 P('M2 -41L29 -8L14 -2L-19 -31Z',9);L('M-10 -25L18 -2M-18 -27L8 -49L32 -51',1.3,247);
 P('M11 -38Q38 -19 50 -30L58 -20L48 -9L32 -8L13 -12L-11 -24Z',grad(23,-36,16,-11,254,201,60),1.6);
 hand(c,53,-28,-2.61,.95);
 profile(c,25,-61,.36,false,true);
 P('M16 -58Q25 -45 37 -48Q33 -34 21 -34L9 -50L10 -57Z',5);
 hatch([14,-54,16,-43,23,-39],[28,-43,32,-41,34,-47],7,244);
 P('M-2 -72Q13 -102 42 -82Q56 -74 49 -52L35 -63L24 -65L9 -54L-5 -58Z',grad(6,-88,-3,-59,255,215,95,21),2.1);
 P('M-2 -69Q21 -82 51 -60L49 -53Q22 -70 -3 -59Z',4);
 L('M1 -66Q17 -76 50 -56M21 -85L30 -84',1.3,246);
 at(c,-7,-43,1,step+.06,()=>{
  P('M13 1Q2 -17 -16 4L-31 31L-30 47L-27 64L-11 62L-12 36L9 16Z',grad(-20,10,3,24,55,254,188,23),1.8);
  P('M-22 13L-3 22L-7 28L-26 20Z',4);
  hatch([-27,38,-20,35,-13,36],[-26,54,-22,50,-14,51],7);
  hand(c,-19,66,-.13,1.1)
 })
}
function canopy(c,m=false,tilt=0){
 const {P,L,E,grad,hatch}=burin(c);
 at(c,0,-55,1,tilt-.16,()=>{
  if(m)for(let i=0;i<7;i++){
   let x=-64+i*20,h=46+i*31%63;
   P(`M${x-9} 0Q${x-15} ${h*.6} ${x} ${h+12}Q${x+15} ${h*.6} ${x+9} 0Z`,grad(x-9,0,x+10,0,252,214,90),1.3);L(`M${x} 2V${h+8}`,.8);for(let j=1;j<6;j++)L(`M${x} ${j*h/6}l-7 ${h/9}M${x} ${j*h/6}l7 ${h/9}`,.5)
  }
  P('M-87 5Q-78 -33 -10 -49L-8 -58L-4 -49Q59 -47 86 5Q73 0 57 13Q39 5 15 18Q-11 3 -32 13Q-56 2 -67 11Q-78 3 -87 5Z',grad(-18,-45,-23,10,243,210,46,3),1.65);
  const pts=[-87,-67,-32,15,57,86],ys=[5,11,13,18,13,5];
  for(let i=0;i<5;i++){
   const x=pts[i],y=ys[i],X=pts[i+1],Y=ys[i+1];
   const rib=(x,y)=>[x*.64-7,-39,x-2,-20];
   const a=rib(x,y),b=rib(X,Y);
   P('M-8 -48C'+a+' '+x+' '+y+'Q'+(x+X)/2+' '+(y-12)+' '+X+' '+Y+'C'+b.slice(2)+' '+b.slice(0,2)+' -8 -48Z',grad(x,-15,X,5,235,144,i%2?7:61),1.4);
   L('M-7 -47C'+a+' '+(x+1)+' '+(y-1),.85,255);
   E(x,y,1.6,2.4);
   if(m)eye(c,(x+X)/2*.91-2,-10,(X-x)/34,(i-2)*.24);
   else hatch([x+1,y-6,x+1,y-16,x*.82,y-26],[x+5,y-7,x+5,y-19,x*.82+5,y-24],4,6,.57)
  }
  if(m){
   for(let i=-2;i<=2;i++)eye(c,i*17-6,-32+Math.abs(i)*2,.49,i*.23);
   L('M-34 -56Q0 -72 34 -56',2.6);L('M-34 -56Q0 -72 34 -56',1,240)
  }
 })
}
function fan(c,p,{step=0,tilt=0,G=sideGait(0)}={}){
 const {P,L,E,grad,hatch}=burin(c);
 sideLeg(c,G.far,{t:[100,50,6,0],w:6,skin:true,foot:'heel'});sideLeg(c,G.near,{t:[252,230,120,40],w:6,skin:true,foot:'heel'});
 P('M-15 -38Q-32 -30 -27 -16L-17 1Q-36 19 -56 34Q-28 55 38 38Q24 8 19 -3L19 -15Q33 -21 19 -37Z',grad(-39,12,31,-6,12,98,19,239,58,8,99),1.8);
 hatch([-47,35,-25,19,-16,3],[-25,42,-7,19,-12,6],10,241,.86);
 L('M1 4L-1 40M9 10L18 36M-49 32Q-23 49 34 35M-20 1L18 -2',1.4,245);
 if(!p.hot){
  canopy(c,false,tilt);
  L('M28 -62L29 1C29 11 42 13 41 2',3.3);
  P('M-17 -31Q-24 -20 -6 -11L29 -20L31 -9L-8 1Q-38 -5 -29 -31Z',grad(-16,-19,-17,0,231,96,10),1.4);
  hand(c,27,-15,-1.7,.76);
  E(-17,-44,11,12);profile(c,-2,-42,.06,false,true);
  P('M-22 -39Q-31 -65 -6 -67Q13 -69 16 -53Q0 -51 -8 -39L-9 -29Z',6);
  hatch([-22,-40,-27,-54,-16,-61],[-13,-42,-6,-54,7,-54],9,247);
  hatch([-26,-45,-23,-54,-16,-58],[-23,-42,-18,-49,-10,-51],4,248);
  P('M-18 -35L5 -25L15 -30L7 -15L-11 -22Z',248)
 }else canopy(c,true,tilt)
}
// ── Vistas frontal y dorsal ─────────────────────────────────────────────
// Pierna de frente o de espalda. lift 0…1 recoge la rodilla y acorta la caña.
function legF(c,x,lift,o={}){
 const {P,L,E,grad,hatch}=burin(c);
 const {w=9,top=-8,tones=[34,112,14,0],back=false,shoeTone=5,sock=false,len=78}=o;
 const A=len-15*lift,K=len*.46-9*lift,q=w*.62;
 P(`M${x-w} ${top}L${x+w} ${top}L${x+w*.86} ${K}L${x+q} ${A}L${x-q} ${A}L${x-w*.86} ${K}Z`,grad(x-w,0,x+w,0,...tones),1.6);
 L(`M${x-w*.6} ${K}q${w*.6} ${back?-3:3} ${w*1.2} 0`,.9,tones[0]>128?10:230);
 if(tones[0]<128)hatch([x-w*.5,top+6,x-w*.4,K-8,x-w*.5,K-2],[x+w*.2,top+6,x+w*.2,K-8,x,K-2],4,225,.6);
 else hatch([x+w*.2,K+4,x+w*.3,A-18,x+w*.2,A-6],[x+w*.7,K+4,x+w*.6,A-18,x+q,A-6],4,10,.55);
 if(sock){P(`M${x-q-.6} ${A-17}L${x+q+.6} ${A-17}L${x+q} ${A}L${x-q} ${A}Z`,251,1);L(`M${x-q} ${A-13}h${2*q}M${x-q} ${A-9}h${2*q}`,1.4)}
 if(back){
  if(lift>.5){P(`M${x-5} ${A-3}Q${x-7} ${A+10} ${x} ${A+12}Q${x+7} ${A+10} ${x+5} ${A-3}Z`,shoeTone>128?120:96,1.3);L(`M${x-3} ${A+2}h6M${x-3} ${A+6}h6`,.8,235)}
  else{P(`M${x-6} ${A-3}L${x+6} ${A-3}L${x+7} ${A+7}Q${x} ${A+10} ${x-7} ${A+7}Z`,shoeTone,1.3);L(`M${x-6} ${A+5}Q${x} ${A+8} ${x+6} ${A+5}`,.9,shoeTone>128?5:245)}
 }else{
  const d=lift>.5?.72:1;
  P(`M${x-6*d} ${A-3}Q${x-9*d} ${A+9*d} ${x-4*d} ${A+12*d}Q${x} ${A+14*d} ${x+4*d} ${A+12*d}Q${x+9*d} ${A+9*d} ${x+6*d} ${A-3}Z`,shoeTone,1.3);
  L(`M${x-5*d} ${A+8*d}Q${x} ${A+11*d} ${x+5*d} ${A+8*d}M${x-2} ${A}l1 3`,.9,shoeTone>128?5:245)
 }
}
// Brazo colgante: funda cónica, codo, puño opcional y mano.
function limb(c,x,y,r,len,w,fill,cuff,hs=.95){
 const {P,L}=burin(c);
 at(c,x,y,1,r,()=>{
  P(`M${-w} -5Q${-w-2} ${len*.5} ${-w+1.5} ${len}L${w-1.5} ${len}Q${w+2} ${len*.5} ${w} -5Q0 -11 ${-w} -5Z`,fill,1.7);
  L(`M${-w+2} ${len*.46}Q0 ${len*.54} ${w-1} ${len*.42}`,.9);
  if(cuff!=null)P(`M${-w+1} ${len-6}L${w-1} ${len-6}L${w-1.5} ${len}L${-w+1.5} ${len}Z`,cuff,.9);
  hand(c,0,len+6,0,hs)
 })
}
function tube(c,d,w,fill=245){const {L}=burin(c);L(d,w+3,5);L(d,w,fill)}
// Cara de frente. La luz entra por la izquierda del pliego.
function face(c,x,y,o={}){
 const {P,L,E,grad,hatch}=burin(c);
 at(c,x,y,o.s||1,o.tilt||0,()=>{
  P('M-6 12L6 12L7 23L-7 23Z',grad(-6,0,7,0,236,150,40),1);
  P('M-14 -6Q-15 -20 0 -21Q15 -20 14 -6L13 5Q11 15 4 19L-4 19Q-11 15 -13 5Z',grad(-13,0,14,3,255,248,214,110),1.3);
  P('M-14 -3Q-18 -5 -17 2Q-16 6 -13 5Z',228,.8);P('M14 -3Q18 -5 17 2Q16 6 13 5Z',110,.8);
  hatch([5,-12,9,-2,8,8],[12,-11,13,1,10,13],7,25,.55);
  hatch([-12,5,-10,10,-6,14],[-9,3,-7,8,-4,12],4,70,.5);
  if(o.angry){
   P('M-12 -7L-2 -2L-3 3L-11 0ZM12 -7L2 -2L3 3L11 0Z',0,.6);L('M-14 -10L-1 -3M14 -10L1 -3',1.8);
   L('M-9 -2l4 1M9 -2l-4 1',.9,255)
  }else if(o.visor){P('M-13 -8L13 -8L12 0Q0 3 -12 0Z',12,0);L('M-9 -2h5M4 -2h5',.9,225)}
  else{
   L('M-11 -5Q-7 -8 -3 -5M3 -5Q7 -8 11 -5',1.4);
   P('M-10 -1Q-7 -4 -4 -1Q-7 1 -10 -1ZM4 -1Q7 -4 10 -1Q7 1 4 -1Z',252,.75);E(-7,-1.2,1.3,1.5);E(7,-1.2,1.3,1.5);
   L('M-10 1Q-7 2 -4 1M4 1Q7 2 10 1',.5)
  }
  if(o.glasses){
   P('M-13 -5h10v8q-5 2 -10 0ZM3 -5h10v8q-5 2 -10 0Z',236,1.5);E(-8,-1,1.2,1.5);E(8,-1,1.2,1.5);
   L('M-3 -3Q0 -5 3 -3M-13 -4L-16 -5M13 -4L16 -5',1.3);L('M-11 -3l3 4M5 -3l3 4',.6,150)
  }
  P('M0 -4L3 6L0 8L-2 7Z',150,0);L('M1 -4L3 6Q1 9 -2 7M-4 6Q-3 8 -2 7',.8);
  L(o.angry?'M-7 13Q0 9 7 13':'M-5 12Q0 13.5 5 12',1.2);L('M-2 15.5h4',.7);
  if(o.angry)for(let i=-2;i<=2;i++)L(`M${i*2.4} 10.6v2`,.6,255);
  if(o.beard){
   P('M-14 2Q-13 18 0 24Q13 18 14 2Q8 9 0 8Q-8 9 -14 2Z',6,1.2);
   hatch([-10,9,-8,15,-4,20],[8,9,7,15,3,21],8,225,.6);L('M-4 13Q0 11 4 13',1,240)
  }
 })
}
// Nuca. hair: 'corto', 'calva' o tono del casquete.
function nape(c,x,y,hair='corto'){
 const {P,L,E,grad,hatch}=burin(c);
 at(c,x,y,1,0,()=>{
  P('M-6 10L6 10L7 23L-7 23Z',grad(-6,0,7,0,230,140,36),1);
  P('M-14 -3Q-18 -5 -17 2Q-16 6 -13 5Z',228,.8);P('M14 -3Q18 -5 17 2Q16 6 13 5Z',110,.8);
  if(hair==='calva'){
   P('M-14 -6Q-15 -20 0 -21Q15 -20 14 -6L13 6Q8 16 0 17Q-8 16 -13 6Z',grad(-13,0,14,3,255,246,200,96),1.3);
   P('M-14 0Q0 9 14 0L13 7Q8 16 0 17Q-8 16 -13 7Z',5);
   hatch([-10,5,-9,9,-7,13],[9,5,8,10,6,14],9,232,.6);
   hatch([5,-14,9,-8,10,-2],[11,-12,13,-6,13,0],5,30,.55)
  }else{
   P('M-14 -6Q-15 -21 0 -22Q15 -21 14 -6L13 6Q8 16 0 17Q-8 16 -13 6Z',4,1.3);
   hatch([-10,-15,-11,-3,-8,10],[3,-19,3,-3,2,14],7,228,.7);
   L('M-13 7Q-8 16 0 17',.9,240)
  }
 })
}
function caseF(c,x,y){
 const {P,L,grad}=burin(c);
 at(c,x,y,1,0,()=>{
  P('M-6 1L-5 -7L5 -7L6 1L3 1L3 -4L-3 -4L-3 1Z',15);
  P('M-13 0L11 0L15 4L15 33L-10 33L-13 30Z',grad(-12,0,14,0,96,10,2),1.6);
  L('M-11 2L10 2L10 30L-11 30ZM-11 11Q0 14 10 11M12 4L13 30',.95,255);
  for(let i of [-7,3])P('M'+i+' 10h4v6h-4Z',255,.6)
 })
}
function mawF(c,back){
 const {P,L,E,grad,hatch}=burin(c);
 for(let s of [-1,1])P(`M${s*14} -92C${s*32} -94 ${s*42} -104 ${s*38} -112C${s*34} -102 ${s*22} -100 ${s*6} -98Z`,grad(-40,0,40,0,250,150,30),1.5);
 const out='M0 -101C27 -101 31 -70 29 -40C29 -8 19 11 0 11C-19 11 -29 -8 -29 -40C-31 -70 -27 -101 0 -101Z';
 if(back){
  P(out,grad(-28,0,29,0,120,235,150,40,6),1.8);
  // La sutura del cráneo debe sobrevivir a la trama en una espalda de apenas 18 px.
  for(let i=-2;i<=2;i++)L(`M${i*3} -99C${i*12} -70 ${i*12} -20 ${i*5} 8`,i===0?3.6:1.6,i<0?252:4);
  for(let i=0;i<6;i++){
   const y=-83+i*14,w=11+6*Math.sin(i*pi/5);
   L(`M${-w} ${y-6}Q-4 ${y-6} 0 ${y}Q6 ${y-6} ${w} ${y-6}`,2.5,4);
   L(`M2 ${y+2}Q7 ${y-3} ${w} ${y-3}`,1.9,250)
  }
  hatch([8,-90,20,-50,14,0],[22,-84,28,-44,22,-4],9);
  for(let s of [-1,1])for(let i=0;i<5;i++){const y=-70+i*16;P(`M${s*27} ${y}L${s*36} ${y+5}L${s*27} ${y+8}Z`,s<0?250:150,.85)}
  P('M14 6C16 26 28 34 34 22C30 24 24 16 23 4Z',grad(14,0,32,0,220,110),1.3);return
 }
 P(out,grad(-28,0,29,0,205,252,160,46),1.8);
 hatch([-27,-60,-25,-84,-10,-97],[-21,-58,-19,-80,-6,-91],6);hatch([22,-30,25,-55,22,-80],[28,-30,29,-55,26,-80],6);
 P('M0 -91C19 -91 22 -66 21 -40C21 -14 13 1 0 1C-13 1 -21 -14 -21 -40C-22 -66 -19 -91 0 -91Z',3,2);
 for(let i=0;i<20;i++){
  const a=tau*i/20+.16,x=20*Math.sin(a),y=-45-45*Math.cos(a),h=7+(i*7%5);
  at(c,x,y,1,Math.atan2(-45-y,-x*2.2)-pi/2,()=>{P(`M-3 -1Q-4 ${h*.5} 0 ${h}Q3 ${h*.5} 3 -1Z`,grad(-3,0,3,0,252,246,120),.85);L('M-1 1v3',.5)})
 }
 for(let i=0;i<9;i++){const a=tau*i/9+.5;at(c,12*Math.sin(a),-46-30*Math.cos(a),.8,a+pi,()=>P('M-2 0L0 -8L2 0Z',214,.9))}
 P('M-7 -34C-12 -12 -9 6 -5 14C0 36 15 42 20 28C13 31 9 18 9 8C9 -10 7 -22 7 -34Z',grad(-9,0,12,0,232,150,34),1.5);
 L('M0 -30C-3 -6 2 16 10 30',1,244);L('M-9 -66v22M10 -70v30M2 -74v14',.69,240);
 for(let [x,y,h] of [[-13,-6,24],[-15,-30,18],[14,-8,26],[15,-34,16]])P(`M${x-4} ${y}Q${x-6} ${y-h*.5} ${x+1} ${y-h}Q${x+2} ${y-h*.5} ${x+5} ${y-h*.4}Q${x+6} ${y-h*.2} ${x+4} ${y}Z`,246,.8)
}
// ── Vistas frontal y dorsal: gesto ──────────────────────────────────────
// Postura de marcha vista de frente o de espalda. sw = 1: la pierna izquierda del pliego adelantada;
// sw = 0: apoyo en la izquierda y rodilla derecha suelta (paso intermedio y reposo); sw = −1: la derecha.
// z > 0 es hacia la cámara: más abajo en el pliego, más grande y dibujado encima.
const rot=(p,o,a)=>{const x=p[0]-o[0],y=p[1]-o[1],C=Math.cos(a),S=Math.sin(a);return [o[0]+x*C-y*S,o[1]+x*S+y*C]};
const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
function gait(view,sw,o={}){
 const back=view==='back',d=back?-1:1,{st=1,run=0,hipW=10,hipY=-6,ground=76,arm=1,lean=1}=o;
 const g={back,d,sw,hipY,run,legs:[],arms:[]};
 if(sw){g.hipT=-.06*sw*lean;g.shT=.07*sw*lean;g.shift=sw*1.2;g.twist=sw;g.head=-.05*sw}
 else{g.hipT=.09*lean;g.shT=-.07*lean;g.shift=-3.4*lean;g.twist=-.4;g.head=.09}
 g.bob=sw?0:-1.5; // el paso intermedio sube
 for(const s of [-1,1]){
  const f=sw?(s<0?sw:-sw):(s<0?.05:-.4),z=f*d;
  const hip=rot([s*hipW,hipY],[0,hipY],g.hipT);
  let knee,ank,type,fs=1+z*.09;
  if(run&&f<-.2){ // carrera: la pierna de atrás patea y el pie sube, recogido hacia el eje
   ank=[s*2.5,ground-(sw?30:24)-z*3];knee=[hip[0]+s*5,hip[1]+(back?44:34)];
  }else{
   ank=[s*(hipW-1+(f<0?-1.6:0)+(sw?3*st:s<0?-1:3)),ground+z*(run?9:8)*st-(f<0?5*st:0)+(sw?0:s>0?-3:0)];
   const m=mid(hip,ank);knee=[m[0]+s*(f<0?-.5:1.6)+(sw||s<0?0:-4),m[1]+(f<0&&!back?-1:0)];
  }
  type=z>.1?(back?'sole':'plant'):z<-.1?(back?'heel':'tip'):(back?'heel':'plant');
  g.legs.push({s,f,z,hip,knee,ank,type,fs});
  const a=(sw?-f:(s<0?-.25:.45))*arm;
  g.arms.push({s,a,z:a*d});
 }
 g.legs.sort((p,q)=>p.z-q.z);
 return g
}
// Marcos del tronco: la cadera bascula alrededor de la pelvis, los hombros a la contra alrededor del talle.
function hips(c,g,fn){at(c,0,g.hipY,1,g.hipT,()=>at(c,0,-g.hipY,1,0,fn))}
function chest(c,g,fn){at(c,g.shift,-12+g.bob,1,g.shT,()=>at(c,0,12,1,0,fn))}
const upP=(g,p)=>rot([p[0]+g.shift,p[1]+g.bob],[g.shift,-12+g.bob],g.shT);
// Brazo según su balanceo: hacia cámara el antebrazo se acorta y la mano crece; atrás se esconde tras la cadera.
function armPose(g,A,sh,len=46,o={}){
 const {s,z}=A;let el,wr,hs=1;
 if(g.run){
  if(z>0){el=[sh[0]+s*9,sh[1]+len*.5];wr=[sh[0]-s*3,sh[1]+len*.36];hs=1.15}
  else{el=[sh[0]+s*10,sh[1]+len*.36];wr=[sh[0]+s*9,sh[1]+len*.7];hs=.95}
 }else if(z>0){el=[sh[0]+s*(3-1.5*z),sh[1]+len*.46+z];wr=[sh[0]-s*(-1.5+8*z),sh[1]+len*.84+5*z];hs=1+.16*z}
 else{el=[sh[0]+s*(2.4-2.5*z),sh[1]+len*.46];wr=[sh[0]+s*(3-5*z),sh[1]+len*.88+5*z];hs=1+.1*z}
 return {s,z,sh,el,wr,hs,behind:z<-.15}
}
// Silueta de un miembro de varios tramos con remates redondos.
function limbPath(pts,ws,cap=.7){
 const n=pts.length,A=[],B=[];
 for(let i=0;i<n;i++){
  const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)];let dx=b[0]-a[0],dy=b[1]-a[1];const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;
  A.push([pts[i][0]-dy*ws[i],pts[i][1]+dx*ws[i]]);B.push([pts[i][0]+dy*ws[i],pts[i][1]-dx*ws[i]]);
 }
 const e=pts[n-1],q=pts[n-2],l=Math.hypot(e[0]-q[0],e[1]-q[1])||1,w=ws[n-1]*cap;
 const s0=pts[0],s1=pts[1],l0=Math.hypot(s1[0]-s0[0],s1[1]-s0[1])||1,w0=ws[0]*.5;
 const R=[[s0[0]-(s1[0]-s0[0])/l0*w0,s0[1]-(s1[1]-s0[1])/l0*w0],...A,[e[0]+(e[0]-q[0])/l*w,e[1]+(e[1]-q[1])/l*w],...B.reverse()],m=R.length;
 let d='M'+mid(R[m-1],R[0]);
 for(let i=0;i<m;i++)d+='Q'+R[i]+' '+mid(R[i],R[(i+1)%m]);
 return {d:d+'Z',A,B:B.reverse()}
}
// Miembro modelado a buril: valor base con luz por la izquierda, banda de sombra y rayado de contorno.
function limbFB(c,pts,ws,t=[250,200,90,20],o={}){
 const {P,L,grad}=burin(c),{d,A,B}=limbPath(pts,ws,o.cap);
 const xs=pts.map(p=>p[0]),x0=Math.min(...xs)-ws[0],x1=Math.max(...xs)+ws[0];
 const path=P(d,grad(x0,0,x1,0,t[0],t[1],t[2]),0);
 c.save();c.clip(path);
 const inset=(k,side)=>pts.map((p,i)=>[p[0]+(side[i][0]-p[0])*k,p[1]+(side[i][1]-p[1])*k]);
 const poly=q=>'M'+q.map(String).join('L');
 L(poly(inset(1,B)),ws[1]*.95,t[2]);
 for(let i=0;i+1<pts.length;i++){
  const p=pts[i],q=pts[i+1],n=Math.max(2,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/3.4));
  for(let j=1;j<n;j++){const u=j/n,cx=p[0]+(q[0]-p[0])*u,cy=p[1]+(q[1]-p[1])*u,bx=B[i][0]+(B[i+1][0]-B[i][0])*u,by=B[i][1]+(B[i+1][1]-B[i][1])*u;
   L(`M${cx+(bx-cx)*.25} ${cy+(by-cy)*.25}Q${cx+(bx-cx)*.7} ${cy+(by-cy)*.7+1.2} ${bx} ${by+.6}`,.55,t[3])}
 }
 if(t[0]<235)L(poly(inset(.5,A)),.9,Math.min(255,t[0]+70));
 c.restore();
 L(d,1.6,8);
 if(o.fold)for(let i=1;i+1<pts.length;i++){const p=pts[i];L(`M${p[0]-ws[i]*.55} ${p[1]-.6}q${ws[i]*.5} ${o.fold} ${ws[i]*1.1} 0`,.85,t[0]>150?20:225)}
 return path
}
// Calzado. 'plant' punta a cámara, 'tip' talón levantado, 'heel' talón visto de espaldas, 'sole' suela a la vista.
function footFB(c,x,y,type,fs=1,o={}){
 const {P,L,E}=burin(c),{tone=5,kind='shoe'}=o,lt=tone>128;
 at(c,x,y,fs*(kind==='heel'?.82:kind==='boot'?1.08:1),0,()=>{
  if(kind==='boot')P('M-6.5 -14L6.5 -14L6.8 -2L-6.8 -2Z',tone,1.3);
  if(type==='plant'){P('M-6.4 -3Q-9.5 9 -4.4 12.4Q0 14.4 4.4 12.4Q9.5 9 6.4 -3Z',tone,1.3);L('M-5 8Q0 11 5 8M-2 0l1 3',.9,lt?5:245);if(kind==='sneaker')L('M-3 2h6M-3 4.6h6',.7,20)}
  else if(type==='tip'){P('M-5.4 -3Q-6.6 4 -3.4 7.6Q0 9 3.4 7.6Q6.6 4 5.4 -3Z',tone,1.3);L('M-3.6 4.6Q0 6.4 3.6 4.6',.8,lt?5:245)}
  else if(type==='heel'){P('M-6 -3L6 -3L6.8 6.4Q0 9.4 -6.8 6.4Z',tone,1.3);L('M-6 4.4Q0 7 6 4.4',.9,lt?5:245)}
  else{ // suela a la vista: puntera, planta clara y tacón oscuro
   P('M-6 -2Q-8.4 8 -4.4 13Q0 15.4 4.4 13Q8.4 8 6 -2Z',lt?230:150,1.3);
   P('M-5.4 -2.4h10.8v4.6q-5.4 2.2 -10.8 0Z',lt?150:0,1);
   L('M-4 6.4h8M-4.4 9h8.8M-3.4 11.4h6.8',.6,lt?120:40)
  }
 })
}
function legFB(c,lg,o={}){
 const {w=9,t=[112,60,0,0],foot={},sock=false,skin=false}=o;
 const ws=[w,w*.74,w*.52];
 limbFB(c,[lg.hip,lg.knee,lg.ank],ws,t,{fold:skin?0:2.6});
 const {L}=burin(c);
 if(skin)L(`M${lg.knee[0]-w*.4} ${lg.knee[1]-1}q${w*.4} ${2} ${w*.8} 0`,.7,60);
 if(sock){const a=lg.ank,k=lg.knee,u=.7,x=k[0]+(a[0]-k[0])*u,y=k[1]+(a[1]-k[1])*u,q=w*.56;burin(c).P(`M${x-q} ${y}L${x+q} ${y}L${a[0]+q} ${a[1]+1}L${a[0]-q} ${a[1]+1}Z`,251,1);L(`M${x-q} ${y+3.4}L${x+q} ${y+3.4}M${x-q} ${y+6.6}L${x+q} ${y+6.6}`,1.3)}
 footFB(c,lg.ank[0],lg.ank[1]+2,lg.type,lg.fs,foot)
}
function armFB(c,A,t,o={}){
 const {w=6.5,cuff=null,hand:hd=true}=o,{P}=burin(c);
 limbFB(c,[A.sh,A.el,A.wr],[w,w*.84,w*.7],t,{fold:1.6});
 const r=Math.atan2(-(A.wr[0]-A.el[0]),A.wr[1]-A.el[1]);
 if(cuff!=null)at(c,A.wr[0],A.wr[1],1,r,()=>P(`M${-w*.72} -5L${w*.72} -5L${w*.72} .6L${-w*.72} .6Z`,cuff,.9));
 if(hd)hand(c,A.wr[0],A.wr[1]+1,r,.95*A.hs*(o.hs||1));
 return r
}
// Recorre las piernas y los brazos de atrás adelante. body() dibuja el tronco entre medias.
function figureFB(c,g,{legs,arm,body,head,armLen=46,shoulders=[-26,26],shY=-56}){
 const A=g.arms.map(a=>armPose(g,a,upP(g,[a.s<0?shoulders[0]:shoulders[1],shY]),armLen));
 for(const a of A)if(a.behind)arm(a);
 for(const lg of g.legs)legs(lg);
 body();
 for(const a of A)if(!a.behind)arm(a);
 head&&head(upP(g,[0,-78]));
 return A
}

function playerFB(c,p,{view,sw=0,reach=0}={}){
 const {P,L,E,grad,hatch}=burin(c),hot=p.hot,back=view==='back';
 const g=gait(view,reach?0:sw,{st:1.1,lean:hot?1.3:1});
 const coatL=[252,236,150,60],coatR=[236,190,96,20];
 const tw=g.twist*(back?3:-3);
 figureFB(c,g,{
  legs:lg=>legFB(c,lg,{t:[118,52,0,0],w:8.6}),
  arm:a=>{
   if(reach&&!back){a.el=[a.sh[0]-a.s*3,a.sh[1]+16];a.wr=[a.sh[0]-a.s*9,a.sh[1]+22-reach*20];a.hs=1.1+reach*3.4;a.behind=false}
   else if(reach){a.el=[a.sh[0]+a.s*11,a.sh[1]-12];a.wr=[a.sh[0]+a.s*19,a.sh[1]-32];a.hs=1.25}
   else if(hot){const r=a.z*6;a.el=[a.sh[0]+a.s*13,a.sh[1]+15+r*.4];a.wr=[a.sh[0]+a.s*25,a.sh[1]+27+r];a.hs=1.24}
   armFB(c,a,a.s<0?coatL:coatR,{cuff:20})
  },
  body(){
   // faldón: dos paños que se abren con la zancada; el de la pierna atrasada vuela hacia fuera
   hips(c,g,()=>{
    for(const lg of [...g.legs].sort((p,q)=>q.z-p.z)){
     const s=lg.s,z=lg.z,hem=31+z*5,fl=z<0?7:1,inner=s*(3-z*2.4);
     P(`M${s*1} -14L${s*22} -14L${s*(30+fl)} ${hem-5}Q${s*(19+fl)} ${hem+5} ${inner} ${hem}L${s*1} 3Z`,s<0?grad(-34,0,0,0,232,252,236):grad(0,0,36,0,214,150,60),1.9);
     L(`M${s*12} -8L${s*(16+fl)} ${hem-2}M${s*5} -6L${s*(5+fl*.4)} ${hem}`,1.1,s<0?120:20);
     if(s>0)hatch([s*14,-6,s*20,10,s*(26+fl),hem-6],[s*20,-8,s*26,8,s*(32+fl),hem-8],7,10,.6)
    }
   });
   chest(c,g,()=>{
    P('M-22 -62Q0 -68 22 -62L27 -40L23 -10L-23 -10L-27 -40Z',grad(-28,0,28,0,250,252,226,170),2);
    hatch([9,-56,14,-40,13,-14],[24,-58,26,-40,22,-12],9,8,.6);
    if(back){
     L(`M-25 -50Q${tw} -38 25 -50`,1.4);L(`M${tw} -42L${tw*.5} -12`,1.2);
     hatch([-20,-48,-12,-44,-3,-42],[-21,-36,-12,-33,-3,-32],5,10,.55);
     P('M-14 -64Q0 -57 14 -64L13 -71Q0 -66 -13 -71Z',246,1.5)
    }else{
     P(`M-11 -65L${tw} -33L11 -65Z`,14);
     P(`M-12 -66L-19 -47L-12 -45L-16 -40L${tw-1} -27L-7 -52Z`,250,1.5);P(`M12 -66L19 -47L12 -45L16 -40L${tw+1} -27L7 -52Z`,214,1.5);
     for(let y of [-22,-34])for(let x of [-6,6])E(x+tw*.6,y,1.7,1.7);
    }
    P('M-23 -16Q0 -10 23 -16L23 -7Q0 -1 -23 -7Z',14);
    if(!back){P(`M${tw*.5-5} -13h10v8h-10Z`,245,.7);E(tw*.5,-9,2.3,1.6)}
   })
  },
  head(n){
   const hy=hot?3:0,x=n[0],y=n[1]+hy;
   at(c,x,y,1,g.head,()=>{
    // bufanda: nudo al cuello y dos colas al viento, que flamean con el paso
    const f=g.sw*3;
    P(`M-8 14C-30 2 -42 ${26+f} -66 ${10-f}Q-54 ${27+f} -45 ${26}L-52 ${32-f}Q-30 35 -19 21Z`,4);
    L(`M-60 ${16-f}Q-46 ${27} -30 17M-46 29Q-32 28 -26 21`,1,243);
    if(back){nape(c,0,0);P('M-15 2Q-19 -20 0 -21Q12 -25 20 -14Q15 -14 15 2Q0 -4 -15 2Z',3)}
    else{
     face(c,0,0,{angry:hot});
     P('M-15 -3Q-19 -23 0 -23Q11 -28 21 -17Q15 -17 15 -3L11 -11L-1 -13L-12 -9Z',3);hatch([-12,-14,-6,-19,2,-19],[-8,-9,-3,-14,8,-15],5,228,.75)
    }
    P('M-14 14Q0 23 14 14L13 22Q0 31 -13 22Z',8);L('M-11 19Q0 27 11 19',.9,235)
   })
  }
 })
}
function jawFB(c,p,{view,sw=0}={}){
 const {P,L,E,grad,hatch}=burin(c),back=view==='back',caseS=back?1:-1;
 const g=gait(view,sw,{st:.95,lean:1.25});
 const cloth=s=>s<0?[110,50,6,0]:[70,24,0,0],tw=g.twist*(back?3:-3);
 g.arms.forEach(a=>{if(a.s===caseS){a.a*=.45;a.z*=.45}});
 figureFB(c,g,{
  legs:lg=>legFB(c,lg,{t:[120,56,0,0],foot:{tone:5}}),
  arm:a=>{
   // El peso separa la cartera de la rodilla. La mano tira del asa en las dos tintas.
   if(a.s===caseS){a.el[0]+=a.s*5;a.wr[0]+=a.s*10}
   armFB(c,a,cloth(a.s),{cuff:240});
   if(a.s===caseS)at(c,a.wr[0],a.wr[1]+5,1,-a.z*.32-g.hipT,()=>caseF(c,0,7))
  },
  body(){
   chest(c,g,()=>{
    P('M-23 -60Q0 -67 23 -60L28 -36L25 5Q0 11 -25 5L-28 -36Z',grad(-27,0,28,0,96,124,22,0),1.8);
    hatch([-22,-40,-17,-32,-10,-32],[-21,-12,-14,-6,-6,-6],10,217);
    if(back){
     L(`M${tw} -58L${tw*.6} -12M-24 -52Q${tw} -44 24 -52`,1,235);
     P(`M${tw*.4-1} -10L${tw*.4+1} -10L${tw*.4+3+g.sw*2} 8L${tw*.4-3+g.sw*2} 8Z`,0,0);
     hatch([6,-50,12,-30,10,-4],[22,-54,24,-30,20,-2],9,0,.9)
    }else{
     P(`M-9 -64L${tw} -27L9 -64Z`);
     const tx=tw+g.sw*2.4;P(`M${tw-3} -59L${tw+3} -59L${tw+2} -52L${tx+5} -35L${tx} -26L${tx-5} -35L${tw-2} -52Z`,0);
     P(`M-9 -65L-19 -52L-13 -49L-16 -44L${tw-1} -22L-5 -52ZM9 -65L19 -52L13 -49L16 -44L${tw+1} -22L5 -52Z`,67,1,240);
     L(`M${tw} -22L${tw*.5} 6M-18 -8h10M${tw-4} -12h.1M${tw-4} -2h.1`,1.1,245)
    }
   })
  },
  head(n){
   if(p.hot){chest(c,g,()=>mawF(c,back));return}
   at(c,n[0],n[1],1,g.head,()=>{
    if(back)nape(c,0,0,'calva');
    else{face(c,0,0,{glasses:true});for(let s of [-1,1])P(`M${s*15} -3Q${s*19} -14 ${s*11} -19L${s*13} -6Z`,5)}
   })
  }
 })
}
function needleFB(c,p,{view,sw=0}={}){
 const {P,L,E,grad,hatch}=burin(c),back=view==='back',m=p.hot;
 const g=gait(view,sw,{run:1,hipW:8.5,lean:1.2});
 const skin=s=>s<0?[255,250,190,70]:[250,214,110,40];
 const scythe=()=>at(c,0,-50,1,back?.42:-.42,()=>{
  L('M0 92L0 -66',4.4);L('M0 92L0 -66',1.8,210);
  P('M0 -67C-16 -82 -46 -80 -64 -60C-40 -70 -20 -70 -2 -59Z',grad(-60,0,0,0,252,150,30),1.4)
 });
 if(m&&!back)scythe();
 figureFB(c,g,{shoulders:[-20,20],shY:-54,armLen:42,
  legs:lg=>legFB(c,lg,{w:8,t:skin(lg.s),skin:true,sock:true,foot:{tone:241,kind:'sneaker'}}),
  arm:a=>armFB(c,a,skin(a.s),{w:5.4}),
  body(){
   hips(c,g,()=>{P('M-20 -11L20 -11L23 14L3 17L0 9L-3 17L-23 14Z',4,1.6);L('M-19 -8L-22 12M19 -8L22 12',1.8,245)});
   chest(c,g,()=>{
    const tw=g.twist*(back?2:-2);
    P('M-17 -58Q0 -63 17 -58L20 -36L16 -10L-16 -10L-20 -36Z',grad(-19,0,20,0,200,170,80,20),1.7);hatch([-15,-52,-17,-36,-14,-14],[-6,-54,-7,-36,-6,-14],7,250,.5);
    P('M-17 -20L17 -20L16 -9L-16 -9Z',8);L('M-15 -15h30',1.5,255);
    if(back){L(`M-12 -59Q${tw-8} -40 ${tw} -36Q${tw+8} -40 12 -59`,1.3);hatch([4,-34,8,-28,8,-22],[16,-52,18,-36,16,-22],7)}
    else{P(`M-9 -60Q${tw} -48 9 -60`,225,1.2);hatch([5,-46,9,-36,8,-24],[16,-54,18,-38,15,-23],7);L(`M${tw-4} -46q4 3 8 0`,.9,120)}
   })
  },
  head(n){
   at(c,n[0],n[1]-2,1,g.head,()=>{
    // coleta: latiguea a la contra del paso
    const tail=()=>at(c,back?0:9,-10,1,back?g.sw*.5:-.5-g.sw*.35,()=>{P('M-6 -2C-12 18 -6 34 3 52Q10 30 6 -2Z',2);hatch([-5,6,-5,20,0,36],[2,4,3,20,4,38],4,238,.74)});
    if(!back)tail();
    if(m){
     P('M-17 0Q-19 -25 0 -25Q19 -25 17 0Q14 14 0 20Q-14 14 -17 0Z',grad(-16,0,16,0,back?110:96,40,6),2);
     if(!back){
      P('M-11 -6Q-12 -18 0 -18Q12 -18 11 -6L9 4L6 13L-6 13L-9 4Z',grad(-11,0,11,0,255,238,170),1.3);
      for(let s of [-1,1]){E(s*5,-6,3.5,3.9);E(s*5.6,-7,1,1.2,235)}
      P('M0 0L-2 5L2 5Z',0,0);L('M-5 9h10M-3 7v4M0 7v4M3 7v4',.8)
     }else hatch([-10,-17,-11,-4,-8,12],[4,-20,4,-4,3,15],7,225,.6)
    }else if(back){nape(c,0,0);P('M-15 0Q-16 -22 0 -22Q16 -22 15 0Q0 6 -15 0Z',grad(-14,0,14,0,252,208,120),1.5);P('M-5 -2Q0 3 5 -2Q0 -6 -5 -2Z',10)}
    else{
     face(c,0,0,{visor:true});
     P('M-15 -6Q-15 -23 0 -23Q15 -23 15 -6Q0 -12 -15 -6Z',grad(-14,0,14,0,252,208,120),1.5);
     P('M-17 -5Q0 -13 17 -5Q11 3 0 4Q-11 3 -17 -5Z',grad(0,-12,0,4,150,20),1.5);L('M-13 -4Q0 1 13 -4',1,246)
    }
    if(back)tail()
   })
  }
 });
 if(m&&back)scythe()
}
function bellFB(c,p,{view,sw=0}={}){
 const {P,L,E,grad,hatch}=burin(c),back=view==='back',hot=p.hot;
 // las piernas vencidas: rodillas abiertas, paso corto, el cuerpo hundido por la carga
 const g=gait(view,sw,{st:.6,hipW:12,lean:.8,ground:77});
 g.legs.forEach(l=>{l.knee[0]+=l.s*3.5;l.knee[1]+=1});
 g.arms.forEach(a=>{if(a.s<0){a.a=0;a.z=.3}});
 const sl=s=>s<0?[254,214,110,40]:[214,130,30,10];
 const box=()=>{
  if(back)return;
  P('M-38 -96L34 -100L40 -92L40 -50L-35 -46L-40 -54Z',grad(-34,0,36,0,74,125,17,0),2);
  P('M-38 -96L34 -100L40 -92L-32 -88Z',240,1.5);L('M-35 -84L-33 -50M38 -88L38 -54',1,243)
 };
 if(hot){
  at(c,0,0,1,0,()=>{for(const lg of g.legs)legFB(c,lg,{t:[120,56,0,0],w:9.5})});
  at(c,0,-4+g.bob*2,1,g.sw*.06,()=>throne(c,view));return
 }
 chest(c,g,box);
 figureFB(c,g,{armLen:46,shoulders:[-27,27],shY:-52,
  legs:lg=>legFB(c,lg,{t:[120,56,0,0],w:9.5}),
  arm:a=>{
   if(a.s<0&&!back){a.el=[a.sh[0]-4,a.sh[1]+20];a.wr=[a.sh[0]+9,a.sh[1]+10];a.behind=false}
   armFB(c,a,sl(a.s),{w:7.4,cuff:4})
  },
  body(){
   chest(c,g,()=>{
    if(back){
     P('M-34 -84L34 -86L35 2L-33 4Z',grad(-33,-82,34,2,132,70,14,44),2);
     P('M-34 -84L-28 -93L28 -95L34 -86Z',241,1.6);
     L('M-5 -84V3M5 -85V3M-34 -44H35M-28 -92L-5 -84M28 -94L5 -85',1,243);
     P('M-27 -34L-9 -34L-9 -16L-27 -16Z',247);hatch([-25,-30,-18,-30,-11,-30],[-25,-22,-18,-22,-11,-22],4);
     L('M22 -28h7v7h-7Z',1.2,243);hatch([10,-76,20,-60,26,-48],[26,-80,31,-64,32,-48],7);return
    }
    P('M-22 -56Q0 -62 22 -56L27 -28L21 8Q0 14 -21 8L-27 -28Z',grad(-25,0,26,0,244,206,120,16),2);
    hatch([6,-48,12,-26,10,2],[22,-52,24,-26,19,4],9);
    for(let s of [-1,1])P(`M${s*15} -59L${s*8} -60L${s*7} -6L${s*14} -5Z`,9);
    L('M-14 -32H14',3.4,9);P('M-4 -36h8v8h-8Z',235,.9);L('M-12 -18L10 -16',1.3,30)
   })
  },
  head(n){
   at(c,n[0],n[1]+7,1,g.head*.6,()=>{
    if(back){P('M-16 -3Q-17 -25 0 -25Q17 -25 16 -3Z',grad(-16,0,16,0,255,215,95,21),2);P('M-3 -25L3 -25L4 -4L-4 -4Z',4);return}
    face(c,0,0,{beard:true});
    P('M-16 -4Q-17 -25 0 -25Q17 -25 16 -4Q0 -11 -16 -4Z',grad(-16,0,16,0,255,215,95,21),2.1);
    P('M-3 -25L3 -25L4 -8L-4 -8Z',4);P('M-17 -5Q0 -13 17 -5L16 0Q0 -8 -16 0Z',4);L('M-14 -2Q0 -9 14 -2',1,246)
   })
  }
 })
}
function fanFB(c,p,{view,sw=0,tilt=0}={}){
 const {P,L,E,grad,hatch}=burin(c),back=view==='back',hot=p.hot;
 const g=gait(view,sw,{st:.8,hipW:6.5,hipY:22,ground:78,lean:1.2});
 const umb=back?-1:1; // el paraguas va en la mano izquierda de ella
 const skin=s=>s<0?[252,240,150,60]:[240,190,96,30];
 const T=tilt+g.sw*.05*(back?-1:1);
 figureFB(c,g,{armLen:34,shoulders:[-17,17],shY:-30,
  legs:lg=>legFB(c,lg,{w:6.2,t:skin(lg.s),skin:true,foot:{tone:5,kind:'heel'}}),
  arm:a=>{
   if(hot)return;
   if(a.s===umb){a.el=[a.sh[0]+a.s*7,a.sh[1]+15];a.wr=[a.sh[0]-a.s*1,a.sh[1]+16];a.behind=false}
   armFB(c,a,skin(a.s),{w:5});
   if(a.s!==umb)at(c,a.wr[0]+a.s*2,a.wr[1]+6,1,-a.z*.2,()=>{L('M-4 0Q0 -7 4 0',1.2);P('M-7 0L7 0L8 11Q0 14 -8 11Z',grad(-7,0,8,0,150,30,0),1.3);L('M-6 3h12',.8,220)})
  },
  body(){
   // falda acampanada: el bajo se mece a la contra de la cadera y vuela del lado de la pierna atrasada
   hips(c,g,()=>{
    const sw_=g.sw*(back?-1:1),hl=36+(g.sw?sw_*4:0),hr=36-(g.sw?sw_*4:0),fl=-4*sw_;
    P(`M-15 -38Q-27 -30 -22 -14L-16 0Q-34 18 ${-46+fl} ${hl}Q0 ${51+Math.abs(sw_)*2} ${46+fl} ${hr}Q34 18 16 0L22 -14Q27 -30 15 -38Z`,grad(-42,0,44,0,120,240,150,58,8),1.8);
    hatch([-36+fl,33,-22,18,-13,3],[-18+fl,41,-8,20,-9,6],9,241,.86);hatch([14,8,22,22,30+fl,36],[24,6,32,20,42+fl,33],8);
    L(`M-3 4L${-5+fl} 42M8 8L${16+fl} 40M${-44+fl} ${hl-2}Q0 ${47} ${44+fl} ${hr-2}M-17 0Q0 5 17 0`,1.4,245)
   })
  },
  head(n){
   if(hot){canopy(c,true,T);return}
   canopy(c,false,T);
   if(back){
    at(c,n[0],n[1]+36,1,g.head,()=>{E(0,0,14,15,5);E(0,-15,8,7,3);hatch([-9,-6,-10,2,-7,10],[3,-10,3,2,2,13],6,235,.7);L('M-5 -17Q0 -21 5 -17',.9,240)});
    P('M-13 -30Q0 -22 13 -30L15 -22Q0 -14 -15 -22Z',246,1.4);return
   }
   const hx=upP(g,[-8,-20]);
   L(`M${hx[0]} ${hx[1]+2}L${hx[0]+2} -62`,3.3);
   at(c,n[0],n[1]+37,.9,g.head,()=>{
    face(c,0,0);
    P('M-14 0Q-16 -19 0 -19Q16 -19 14 0Q8 -12 0 -10Q-8 -12 -14 0Z',6);hatch([-10,-11,-5,-16,2,-16],[-8,-6,-3,-11,6,-12],5,240,.7)
   });
   P('M-13 -27L0 -18L13 -27L9 -16L-9 -16Z',248,1.3);
   hand(c,hx[0],hx[1]-2,.2,.8)
  }
 })
}

// ── Policía. tier 1 agente de barrio (porra), 2 patrullero (chaleco, pistola), 3 antidisturbios (escudo),
// 4 asalto (placas, pasamontañas, fusil cruzado), 5 soldado (mochila, fusil al hombro) ───────────────
// Tocados con el centro de la cabeza en (0,0): gorra, gorra de cuadros, casco con visera, casco de asalto, casco de combate.
function hat(c,view,tier){
 const {P,L,E,grad,hatch}=burin(c),back=view==='back';
 if(tier<=2){
  P('M-15 -7Q-16 -24 0 -24Q16 -24 15 -7Z',5,1.4);
  if(tier===2)for(let i=-3;i<3;i++)P(`M${i*5} -12h5v4h-5Z`,(i+9)%2?250:5,0);
  if(back)L('M-14 -8Q0 -4 14 -8',1.4,240);
  else{P('M-17 -8Q0 -14 17 -8Q11 -1 0 0Q-11 -1 -17 -8Z',20,1.3);if(tier===1)E(0,-16,2.4,2.8,250)}
 }else if(tier===3){
  P('M-19 -1Q-21 -30 0 -30Q21 -30 19 -1Q0 -8 -19 -1Z',grad(-19,0,19,0,190,80,12),1.8);L('M-9 -26Q0 -29 9 -26',1,245);
  if(back)P('M-17 -3L17 -3L19 12Q0 17 -19 12Z',8,1.3);
  else{P('M-16 -12Q0 -15 16 -12L15 9Q0 14 -15 9Z',222,1.2);L('M-11 -9l6 13M-5 -10l3 7',.8,255);L('M-16 -12Q0 -15 16 -12',2.2,5)}
 }else if(tier===4){
  P('M-18 -4Q-20 -29 0 -29Q20 -29 18 -4L13 -6L12 -1L-12 -1L-13 -6Z',grad(-18,0,18,0,120,40,5),1.8);
  if(!back){P('M-15 -14Q0 -17 15 -14L15 -7Q0 -10 -15 -7Z',4,1);E(-6,-10.6,4,2.6,214);E(6,-10.6,4,2.6,150)}
  else{L('M-17 -12Q0 -15 17 -12',3,5);P('M-4 -24h8v6h-8Z',90,.8)}
 }else{
  P('M-22 -3Q-21 -32 0 -32Q21 -32 22 -3Q0 -9 -22 -3Z',grad(-21,0,21,0,170,96,30),1.9);
  hatch([-18,-6,-12,-26,0,-29],[18,-6,12,-26,0,-29],6,20,.5);hatch([-18,-6,-16,-20,-6,-28],[6,-28,16,-20,18,-6],6,20,.5);
  if(!back)L('M-13 -4Q-14 10 -9 17M13 -4Q14 10 9 17',1,20)
 }
}
// Cabeza de agente por escalón. Lo que el casco tapa no se dibuja.
function copFace(c,view,tier){
 const {P,L,E}=burin(c);
 if(view==='back')nape(c,0,0);
 else if(tier===4){ // pasamontañas: sólo la ranura de los ojos
  P('M-14 -6Q-15 -20 0 -21Q15 -20 14 -6L13 5Q11 15 4 19L-4 19Q-11 15 -13 5Z',10,1.3);
  P('M-11 -6L11 -6L10 0L-10 0Z',236,.8);E(-5,-3,1.3,1.5);E(5,-3,1.3,1.5);L('M-6 10h12',.8,60)
 }else face(c,0,0,{angry:tier>=3});
 hat(c,view,tier)
}
// Nimbo por escalón: el tocado azul vuelve como corona de la hueste. tier 5 lleva tres.
function haloHead(c,x,y,view,tier){
 const {L,E,P}=burin(c);
 const one=(R,rays,spike,eyeS)=>{
  for(let i=0;i<rays;i++){const a=tau*i/rays,r=R+(spike?(i%2?5:13):(i%2?4:8));
   if(spike)P(`M${(R-1)*Math.cos(a-.12)} ${(R-1)*Math.sin(a-.12)}L${r*Math.cos(a)} ${r*Math.sin(a)}L${(R-1)*Math.cos(a+.12)} ${(R-1)*Math.sin(a+.12)}Z`,i%2?150:250,.8);
   else L(`M${R*Math.cos(a)} ${R*Math.sin(a)}L${r*Math.cos(a)} ${r*Math.sin(a)}`,i%2?.8:1.5)}
  E(0,0,R,R,5);E(0,0,R-2.6,R-2.6,252);E(0,0,R-5.4,R-5.4,5);E(0,0,R-6.6,R-6.6,246);
  if(view==='back'){E(0,0,R*.4,R*.4,40);for(let i=0;i<6;i++)L(`M0 0L${(R-7)*Math.cos(i*pi/3)} ${(R-7)*Math.sin(i*pi/3)}`,.7)}
  else eye(c,view==='side'?2:0,0,eyeS)
 };
 at(c,x,y,1,0,()=>{
  if(tier===5){ // Legión: tres nimbos, el del centro más alto
   const sx=view==='side'?.55:1;
   for(const s of [-1,1])at(c,s*15*sx,6,1,0,()=>one(12,14,false,.42));
   at(c,0,-4,1,0,()=>one(17,22,true,.6));return
  }
  if(tier===3){one(15,16,false,.55);L('M0 -24V24M-24 0H24',2.2,5);L('M0 -24V24M-24 0H24',.8,250);E(0,0,8.6,8.6,246);eye(c,view==='side'?2:0,0,.42);return}
  one(13+tier*1.6,tier>=4?22:tier===2?24:16,tier>=4,.5+tier*.04)
 })
}
// Ala de pluma con la raíz en (0,0) y la punta hacia −x.
function wing(c,long=1){
 const {P,L,grad,hatch}=burin(c);
 at(c,0,0,1,0,()=>{
  P('M0 0C-18 -36 -46 -46 -72 -36L-58 -27L-68 -19L-53 -14L-60 -4L-45 -2L-49 9L-34 8L-36 17L-20 12L0 12Z',grad(-64,-30,0,10,252,214,96),1.6);
  L('M-6 -4Q-34 -32 -62 -28M-5 2Q-30 -16 -56 -12M-3 8Q-24 -4 -46 2',.9);
  hatch([-12,-14,-26,-30,-44,-36],[-8,-4,-24,-16,-44,-18],6,60,.5)
 },long);
}
// Juego de alas por escalón, en vista frontal o dorsal: s = −1 izquierda, 1 derecha.
const wingSets={1:[[-1.12,.73,10,-52]],2:[[.62,.74,12,-56]],3:[[-.15,.66,12,-58]],4:[[-.28,1.14,13,-56]],5:[[.72,.82,12,-60],[-.02,.92,13,-52],[-.96,.88,12,-44]]};
function wingsFB(c,tier,shift=0){
 for(const [r,k,x,y] of wingSets[tier])for(const s of [-1,1])at(c,s*x+shift,y,-s*k,r*(-s),()=>wing(c),k);
}
// Arma con la empuñadura en (0,0) y el cañón hacia +x. El escudo se centra en (0,0).
function gear(c,p,tier){
 const {P,L,E,grad}=burin(c),hot=p.hot;
 if(tier===1){
  if(hot){P('M2 -3Q14 -13 24 -4Q34 -13 52 0Q34 11 24 4Q14 12 2 3Z',grad(0,0,52,0,255,214,70),1.3);L('M-8 0H6M0 -6V6',2.4);L('M6 0Q24 -3 44 0',.8)}
  else{L('M-6 0H36',5.5);L('M-6 0H36',3,30);L('M4 -1H32',.8,235);L('M2 -5V5',2)}
 }else if(tier===2){
  if(hot){P('M-4 -2L38 -3Q46 -4 54 -12L54 12Q46 4 38 3L-4 2Z',grad(0,-6,0,8,255,224,110),1.3);L('M10 -3V3M22 -3V3M50 -8V8',.9)}
  else{P('M0 -3.6L20 -3.6L20 2L7 2L6 10L0 10Z',5,1);L('M3 -1.6H18',.8,235)}
 }else if(tier===3){
  if(hot){P('M-20 -46Q0 -55 20 -46L18 4Q12 32 0 44Q-12 32 -18 4Z',grad(-18,0,18,0,250,214,110,40),1.9);L('M-14 -40Q0 -46 14 -40L13 2Q7 26 0 35Q-7 26 -13 2Z',.9);eye(c,0,-12,1)}
  else{P('M-18 -40Q-18 -45 -13 -45L13 -45Q18 -45 18 -40L18 34Q18 39 13 39L-13 39Q-18 39 -18 34Z',grad(-18,0,18,0,240,214,150),1.7);P('M-12 -36h24v12h-24Z',120,.9);P('M-13 -8h26v9h-26Z',20,0);L('M-10 -3.4h20',1.2,245);L('M-14 8l8 26M-6 6l4 14',.7,255)}
 }else{
  if(hot){L('M-34 0H62',3.6);L('M-34 0H62',1.5,225);P('M56 0Q66 -10 84 0Q66 10 56 0Z',grad(56,0,84,0,255,200),1.3);L('M50 -2Q56 -12 62 -4M50 2Q56 12 62 4',.9)}
  else{P('M-16 -3L30 -3L30 -.6L46 -.6L46 1.6L30 1.6L20 3L17 11L11 11L11 3L-6 4L-16 8Z',5,1);L('M-4 -1H28',.8,235);P('M12 3L20 3L19 14L14 14Z',30,.8)}
 }
}
// Espada de llama, trompeta, lanza: dobles del arma en rojo, de mayor escala que gear().
function flameSword(c){const {P,L,grad}=burin(c);P('M-2 -4Q-10 -26 -3 -44Q2 -62 0 -78Q8 -62 7 -44Q14 -26 3 -4Z',grad(-8,0,10,0,255,226,120),1.3);L('M0 -6Q2 -40 0 -70',.8);L('M-9 0H9',2.6);L('M0 -2V10',2.8)}
function trumpet(c){const {P,L,E,grad}=burin(c);L('M0 0L46 0',3.4);L('M0 0L46 0',1.4,235);P('M42 -2L62 -12Q66 0 62 12L42 2Z',grad(42,0,64,0,255,220,90),1.3);E(63,0,2.6,11,60);L('M14 -3V3M24 -3V3',1)}
function fireLance(c,l=120){const {P,L,grad}=burin(c);L(`M${-l*.3} 0H${l*.7}`,3.8);L(`M${-l*.3} 0H${l*.7}`,1.5,225);P(`M${l*.66} 0Q${l*.7+6} -11 ${l*.7+26} 0Q${l*.7+6} 11 ${l*.66} 0Z`,grad(l*.66,0,l*.7+26,0,255,200),1.3);L(`M${l*.6} -2Q${l*.66} -13 ${l*.72} -4M${l*.6} 2Q${l*.66} 13 ${l*.72} 4`,.9)}
const ranks=[null,{shirt:[176,150,70,10],trou:[104,50,4,0]},{shirt:[176,150,70,10],trou:[104,50,4,0]},{shirt:[110,64,10,0],trou:[96,44,2,0]},{shirt:[86,44,4,0],trou:[80,36,0,0]},{shirt:[150,120,46,0],trou:[140,100,30,0]}];
// Manchas del uniforme de campaña.
function camo(c,x0,y0,w,h,seed){
 const {P}=burin(c),rnd=random(seed);
 for(let i=0;i<w*h/90;i++){const x=x0+rnd()*w,y=y0+rnd()*h,r=2+rnd()*4;P(`M${x-r} ${y}Q${x-r} ${y-r*.8} ${x} ${y-r*.7}Q${x+r*1.3} ${y-r} ${x+r} ${y}Q${x+r*.6} ${y+r} ${x} ${y+r*.6}Q${x-r} ${y+r*.9} ${x-r} ${y}Z`,rnd()<.5?20:70,0)}
}
function copFB(c,p,{view,sw=0,tier=1}={}){
 const {P,L,E,grad,hatch}=burin(c),back=view==='back',hot=p.hot,R=ranks[tier];
 const g=gait(view,sw,{st:tier>=4?.9:1,hipW:tier>=3?11:10,lean:tier>=3?.8:1});
 const gun=back?-1:1; // mano del arma: derecha del agente
 const tw=g.twist*(back?3:-3),wide=tier>=3?4:0;
 // brazos que sujetan el arma no se balancean
 if(tier>=3)g.arms.forEach(a=>{if(tier===3?a.s!==gun:true){a.a=0;a.z=.2}});
 if(hot&&!back)wingsFB(c,tier,g.shift);
 // asalto (4): fusil cruzado delante; soldado (5): fusil al hombro, cañón por encima de la cabeza
 const longArm=()=>{
  if(tier===4){const a=upP(g,[18,-8]);at(c,a[0],a[1],1,-2.35+g.sw*.04,()=>hot?fireLance(c,130):at(c,-6,0,1.15,0,()=>gear(c,p,4)))}
  if(tier===5){const a=upP(g,[gun*21,-36]);at(c,a[0],a[1],1,-pi/2+gun*.12,()=>hot?fireLance(c,150):at(c,-14,0,1.15,0,()=>gear(c,p,5)))}
 };
 if(back&&tier===5)longArm();
 const A=figureFB(c,g,{shoulders:[-26-wide,26+wide],
  legs:lg=>{
   legFB(c,lg,{t:R.trou,foot:{tone:5,kind:tier>=3?'boot':'shoe'}});
   const {knee:k,ank:a}=lg;
   if(tier===3&&!back)P(`M${k[0]-6} ${k[1]-4}L${k[0]+6} ${k[1]-4}L${a[0]+5} ${a[1]-12}Q${a[0]} ${a[1]-9} ${a[0]-5} ${a[1]-12}Z`,grad(k[0]-6,0,k[0]+6,0,230,120),1.2);
   if(tier>=4&&!back){E(k[0],k[1],5.4,4.4,tier===4?10:60);L(`M${k[0]-4} ${k[1]}h8`,.8,200)}
   if(tier===5)at(c,0,0,1,0,()=>{c.save();c.clip(new Path2D(limbPath([lg.hip,lg.knee,lg.ank],[9,6.7,4.7]).d));camo(c,lg.hip[0]-10,lg.hip[1],20,lg.ank[1]-lg.hip[1],lg.s*7+11);c.restore()})
  },
  arm:a=>{
   if(tier===3&&a.s!==gun&&!back){a.el=[a.sh[0]+a.s*4,a.sh[1]+22];a.wr=[a.sh[0]-a.s*8,a.sh[1]+30];a.behind=false}
   if(tier===4){a.el=a.s===gun?[a.sh[0]+a.s*4,a.sh[1]+26]:[a.sh[0]+a.s*6,a.sh[1]+20];a.wr=a.s===gun?[a.sh[0]-a.s*8,a.sh[1]+36]:[a.sh[0]-a.s*16,a.sh[1]+24];a.behind=back}
   if(tier===5&&a.s===gun){a.el=[a.sh[0]+a.s*4,a.sh[1]+20];a.wr=[a.sh[0]-a.s*4,a.sh[1]+16];a.behind=false}
   if(hot&&tier<=2&&a.s===gun){a.el=[a.sh[0]+a.s*12,a.sh[1]+(tier===1?8:14)];a.wr=[a.sh[0]+a.s*(tier===1?17:4),a.sh[1]+(tier===1?-8:2)];a.behind=false}
   const r=armFB(c,a,a.s<0?R.shirt:R.shirt.map(v=>v*.6),{w:tier>=3?7.6:6.4,cuff:tier>=3?5:null});
   if(tier>=3&&tier<5)P(`M${a.sh[0]-a.s*2-8} ${a.sh[1]-5}Q${a.sh[0]} ${a.sh[1]-14} ${a.sh[0]+a.s*2+8+a.s*3} ${a.sh[1]-3}L${a.sh[0]+a.s*11} ${a.sh[1]+9}Q${a.sh[0]} ${a.sh[1]+4} ${a.sh[0]-a.s*7} ${a.sh[1]+8}Z`,a.s<0?120:40,1.4);
   if(a.s===gun){
    if(tier===1)at(c,a.wr[0],a.wr[1]+(hot?2:6),1,hot?.15*a.s:pi/2-.25*a.s+r*.3,()=>hot?flameSword(c):gear(c,p,1));
    if(tier===2)at(c,a.wr[0],a.wr[1]+(hot?0:6),1,hot?(a.s>0?.55:pi-.55):pi/2+.18,()=>hot?trumpet(c):gear(c,p,2));
   }
   if(tier===3&&a.s!==gun){if(!back)at(c,a.wr[0]+a.s*6,a.wr[1]+2,1.1,0,()=>gear(c,p,3));else at(c,a.wr[0]-a.s*2,a.wr[1],.36,0,()=>gear(c,p,3),1.1)}
   if(tier===3&&a.s===gun&&!hot)at(c,a.wr[0],a.wr[1]+6,1,pi/2-.3*a.s,()=>gear(c,p,1));
  },
  body(){
   hips(c,g,()=>{
    if(tier===5)P('M-24 -8Q0 -3 24 -8L23 10Q0 15 -23 10Z',ranks[5].trou[1],1.4);
    P('M-24 -4Q0 2 24 -4L24 4Q0 10 -24 4Z',0,1.2);
    if(!back)P(`M${tw*-.8-4} -2h8v7h-8Z`,tier===5?60:240,.7);
    if(tier<=2)P(`M${gun*17} -2h7v12h-7Z`,5,1);
    if(tier>=4)for(const x of [-18,-7,10])P(`M${x} -2h7v9h-7Z`,30,.9)
   });
   chest(c,g,()=>{
    P(`M-${23+wide} -60Q0 -67 ${23+wide} -60L28 -36L24 2Q0 8 -24 2L-28 -36Z`,grad(-28,0,28,0,...R.shirt),1.8);
    hatch([6,-52,12,-30,10,-6],[22,-56,25,-30,21,-4],9,R.shirt[3],.7);
    if(tier===5){c.save();c.clip(new Path2D('M-23 -60Q0 -67 23 -60L28 -36L24 2Q0 8 -24 2L-28 -36Z'));camo(c,-28,-66,56,70,17);c.restore();
     if(!back)L(`M-16 -60L${tw-2} -24M16 -60L${tw+2} -24M${tw-2} -24L${tw+2} -24`,3,10);else{L('M-16 -60L0 -30L16 -60M0 -30V-6',3,10)}}
    if(tier<=2){
     if(!back){
      P(`M-8 -64L${tw} -50L8 -64Z`,230,1);L(`M${tw} -50L${tw} -4`,1.1,tier===2?60:20);
      for(const s of [-1,1])P(`M${s*8+tw*.6-5} -46h10v8h-10Z`,R.shirt[1],.8);
      P(`M${-14+tw*.4} -54h5v9h-5Z`,5,.8);E(9+tw*.6,-49,2.2,2.6,250)
     }else L('M0 -60V-4M-23 -50Q0 -44 23 -50',1,60);
     for(const s of [-1,1])P(`M${s*12} -62L${s*22} -60L${s*22} -56L${s*12} -58Z`,10,.8);
     if(tier===2){ // chaleco reflectante: claro, dos bandas oscuras
      P(`M-21 -58Q-12 -63 -9 -62L${tw-4} -40L${tw+4} -40L9 -62Q12 -63 21 -58L25 -36L22 0Q0 5 -22 0L-25 -36Z`,grad(-24,0,24,0,255,252,232,170),1.6);
      for(const y of [-34,-18])P(`M-24 ${y}Q0 ${y+5} 24 ${y}L24 ${y+6}Q0 ${y+11} -24 ${y+6}Z`,8,.6);
      if(back)P('M-14 -52h28v9h-28Z',5,.8),L('M-10 -47.6h20',1.6,245);
      else P(`M${-17+tw*.3} -52h9v6h-9Z`,5,.6)
     }
    }else if(tier===3){
     P(`M-20 -60Q0 -65 20 -60L22 -20Q0 -14 -22 -20Z`,grad(-20,0,22,0,70,40,10),1.5);
     for(const y of [-50,-40,-30])L(`M-19 ${y}Q0 ${y+4} 19 ${y}`,1,140);
     if(back){P('M-14 -48h28v9h-28Z',245,.8);L('M-10 -43.6h20',1.6,10)}
    }else if(tier===4){
     P(`M-22 -60L22 -60L24 -8L-24 -8Z`,grad(-22,0,24,0,60,30,0),1.6);
     if(!back)for(const x of [-18,-6,6])P(`M${x+tw*.4} -30h11v14h-11Z`,x<0?90:40,1);
     else{P('M-17 -54h34v10h-34Z',250,.8);L('M-13 -49h26',1.6,5)}
     L('M-22 -46H24M-22 -34H24',.8,150)
    }
   })
  },
  head(n){
   at(c,n[0],n[1]+(tier===4?1:0),1,g.head,()=>hot?haloHead(c,0,-2,view,tier):copFace(c,view,tier))
  }
 });
 if(!back&&tier>=4)longArm();
 if(back&&tier===5&&!hot)chest(c,g,()=>{ // mochila de campaña con petate
  P('M-20 -62L20 -62Q25 -62 25 -56L24 -14Q24 -8 18 -8L-18 -8Q-24 -8 -24 -14L-25 -56Q-25 -62 -20 -62Z',grad(-24,0,24,0,150,110,30),1.8);
  P('M-22 -70Q-22 -76 -16 -76L16 -76Q22 -76 22 -70Q22 -64 16 -64L-16 -64Q-22 -64 -22 -70Z',grad(0,-76,0,-64,200,60),1.4);
  L('M-16 -76V-64M16 -76V-64M-14 -40h28M-14 -26h28',1.1,240);P('M-12 -38h24v12h-24Z',70,1)
 });
 if(hot&&back)wingsFB(c,tier,g.shift);
 if(hot&&back&&tier>=4)longArm();
}
// Agente de perfil, mirando a +x. Pierna y brazo cercanos encima; el paso alterna de verdad.
function copSide(c,p,{sw=0,tier=1}={}){
 const {P,L,E,grad,hatch}=burin(c),hot=p.hot,R=ranks[tier];
 const G=sideGait(sw,{amp:tier>=4?.85:1});
 at(c,0,G.dy,1,0,()=>{
  if(hot){const ws=wingSets[tier];for(let i=0;i<ws.length;i++){const [r,k]=ws[i];at(c,-12,-56+i*7,.85*k,.45-r*.9,()=>wing(c),.85*k)}}
  if(!hot&&tier===5){ // mochila
   P('M-38 -64Q-40 -70 -32 -70L-14 -68L-12 -14L-34 -12Q-40 -12 -40 -18Z',grad(-40,0,-12,0,180,120,30),1.8);
   P('M-40 -80Q-40 -86 -32 -86L-16 -84Q-10 -84 -10 -78Q-10 -72 -16 -72L-34 -72Q-40 -72 -40 -80Z',grad(0,-86,0,-72,210,70),1.4);
   L('M-38 -44h24M-36 -30h22',1,240)
  }
  sideLeg(c,G.far,{t:R.trou.map(v=>v*.4),boot:tier>=3,camo:tier===5});
  // brazo lejano
  const farArm=tier>=4?null:{sh:[2,-52],a:G.armFar};
  if(farArm)sideArm(c,farArm.sh,farArm.a,R.shirt.map(v=>v*.6));
  sideLeg(c,G.near,{t:R.trou,boot:tier>=3,camo:tier===5,pad:tier>=4,guard:tier===3});
  // tronco de uniforme
  const body='M-19 -60L-6 -66L10 -65Q25 -61 25 -42L22 -19L24 2L8 6L-18 6L-22 -20Z';
  P(body,grad(-20,-20,25,-30,...R.shirt),1.8);
  hatch([-18,-40,-17,-30,-16,-20],[-10,-40,-8,-28,-7,-16],8,R.shirt[3],.8);
  if(tier===5){c.save();c.clip(new Path2D(body));camo(c,-24,-68,52,76,23);c.restore();L('M14 -62L4 -10',3,10)}
  P('M-19 -6L24 -6L24 1L-18 2Z',0,1);
  if(tier<=2){P('M14 -64L22 -62L18 -50Z',230,1);L('M18 -55L20 -20',1.4,20);P('M-14 -4h8v12h-8Z',5,1);P('M4 -50h9v8h-9Z',R.shirt[1],.8);P('M-6 -64L6 -64L6 -58L-6 -59Z',10,.8)}
  if(tier===2){P('M-16 -60L-4 -64L14 -62Q22 -58 22 -42L20 -18L21 0L-16 2L-20 -20Z',grad(-18,0,22,0,255,250,226,170),1.6);for(const y of [-36,-20])P(`M-19 ${y}L22 ${y-1}L22 ${y+6}L-19 ${y+7}Z`,8,.6);P('M-14 -52h12v6h-12Z',5,.6)}
  if(tier===3){P('M-16 -60L10 -62Q24 -58 23 -40L21 -20L-19 -18Z',grad(-18,0,22,0,70,40,10),1.5);for(const y of [-50,-40,-30])L(`M-17 ${y}L22 ${y-1}`,1,140)}
  if(tier===4){P('M-20 -62L22 -62L24 -8L-21 -8Z',grad(-20,0,24,0,60,30,0),1.6);for(const x of [6,15])P(`M${x} -30h8v14h-8Z`,50,1);P('M-26 -30h8v16h-8Z',30,1)}
  for(const x of [-14,-4])if(tier>=4)P(`M${x} -4h8v9h-8Z`,30,.9);
  // cabeza
  if(hot)haloHead(c,4,-80,'side',tier);
  else{
   if(tier===4)profile(c,4,-71,.17,false,true),P('M-12 -66L20 -68L22 -60L19 -55L10 -55L2 -54L-10 -52Z',8,1),P('M6 -77L20 -76L19 -70L6 -70Z',226,.8);
   else profile(c,4,-71,.17,tier>=3);
   copHeadSide(c,tier)
  }
  // brazo cercano con su arma
  const nearSh=[-4,-52];
  if(tier===3){
   sideArm(c,nearSh,G.armNear,R.shirt);
   if(hot)at(c,34,-22,.95,0,()=>gear(c,p,3));else at(c,36,-16,1.05,0,()=>{gear(c,p,3)},1);
   at(c,-4,-50,1,0,()=>P('M-13 -6Q-6 -15 6 -8L8 6Q0 10 -10 6Z',100,1.4))
  }else if(tier>=4){
   const far=sideArm(c,[8,-52],[.95,.62],R.shirt.map(v=>v*.7),false);
   const w=sideArm(c,nearSh,[.62,.9],R.shirt,false);
   at(c,w[0]-6,w[1]+2,1,tier===5?-.55:-.12,()=>hot?fireLance(c,tier===5?160:130):at(c,-8,0,1.2,0,()=>gear(c,p,tier)));
   hand(c,w[0],w[1],-1.6,.9);hand(c,far[0],far[1],-1.8,.85)
  }else{
   const hold=hot&&tier===1?[2.4,.3]:tier===2&&hot?[.9,1.7]:tier===2?[.5,.3]:G.armNear;
   const w=sideArm(c,nearSh,hold,R.shirt);
   if(tier===1)at(c,w[0],w[1]+3,1,hot?.35:1.2,()=>hot?flameSword(c):gear(c,p,1));
   else at(c,w[0],w[1]+3,1,hot?-.3:.75,()=>hot?trumpet(c):gear(c,p,2))
  }
  if(tier>=3)at(c,-4,-50,1,0,()=>P('M-12 -6Q-4 -16 9 -8L10 5Q0 10 -10 6Z',tier===5?110:60,1.4))
 })
}
// Tocado de perfil (cara hacia +x).
function copHeadSide(c,tier){
 const {P,L,E,grad,hatch}=burin(c);
 if(tier<=2){P('M-13 -82Q-13 -99 6 -99Q21 -98 22 -86L32 -82L21 -79L-13 -79Z',5,1.4);if(tier===2)for(let i=0;i<6;i++)P(`M${-12+i*5.6} -88h5.6v4h-5.6Z`,i%2?250:5,0);else E(9,-91,2,2.4,250);L('M-12 -83L21 -84',1.4,240);return}
 if(tier===3){P('M-16 -70Q-20 -103 6 -103Q27 -101 26 -78L11 -81L-1 -69Z',grad(-12,-95,20,-75,170,70,12),1.8);P('M12 -82L26 -78L25 -60L13 -63Z',222,1);L('M14 -79l6 12',.8,255);P('M-18 -74L-4 -72L-6 -58L-20 -62Z',8,1.2);return}
 if(tier===4){P('M-14 -74Q-18 -101 6 -101Q25 -100 24 -80L14 -80L12 -74Z',grad(-12,-95,20,-75,120,40,5),1.7);P('M8 -86L24 -84L23 -78L8 -80Z',4,.8);E(18,-82,3.4,2.4,214);return}
 P('M-20 -72Q-20 -106 6 -105Q30 -103 29 -74Q6 -80 -20 -72Z',grad(-12,-95,22,-75,170,96,30),1.9);
 hatch([-16,-76,-10,-98,6,-102],[26,-76,22,-98,6,-102],7,20,.5);L('M22 -76Q24 -64 18 -56',1,20)
}
// copHead se conserva para los fragmentos ('gorra', 'casco').
function copHead(c,view,tier){
 if(view==='side'){profile(c,4,-71,.17,tier>=3);copHeadSide(c,tier);return}
 at(c,0,-78,1,0,()=>copFace(c,view,tier))
}
// ── Marcha de perfil: paso alterno en tres celdas ───────────────────────
// sw = 1: pierna cercana adelante; 0: cruce, la cercana de apoyo y la lejana recogida; −1: lejana adelante.
function sideGait(sw,{amp=1,hip=[0,-4],thigh=40,shin=39,ground=81,run=0}={}){
 const legA=(th,kn)=>({th,kn});
 const fwd=run?legA(1.05,1.25):legA(.4*amp,.06),bk=run?legA(-.5,1.05):legA(-.36*amp,.42*amp),st=run?legA(.12,.3):legA(-.04,.02),pass=run?legA(.42,1.95):legA(.26*amp,1.05*amp);
 const near=sw>0?fwd:sw<0?bk:st,far=sw>0?bk:sw<0?fwd:pass;
 const leg=L=>{const k=[hip[0]+thigh*Math.sin(L.th),hip[1]+thigh*Math.cos(L.th)],sa=L.th-L.kn,a=[k[0]+shin*Math.sin(sa),k[1]+shin*Math.cos(sa)];return {...L,hip,knee:k,ank:a,toe:L===bk?.55:L===fwd?-.22:L===pass?.6:0}};
 const N=leg(near),F=leg(far),dy=ground-Math.max(N.ank[1],F.ank[1]);
 if(run)N.toe=near===bk?1:near===fwd?.15:0,F.toe=far===bk?1:far===fwd?.15:.9;
 return {sw,near:N,far:F,dy,armNear:sw>0?[-.42*amp,.25]:sw<0?[.42*amp,.55]:[.02,.35],armFar:sw>0?[.42*amp,.55]:sw<0?[-.42*amp,.25]:[-.1,.3]}
}
function sideLeg(c,L,{t=[110,50,4,0],boot=false,camo:cm=false,pad=false,guard=false,w=9.4,foot='shoe',sock=false,skin=false}={}){
 const {P,E,L:Ln,grad}=burin(c);
 const path=limbFB(c,[L.hip,L.knee,L.ank],[w,w*.78,w*.56],t,{fold:skin?0:2.2});
 if(sock)at(c,L.ank[0],L.ank[1],1,-(L.th-L.kn),()=>{P(`M${-w*.6} -13L${w*.6} -13L${w*.6} 1L${-w*.6} 1Z`,251,1);Ln(`M${-w*.6} -9h${w*1.2}M${-w*.6} -5.6h${w*1.2}`,1.3)});
 if(cm){c.save();c.clip(path);camo(c,L.hip[0]-30,L.hip[1],60,90,Math.round(L.th*100)+40);c.restore()}
 if(pad)at(c,L.knee[0]+4,L.knee[1],1,L.th,()=>E(0,0,4,6,10));
 if(guard)at(c,L.knee[0],L.knee[1],1,-(L.th-L.kn),()=>P('M2 -2L8 -2L7 26L1 28Z',grad(0,0,8,0,230,120),1.1));
 at(c,L.ank[0],L.ank[1],1,0,()=>{
  if(boot)at(c,0,0,1,-(L.th-L.kn),()=>P('M-6 -14L7 -14L7 2L-6 2Z',5,1.2));
  if(foot==='sneaker')sneaker(c,0,3,L.toe);else shoe(c,-1,1,L.toe,foot==='heel'?.7:.92)
 })
}
// Brazo de perfil: [hombro, codo] en radianes desde la vertical, positivos hacia delante. Devuelve la muñeca.
function sideArm(c,sh,[a,b],t,draw=true){
 const e=[sh[0]+22*Math.sin(a),sh[1]+22*Math.cos(a)],q=a+b,w=[e[0]+20*Math.sin(q),e[1]+20*Math.cos(q)];
 limbFB(c,[sh,e,w],[7,6,4.8],t,{fold:1.6});
 if(draw)hand(c,w[0],w[1],-q,.92);
 return w
}

// Perfil con marcha alterna: el cuerpo baja en los contactos para que el pie de apoyo pise el suelo.
const walkSide=(f,o)=>(c,p,a)=>{const G=sideGait(a.reach?1:a.sw||0,o);at(c,0,G.dy,1,0,()=>f(c,p,{...a,G}))};
const sideForms=[walkSide(player,{amp:1.1}),walkSide(jaw,{}),walkSide(needle,{run:1,hip:[-6,2],thigh:36,shin:37,ground:79}),walkSide(bell,{amp:.8,hip:[0,-2],thigh:39,shin:38}),walkSide(fan,{amp:.85,hip:[0,22],thigh:28,shin:28,ground:78})],fbForms=[playerFB,jawFB,needleFB,bellFB,fanFB];
for(let tier=1;tier<=5;tier++){sideForms.push((c,p,o)=>copSide(c,p,{...o,tier}));fbForms.push((c,p,o)=>copFB(c,p,{...o,tier}))}
const amp=[.25,.21,.27,.17,.16,.21,.21,.17,.21,.21];
// Entrada única de dibujo: pose = {view:'side'|'front'|'back', sw:−1…1, reach, tilt}.
const forms=sideForms.map((f,k)=>(c,p,pose={})=>{
 const sw=pose.sw||0;
 if(pose.view==='front'||pose.view==='back')at(c,0,0,1.14,0,()=>fbForms[k](c,p,{...pose,sw}),1.05);
 else{const r=pose.reach||0;at(c,r*16,0,1,r*.5,()=>f(c,p,{...pose,step:pose.step??amp[k]*sw}))}
});
const scale=[.33,.277,.279,.313,.283,.285,.285,.3,.292,.292];
const names=['Protagonista','Oficinista','Corredora','Repartidor','Viandante','Agente de barrio','Patrullero','Antidisturbios','Asalto','Soldado'],beasts=['Ruptura','Boca del Infierno','Parca','Trono','Serafín','Custodio','Heraldo','Cruzado','Arcángel','Legión'];
export {tube,limb,legF,gait,limbFB,legFB,armFB,sideGait,sideLeg,sideArm,flameSword,trumpet,fireLance,copFace,hat,face,nape,hand,shoe,trouser,caseArm,clerkHead,maw,profile,sneaker,needle,parcel,eye,throne,canopy,copHead,haloHead,wing,gear,forms,scale,amp,names,beasts};
