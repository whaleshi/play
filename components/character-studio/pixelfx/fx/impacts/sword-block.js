// Original sword-contact feedback for this project; uses the MIT PixelFX runtime.
import { Particles, Lights, P, Rng, fit, WHITE } from "../../core/index.js";
export const meta = {
 name: "Sword block", duration: .42, loop: false,
 options: {palette:["#263946","#607f91","#a7c4d2","#e4eff2","#ffffff"],height:40,seed:1},
};
export function create(o){
 const C=fit(o.palette,5),rng=new Rng(o.seed),ps=new Particles({rng,ground:()=>0,sparks:[C[3],C[2],C[1]]}),lights=new Lights();
 const y=-o.height;
 for(let i=0;i<6;i++){
 const angle=rng.range(-1.4,1.1),speed=rng.range(55,125);
 ps.spawn(P.SPARK,0,y,Math.cos(angle)*speed,Math.sin(angle)*speed-30,rng.range(.1,.23),i<2?WHITE:C[2],.65);
 }
 lights.add(0,y,17,C[2],.45,.12);
 let t=0;
 return {update(dt){t+=dt;ps.update(dt);lights.update(dt);},draw(p){
 // A brief glint running along the actual blade, not a barrier around the body.
 if(t<.15){
 const k=1-t/.15,angle=-1.3,len=11+7*(1-k);
 p.line(-Math.cos(angle)*len,y-Math.sin(angle)*len,Math.cos(angle)*len,y+Math.sin(angle)*len,t<.045?WHITE:C[2],k);
 if(t<.07){p.line(-5,y,5,y,WHITE,1-t/.07);p.glow(0,y,9,C[3],.4*k);}
 }
 ps.draw(p);lights.draw(p);
 }};
}
