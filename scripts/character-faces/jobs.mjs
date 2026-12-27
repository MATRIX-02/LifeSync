// Step 2a. Writes the list of pictures to paint; paint.py picks it up.
//   node scripts/character-faces/jobs.mjs <folder with sharp> <work folder> <name> [looks] [moods] [strength] [seed]
// A list named a01, a02 ... is a repaint: pack.mjs prefers it over the first try.
// Lower the strength (0.66 for blinks) when the painter ignores the drawing.
import { createRequire } from "node:module";
import fs from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const work = resolve(process.argv[3]);
const F = JSON.parse(fs.readFileSync(join(here, "faces.json"), "utf8"));
fs.mkdirSync(join(work, "moodjobs"), { recursive: true });
const [, , , , name, looks = "all", moods = "blink,happy,joy,worry,sad", ss = "1", seed = "77"] = process.argv;
const L={m01:"1boy, male focus, mature male, dark-skinned male, dreadlocks, glasses, brown eyes",m02:"1boy, male focus, mature male, tan, undercut, black hair, goatee, green eyes",m03:"1boy, male focus, mature male, dark-skinned male, messy black hair, orange streaked hair, orange eyes",m04:"1boy, male focus, mature male, dark-skinned male, turban, full beard, mustache, brown eyes",m05:"1boy, male focus, mature male, dark-skinned male, bald, full beard, amber eyes",m06:"1boy, male focus, mature male, pale skin, blonde hair, blue eyes",f01:"1girl, mature female, dark-skinned female, hijab, brown eyes",f02:"1girl, mature female, pale skin, silver hair, bob cut, freckles, blue eyes",f03:"1girl, mature female, tan, curly red hair, amber eyes",f04:"1girl, mature female, dark-skinned female, dark green hair, yellow eyes",f05:"1girl, mature female, dark-skinned female, long black hair, brown eyes",f06:"1girl, mature female, dark-skinned female, black hair, freckles, orange eyes",me01:"1boy, male focus, mature male, tan, short black hair, full beard, mustache, transparent-framed glasses, square glasses, brown eyes"};
const M={blink:["closed eyes, calm, expressionless, closed mouth","open eyes, smile, open mouth",.5],happy:["happy, gentle smile, closed mouth, open eyes, bright eyes, raised eyebrows, cheerful","angry, frown, smirk, v-shaped eyebrows, closed eyes, open mouth",.64],joy:["laughing, open mouth, big smile, ^_^, closed eyes, happy, joyful, upper teeth only","angry, frown, clenched teeth, v-shaped eyebrows, open eyes",.58],worry:["worried, nervous, raised eyebrows, wavy mouth, sweatdrop, sweat, open eyes, looking to the side","angry, smile, smirk, v-shaped eyebrows, closed eyes",.68],sad:["sad, teary eyes, downturned mouth, frown, looking down, half-closed eyes, sad eyebrows, inner eyebrows raised","angry, smile, smirk, v-shaped eyebrows, open mouth, teeth",.68]};
const o=[];for(const k of Object.keys(F)){const id=k.split("-")[0];if(looks!=="all"&&!looks.split(",").some(x=>x===k||x===id))continue;for(const m of moods.split(","))o.push({id:`${k}-${m}`,face:k,src:`${k}-${m}`,mask:m==="blink"?`${k}-eyes`:`${k}-mask`,seed:+seed,strength:Math.min(.97,M[m][2]*+ss),neg:M[m][1]+", sketch, monochrome",prompt:`${L[id]}, ${M[m][0]}, safe, solo, portrait, close-up, face, cel shading, high contrast, ink lineart, detailed eyes, three-quarter view`})}
fs.writeFileSync(join(work, `moodjobs/${name}.json`),JSON.stringify(o));console.log(o.length)
