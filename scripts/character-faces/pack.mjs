// Step 3. Cuts the painted faces to soft-edged patches in assets/characters/faces/ and
// writes src/constants/characterFaces.ts. Lists named a.. win over q.., the newest first.
//   node scripts/character-faces/pack.mjs <folder with sharp> <work folder>
import { createRequire } from "node:module";
import fs from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const sharp = createRequire(join(resolve(process.argv[2]), "x.js"))("sharp");
const work = resolve(process.argv[3]);
const F = JSON.parse(fs.readFileSync(join(here, "faces.json"), "utf8"));
const R = resolve(here, "../..");
const M=["happy","joy","worry","sad","blink"];const dirs=fs.readdirSync(work).filter(d=>/^(q\d\d|a\d+)$/.test(d)).sort((x,y)=>(x[0]==="a"?0:1)-(y[0]==="a"?0:1)||(x[0]==="a"?y.localeCompare(x):x.localeCompare(y)));const find=n=>{for(const d of dirs){const p=`${work}/${d}/${n}.png`;if(fs.existsSync(p))return p}};
const out=R + "/assets/characters/faces";fs.mkdirSync(out,{recursive:true});
let lines="",count=0,bytes=0;const by={};for(const[k,[x,y,a,b]]of Object.entries(F)){const src=M.map(m=>find(`${k}-${m}`));if(src.some(p=>!p))continue;
const W=666,H=820;const l=Math.max(0,Math.floor((x-a*1.12)*W)),t=Math.max(0,Math.floor((y-b*1.12)*H)),r=Math.min(W,Math.ceil((x+a*1.12)*W)),bt=Math.min(H,Math.ceil((y+b*1.12)*H));const w=r-l,h=bt-t;
const art=await sharp(`${R}/assets/characters/${k}.webp`).resize(W,H,{fit:"fill"}).ensureAlpha().extract({left:l,top:t,width:w,height:h}).raw().toBuffer();
for(const[i,m]of M.entries()){const im=await sharp(src[i]).resize(W,H,{fit:"fill",kernel:"lanczos3"}).removeAlpha().extract({left:l,top:t,width:w,height:h}).raw().toBuffer();
const mk=await sharp(`${work}/in/${k}-${m==="blink"?"eyes":"mask"}.png`).resize(W,H,{fit:"fill"}).extract({left:l,top:t,width:w,height:h}).extractChannel(0).blur(1.6).raw().toBuffer();
const o=Buffer.alloc(w*h*4);for(let p=0;p<w*h;p++){o[p*4]=im[p*3];o[p*4+1]=im[p*3+1];o[p*4+2]=im[p*3+2];o[p*4+3]=Math.round(mk[p]*art[p*4+3]/255)}
const buf=await sharp(o,{raw:{width:w,height:h,channels:4}}).webp({quality:80,alphaQuality:80,effort:5}).toBuffer();fs.writeFileSync(`${out}/${k}-${m}.webp`,buf);bytes+=buf.length;count++}
const[id,st]=k.split("-");(by[id]??={})[st]=[l/W,t/H,w/W,h/H].map(v=>+v.toFixed(4))}
let ts=`// Written by scripts/character-faces/pack.mjs. The painted expressions of every look and
// stage: patches that lie over the face in assets/characters/<look>-<stage>.webp.
import type { CharacterId } from "@/src/constants/characters";
import type { StageId } from "@/src/services/game/xp";
import type { ImageSourcePropType } from "react-native";

interface FaceSet {
	/** Where the patches go: left, top, width and height, as shares of the picture. */
	box: [number, number, number, number];
	happy: ImageSourcePropType;
	joy: ImageSourcePropType;
	worry: ImageSourcePropType;
	sad: ImageSourcePropType;
	/** Only the closed eyes. */
	blink: ImageSourcePropType;
}

export const FACES: Partial<Record<CharacterId, Partial<Record<StageId, FaceSet>>>> = {
`;for(const id in by){ts+=`\t${id}: {\n`;for(const st in by[id]){ts+=`\t\t${st}: {\n\t\t\tbox: [${by[id][st].join(", ")}],\n`+M.map(m=>`\t\t\t${m}: require("@/assets/characters/faces/${id}-${st}-${m}.webp"),\n`).join("")+`\t\t},\n`}ts+="\t},\n"}
fs.writeFileSync(R+"/src/constants/characterFaces.ts",ts+"};\n");console.log(count,"faces",Math.round(bytes/1024),"KB")
