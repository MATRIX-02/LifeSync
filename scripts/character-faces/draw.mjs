// Step 1 of 3. Draws a rough version of every expression over the shipped characters
// (skin over the old eyes, mouth and brows, then simple new lines) and the masks.
//   node scripts/character-faces/draw.mjs <folder with sharp> <work folder> [looks]
// faces.json: where each face is (centre x, y, radius x, y, as shares of the picture).
// marks.txt: per face the left eye, right eye and mouth as x,y,size[,tilt], measured in
// tenths of the square around the face.
import { createRequire } from "node:module";
import fs from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const sharp = createRequire(join(resolve(process.argv[2]), "x.js"))("sharp");
const work = resolve(process.argv[3]);
const F = JSON.parse(fs.readFileSync(join(here, "faces.json"), "utf8"));
const D = join(work, "in") + "/";
fs.mkdirSync(D, { recursive: true });
await Promise.all(Object.entries(F).map(async([k,[x,y,a,b]])=>{await sharp(`${here}/../../assets/characters/${k}.webp`).resize(832,1024,{fit:"fill",kernel:"lanczos3"}).flatten({background:"#dfe3ee"}).png().toFile(`${work}/in/${k}.png`);
await sharp(Buffer.from(`<svg width="832" height="1024"><rect width="832" height="1024"/><ellipse cx="${x*832}" cy="${y*1024}" rx="${a*832*1.04}" ry="${b*1024*1.04}" fill="#fff"/></svg>`)).blur(5).removeAlpha().png().toFile(`${work}/in/${k}-mask.png`)}))
const INK="#1a1113";for(const line of fs.readFileSync(join(here, "marks.txt"),"utf8").trim().split("\n")){const[k,...g]=line.trim().split(" ");if(process.argv[4]&&!process.argv[4].split(",").some(x=>x===k||x===k.split("-")[0]))continue;const HAIR=/^f03/.test(k)?"#7d2a1c":INK;const[cx,cy,a,b]=F[k];const R=Math.round(Math.max(a*832,b*1024)*1.1),u=R/5;const[L,E,M]=g.map(t=>{const[x,y,w,r]=t.split(",").map(Number);return{x:cx*832-R+x*u,y:cy*1024-R+y*u,w:w*u,r:r||0}});
const{data:d}=await sharp(D+k+".png").removeAlpha().raw().toBuffer({resolveWithObject:true});
const med=pts=>{const c=[];for(const[x,y]of pts)for(let j=-6;j<=6;j+=2)for(let i=-6;i<=6;i+=2){const p=((Math.round(y+j))*832+Math.round(x+i))*3;const v=[d[p],d[p+1],d[p+2]];const l=v[0]+v[1]+v[2];if(l>190&&l<735&&v[0]>v[2]+6)c.push(v)}if(!c.length)return[190,140,110];c.sort((p,q)=>p[0]+p[1]+p[2]-q[0]-q[1]-q[2]);return c[Math.floor(c.length*.55)]};
const rgb=c=>`rgb(${c})`;const tilt=Math.atan2(E.y-L.y,E.x-L.x)*180/Math.PI*.8;
const ms=[];for(let t=0;t<12;t++)ms.push([M.x+Math.cos(t/6*Math.PI)*M.w*.9,M.y+Math.sin(t/6*Math.PI)*M.w*.42]);const mskin=rgb(med(ms));
const even=/^m06/.test(k);const skin=e=>even?mskin:rgb(med([[e.x,e.y+(M.y-e.y)*.4],[e.x+(M.x-e.x)*.2,e.y+(M.y-e.y)*.45],[e.x+(M.x-e.x)*.3,e.y+(M.y-e.y)*.55]]));
const at=(e,r,body)=>`<g transform="translate(${e.x} ${e.y}) rotate(${r})">${body}</g>`;const sw=Math.max(5,u*.26);
const fem=/^f/.test(k);const lid=(e,body)=>at(e,tilt,`<ellipse cy="${fem?-e.w*.12:0}" rx="${e.w*(fem?1.14:1.08)}" ry="${e.w*(fem?.82:.66)}" fill="${skin(e)}"/>${body}`);
const shut=[L,E].map(e=>lid(e,`<path d="M${-e.w} ${-e.w*.02}Q0 ${e.w*.62} ${e.w} ${-e.w*.05}" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linecap="round"/>`)).join("");
const grin=[L,E].map(e=>lid(e,`<path d="M${-e.w*.95} ${e.w*.3}Q0 ${-e.w*.75} ${e.w*.95} ${e.w*.3}" fill="none" stroke="${INK}" stroke-width="${sw*1.1}" stroke-linecap="round"/>`)).join("");
const w=M.w,cover=`<ellipse rx="${w*(even?1.35:1.2)}" ry="${w*(even?.7:.52)}" fill="${mskin}"/>`,st=`fill="none" stroke="${INK}" stroke-width="${sw*.75}" stroke-linecap="round"`;
const mouth={happy:`<path d="M${-w} ${-w*.16}Q0 ${w*.5} ${w} ${-w*.16}" ${st}/>`,joy:`<path d="M${-w} ${-w*.22}Q0 ${w*.02} ${w} ${-w*.22}Q${w*.7} ${w*.78} 0 ${w*.78}Q${-w*.7} ${w*.78} ${-w} ${-w*.22}Z" fill="#8a2f2f" stroke="${INK}" stroke-width="${sw*.7}"/><path d="M${-w*.88} ${-w*.15}Q0 ${w*.06} ${w*.88} ${-w*.15}L${w*.7} ${w*.1}Q0 ${w*.26} ${-w*.7} ${w*.1}Z" fill="#fff"/>`,
worry:`<path d="M${-w*.8} ${w*.12}Q${-w*.55} ${-w*.22} ${-w*.27} ${w*.02}T${w*.27} ${w*.02}T${w*.8} ${w*.08}" ${st}/>`,sad:`<path d="M${-w*.8} ${w*.24}Q0 ${-w*.36} ${w*.8} ${w*.24}" ${st}/>`};
const mo=m=>at(M,M.r*(m==="sad"||m==="worry"?.4:1),cover+mouth[m]);
const bare=/^(m01|m02|m04|m05|me01|f01|f03|f05)/.test(k);const beard=/^m/.test(k);
const brow=m=>!bare?"":[L,E].map((e,i)=>{if(e.w/u<.75)return"";const inn=i?-1:1,W=e.w*1.05;const up=m==="happy"?0:e.w*.42;const y0=inn>0?up*.45:-up*.55,y1=-y0;const o=-e.w*(m==="happy"?1.18:1.08);return at(e,tilt,`<ellipse cy="${-e.w*.92}" rx="${e.w*1.15}" ry="${e.w*.42}" fill="${skin(e)}"/><path d="M${-W} ${o+y0}Q0 ${o-e.w*(m==="happy"?.34:.16)} ${W} ${o+y1}" fill="none" stroke="${HAIR}" stroke-width="${sw*(beard?1.9:1)}" stroke-linecap="round"/>`)}).join("");
const out={blink:shut,joy:grin+mo("joy"),happy:brow("happy")+mo("happy"),worry:brow("worry")+mo("worry"),sad:brow("sad")+mo("sad")};
for(const[m,svg]of Object.entries(out))await sharp(D+k+".png").composite([{input:Buffer.from(`<svg width="832" height="1024">${svg}</svg>`)}]).png({compressionLevel:3}).toFile(`${D}${k}-${m}.png`);
await sharp(Buffer.from(`<svg width="832" height="1024"><rect width="832" height="1024"/>${[L,E].map(e=>at(e,tilt,`<ellipse rx="${e.w*1.3}" ry="${e.w*.9}" fill="#fff"/>`)).join("")}</svg>`)).blur(4).removeAlpha().png().toFile(`${D}${k}-eyes.png`)}
