// Biblioteca de sellos de sangre y piezas (lámina: stamp, put, partCel, library, butchery, dry).
import {pi,tau,sheet,oval,printTone,silhouette} from './print.js';
import {pool,spray,arterial,castoff,mist,drops,smear,sole} from './blood.js';
import {fragment} from './parts.js';
import {ART} from '../config.js';
export const stats={stamps:0,bytes:0};const GS=ART.GS;
// Cada sello es un canvas con origen (ox,oy) en px lógicos. res = px físicos por lógico.
function stamp(w,h,ox,oy,res,fn){
 const a=sheet(Math.ceil(w*res),Math.ceil(h*res)),c=a.getContext('2d');
 c.scale(res,res);c.translate(ox,oy);fn(c);stats.bytes+=a.width*a.height*4;stats.stamps++;return {a,w,h,ox,oy}
}
function put(c,st,x,y,r=0,s=1,alpha=1,sy=s){
 c.save();c.translate(x,y);c.rotate(r);c.scale(s,sy);c.globalAlpha*=alpha;c.drawImage(st.a,-st.ox,-st.oy,st.w,st.h);c.restore()
}
const partNames=['cabeza','visera','casco','moño','brazo','cartera','pierna','muslo','pantalón','zapato','mochila','paraguas','izquierda','derecha','costillar','columna','vísceras','tripa','lazo','corazón','hígado','mano','carne0','carne1','carne2','gorra','arma','escudo','ala'];
const BL=1,RL=2,PART=.29;
const tintOf=p=>p.hot?'#E9A39E':p.paper;
// Pieza a tamaño de juego: trama GS y filete claro para separarla del charco.
// draw(g,p,name): piezas propias de una sala (rooms.js) se hornean igual que las de la calle.
function partCel(p,name,draw=fragment){
 const side=66,z=Math.ceil(side*RL),f=z/225,a=sheet(z),g=a.getContext('2d');
 g.setTransform(f,0,0,f,z/2,z*.365);draw(g,p,name);
 const art=printTone(a,p,GS,701),out=sheet(z),c=out.getContext('2d'),halo=silhouette(art,tintOf(p));
 if(!name.startsWith('carne'))for(let j=0;j<8;j++)c.drawImage(halo,1.2*Math.cos(j*pi/4),1.2*Math.sin(j*pi/4));
 c.drawImage(art,0,0);
 if(p.hot){c.globalCompositeOperation='multiply';c.drawImage(silhouette(art,'#EDB3AC'),0,0)}
 stats.bytes+=z*z*4;stats.stamps++;
 return {a:out,w:side/PART,h:side/PART,ox:side/PART/2,oy:side/PART*.365}
}
const libs=[];
function library(p){
 const i=+p.hot;if(libs[i])return libs[i];
 const L={pool:[],cone:[],arterial:[],castoff:[],mist:[],drops:[],smear:[],sole:[],part:{}};
 for(let kind=0;kind<4;kind++)for(let v=0;v<3;v++)L.pool.push(stamp(170,150,kind===2?52:85,75,BL*1.6,c=>pool(c,p,44,11+kind*7+v*13,kind)));
 for(let v=0;v<3;v++){
  L.cone.push(stamp(112,100,8,50,BL*2,c=>spray(c,p,38+v*5,90)));
  L.arterial.push(stamp(100,70,6,35,BL*2,c=>arterial(c,p,3+v)));
  L.castoff.push(stamp(60,150,-22,75,BL*2,c=>castoff(c,p,4+v)));
  L.mist.push(stamp(84,90,4,45,BL*2,c=>mist(c,p,6+v)));
  L.drops.push(stamp(44,36,22,18,BL*2,c=>drops(c,p,7+v)));
  L.smear.push(stamp(34,22,6,11,BL*2,c=>smear(c,p,8+v)))
 }
 for(let l of [0,1])L.sole.push(stamp(8,14,4,7,4,c=>sole(c,p,l)));
 for(let n of partNames)L.part[n]=partCel(p,n);
 return libs[i]=L
}
// Reparto de piezas por tipo y variante (tabla de DESIGN). El torso residual va primero.
const butchery=[null,
 {frontal:['cabeza'],lateral:['cartera','pierna'],desgarro:['cabeza','cartera','brazo'],torso:['izquierda','derecha','muslo','pantalón'],acc:'cartera'},
 {frontal:['visera','zapato'],lateral:['pierna','pierna'],desgarro:['pierna','pierna','visera'],torso:['costillar','pierna'],acc:'visera'},
 {frontal:['casco','mochila'],lateral:['brazo','mochila'],desgarro:['brazo','brazo','mochila','casco'],torso:['izquierda','derecha','muslo','pantalón'],acc:'mochila'},
 {frontal:['moño','paraguas'],lateral:['paraguas','brazo'],desgarro:['paraguas','moño','brazo','brazo','pierna','pierna'],torso:['izquierda','derecha'],acc:'paraguas'}];
const lawful=shield=>({frontal:shield?['escudo','gorra']:['gorra'],lateral:shield?['escudo','arma']:['arma','muslo'],desgarro:shield?['escudo','gorra','arma','ala']:['gorra','arma','ala','ala'],torso:['izquierda','derecha','muslo','pantalón']});
for(let t=1;t<=5;t++)butchery.push(lawful(t===3));
// Trama de secado: perfora la sangre vieja sobre la misma red de 22,5°. Es idempotente.
let dryTile;
function dry(ctx,w,h){
 if(!dryTile){dryTile=sheet(64);const g=dryTile.getContext('2d');for(let i=0;i<16;i++)for(let j=0;j<16;j++)oval(g,i*4+2,j*4+2,1.42,1.42,'#000')}
 const pat=ctx.createPattern(dryTile,'repeat');pat.setTransform(new DOMMatrix().rotate(22.5).scale(.74));
 ctx.save();ctx.resetTransform();ctx.globalCompositeOperation='destination-out';ctx.fillStyle=pat;ctx.fillRect(0,0,w,h);ctx.restore()
}
export {stamp,put,partNames,BL,RL,PART,partCel,library,butchery,dry};
// Horneado por partes para la pantalla de carga: mismo contenido que library(p).
export function libraryJobs(p){
 const i=+p.hot,L={pool:[],cone:[],arterial:[],castoff:[],mist:[],drops:[],smear:[],sole:[],part:{}},jobs=[];libs[i]=L;
 for(let kind=0;kind<4;kind++)for(let v=0;v<3;v++)jobs.push(()=>L.pool[kind*3+v]=stamp(170,150,kind===2?52:85,75,BL*1.6,c=>pool(c,p,44,11+kind*7+v*13,kind)));
 for(let v=0;v<3;v++)jobs.push(()=>{
  L.cone.push(stamp(112,100,8,50,BL*2,c=>spray(c,p,38+v*5,90)));
  L.arterial.push(stamp(100,70,6,35,BL*2,c=>arterial(c,p,3+v)));
  L.castoff.push(stamp(60,150,-22,75,BL*2,c=>castoff(c,p,4+v)));
  L.mist.push(stamp(84,90,4,45,BL*2,c=>mist(c,p,6+v)));
  L.drops.push(stamp(44,36,22,18,BL*2,c=>drops(c,p,7+v)));
  L.smear.push(stamp(34,22,6,11,BL*2,c=>smear(c,p,8+v)))
 });
 jobs.push(()=>{for(let l of [0,1])L.sole.push(stamp(8,14,4,7,4,c=>sole(c,p,l)))});
 for(let n of partNames)jobs.push(()=>L.part[n]=partCel(p,n));
 return jobs
}
