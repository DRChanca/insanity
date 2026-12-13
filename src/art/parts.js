// Extraído de docs/art/concept.html: piezas de la baja.
import {pi,tau,clamp,random,sheet,at,oval,box,stroke,shape,burin,printTone,shade,silhouette} from './print.js';
import {tube,hand,shoe,trouser,caseArm,clerkHead,maw,profile,sneaker,needle,parcel,eye,throne,canopy,copHead,haloHead,wing,gear} from './figures.js';
// Fragmentos dibujados a la escala del original de 240. Eje proximal en (0,0).
function wound(c,width=1){
 const {P,L,E,grad,hatch}=burin(c);
 at(c,0,0,width,0,()=>{
  P('M-10 15L-12 5L-9 7L-11 -7L-6 -4L-3 -10L0 -6L6 -11L6 -3L13 -7L10 13L7 9L5 16L2 10L0 19L-5 10Z',grad(-10,1,9,0,3,111,12,174,3),1.2);
  hatch([-9,-3,-9,4,-7,11],[9,-4,8,4,5,10],11,244,.8);
  E(0,-4,10,5,6);
  P('M-3 -2L-2 -15L-6 -17Q-8 -24 -2 -22L1 -20L4 -23L6 -22L7 -17L3 -15L2 -3Z',grad(-2,-12,4,-11,254,248,96),1.3);
  L('M-4 -5L-6 -1L-8 -5M5 -4L7 -6M3 -13L2 -7',.85,249)
 })
}
const coilSets={
 nudo:['M-35 -7C-18 -35 -16 28 7 11S25 -24 42 3','M-16 -8C-42 9 -34 26 -18 13S-17 -23 3 -13S-1 13 14 19S45 7 28 -4','M-28 2C-18 -11 -7 12 4 3S11 -18 23 -15Q41 -9 27 9'],
 tripa:['M-66 4C-50 -18 -40 16 -24 2S-8 -16 6 0S22 18 34 2S52 -14 66 -2'],
 lazo:['M-40 10C-30 -30 20 -34 30 -6S-6 30 -14 6S14 -16 38 12','M-44 14Q-52 2 -40 -6']
};
function guts(c,open=1,set='nudo'){
 const {L}=burin(c);
 at(c,0,0,open,0,()=>{
  for(let d of coilSets[set]){
   L(d,14,0);L(d,10,103);
   at(c,0,-1.8,1,0,()=>L(d,4,189));
   c.setLineDash([6,3,2,6]);at(c,-1,-2.4,1,0,()=>L(d,1.8,253));c.setLineDash([])
  }
 },1)
}
function chest(c,side){
 const {P,L,grad,hatch}=burin(c);
 at(c,0,0,side,0,()=>{
  P('M-8 -29L6 -33L19 -23L21 -10L16 9L23 24L-7 32L-2 17L-8 12L-4 3L-9 -5L-2 -13Z',grad(-8,0,20,7,111,7,60,3),1.8);
  P('M-8 -23L6 -26L10 -10L6 10L-6 22L2 4L-5 -3Z',16);
  hatch([4,-22,14,-20,17,-16],[3,12,12,14,16,19],16,220);
  for(let i=0;i<5;i++){
   let d='M-6 '+(-22+i*8)+'q12 -1 16 10';
   L(d,5);L(d,3.4,236)
  }
  L('M8 -27L17 -21L13 -18L17 -12M-4 23L13 19',1.3,247)
 },1)
}
function fragment(c,p,part){
 const {P,L,E,grad,hatch}=burin(c);
 switch(part){
  case 'casco':
   if(p.hot){P('M-14 -7Q-6 -26 7 -14Q25 11 8 17Q-13 22 -14 -7Z',119);eye(c,1,1,.9)}
   else{profile(c,1,2,.2);P('M-19 -2Q-22 -26 1 -24Q22 -21 19 -3Q0 -13 -19 -2Z',212,2)}
   at(c,0,18,.74,pi,()=>wound(c));break;
  case 'moño':
   if(p.hot)eye(c,0,0,1.3);
   else{burin(c).E(-16,-9,10,11);profile(c,0,0,.1)}
   at(c,0,16,.72,pi,()=>wound(c));break;
  case 'cabeza':
   if(p.hot)at(c,-3,29,.61,-.15,()=>maw(c));
   else clerkHead(c,0,-8,1.3);
   at(c,1,17,.64,pi,()=>wound(c));break;
  case 'brazo':
   P('M-9 5Q-16 29 -6 35L1 54L14 51L7 28L9 4Z',grad(-8,31,9,19,6,104,10));
   hatch([-10,18,-7,28,2,25],[-7,33,1,39,9,33],7,224);
   P('M0 53L13 49L16 55L2 59Z');hand(c,10,61,-.3,1.1);wound(c);break;
  case 'cartera':at(c,25,53,1,-.28,()=>caseArm(c));wound(c);break;
  case 'pierna':
   P('M-11 0L13 0L10 26Q14 39 5 56L3 68L-10 68L-11 53L-8 32Z',grad(-11,44,10,46,16,240,165,5));
   hatch([-8,27,-1,35,10,29],[-7,38,1,46,8,39],7);
   P('M-11 55L6 56L5 69L-12 70Z');L('M-10 58L6 59M-10 61L4 62',1.5);
   sneaker(c,-3,71,.34);wound(c,1.18);break;
  case 'visera':
   at(c,0,64,1,0,()=>{if(p.hot){c.beginPath();c.rect(4,-107,102,69);c.clip();needle(c,p)}
   else{profile(c,0,-68,.17);P('M-18 -73Q-18 -99 12 -87L33 -75L6 -75Z',198)}});break;
  case 'mochila':at(c,2,30,.76,0,()=>p.hot?throne(c):parcel(c));break;
  case 'paraguas':at(c,0,31,.7,0,()=>canopy(c,p.hot));break;
  case 'gorra':if(p.hot)haloHead(c,0,-4,'front',2);else at(c,0,72,1,0,()=>copHead(c,'front',1));at(c,0,18,.64,pi,()=>wound(c));break;
  case 'arma':P('M-9 5Q-16 29 -6 35L1 54L14 51L7 28L9 4Z',grad(-8,31,9,19,6,104,10));hand(c,10,61,-.3,1.1);at(c,10,64,1,1.1,()=>gear(c,p,1));wound(c);break;
  case 'escudo':at(c,0,10,1.1,.2,()=>gear(c,p,3));break;
  case 'ala':if(p.hot)at(c,30,6,1.1,0,()=>wing(c));else{P('M-22 -26L-8 -30L0 -22L8 -30L22 -26L24 22L6 26L0 12L-6 26L-24 22Z',grad(-22,0,24,0,250,214,120),1.7);L('M-22 -4H24M-23 6H24',4,20);L('M-22 1H24',1.6,250)}break;
  case 'vísceras':guts(c);break;
  case 'tripa':guts(c,1,'tripa');break;
  case 'lazo':guts(c,1,'lazo');break;
  case 'costillar':{
   P('M-25 -27Q0 -37 25 -27L29 4Q23 27 0 31Q-23 27 -29 4Z',grad(-27,0,27,0,70,4,46),1.7);
   for(let i=0;i<6;i++){
    const y=-25+i*9,w=22+4*Math.sin(i*.7+.6);
    for(let s of [-1,1]){const d=`M${s*3} ${y}Q${s*w} ${y-6} ${s*(w+4)} ${y+9}`;L(d,5.6);L(d,3.7,s<0?252:205)}
   }
   L('M0 -31L0 30',7.5);L('M0 -31L0 30',5.2,238);for(let i=0;i<8;i++)L(`M-2.6 ${-27+i*8}h5.2`,1);
   at(c,-2,35,.9,pi,()=>wound(c));at(c,0,-35,.8,0,()=>wound(c));break}
  case 'columna':{
   for(let i=0;i<7;i++)at(c,Math.sin(i*.8)*3,-30+i*10,1,Math.sin(i*.8)*.2,()=>{
    P('M-10 -1L-5 -3L-4 -5L4 -5L5 -3L10 -1L5 1L4 4L-4 4L-5 1Z',grad(-8,0,8,0,254,240,130),1.2);L('M-3 -1h6',.8)
   });
   P('M-7 34Q0 46 9 36L5 52L-3 50Z',grad(-6,0,8,0,120,10),1.2);at(c,0,-37,.6,0,()=>wound(c));break}
  case 'corazón':
   P('M0 -12C-15 -27 -27 -4 -11 11L3 24L15 7C26 -10 11 -26 0 -12Z',grad(-16,0,17,0,196,70,4),1.7);
   tube(c,'M-4 -14Q-8 -26 -2 -30',5,225);tube(c,'M5 -15Q6 -25 14 -27',4,120);
   hatch([-12,-6,-10,4,-2,14],[-2,-9,-2,2,4,12],6,250,.7);hatch([8,-8,12,0,8,10],[17,-8,19,0,13,10],6);
   L('M-2 -8Q6 2 1 20',1,240);break;
  case 'hígado':
   P('M-28 -6Q-20 -20 0 -16Q22 -18 30 -4Q24 14 4 10Q-8 20 -24 12Z',grad(-26,-10,24,10,150,40,4,30),1.7);
   L('M2 -16Q-2 -2 4 10',1.2,240);hatch([-22,-8,-14,-13,-4,-13],[-20,0,-12,-4,-3,-5],5,246,.8);
   hatch([10,2,18,2,25,-2],[8,8,16,9,22,5],5);break;
  case 'mano':hand(c,0,2,0,1.7);at(c,0,-5,.62,0,()=>wound(c));break;
  case 'carne0':case 'carne1':case 'carne2':{
   const i=+part[5];
   P(['M-9 -5L-2 -10L8 -7L11 2L4 9L-6 8L-11 2Z','M-12 -3Q-4 -9 6 -6L13 0L6 6Q-4 9 -11 4Z','M-6 -8L5 -9L9 -1L5 8L-4 9L-9 1Z'][i],grad(-9,0,10,0,[90,120,60][i],8,40),1.4);
   hatch([-7,-3,-2,-6,5,-4],[-7,3,-1,2,6,4],3,235,.8);
   if(i<2)P('M3 -2L12 -8L15 -6L13 -4L15 -1L12 1Z',252,1.1);break}
  case 'izquierda':chest(c,-1);break;
  case 'derecha':chest(c,1);break;
  case 'zapato':shoe(c,-4,-1,0,1.4);break;
  case 'muslo':trouser(c,false);break;
  case 'pantalón':at(c,-9,0,1,0,()=>trouser(c,true));break
 }
}
export {wound,guts,chest,fragment};
