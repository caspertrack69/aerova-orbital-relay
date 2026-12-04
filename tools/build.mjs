import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {build} from 'esbuild';
const root=process.cwd();
const run=(file,args)=>execFileSync(process.execPath,[file,...args],{cwd:root,stdio:'inherit'});
run('tools/generate-tokens.cjs',[]);
run('node_modules/@tailwindcss/cli/dist/index.mjs',['-i','src/input.css','-o','assets/css/app.css','--minify']);
const result=await build({entryPoints:['src/main.js'],bundle:true,write:false,format:'iife',platform:'browser',target:['es2020'],minify:true,legalComments:'inline',treeShaking:true});
const script=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const css=(await readFile('assets/css/app.css','utf8')).replace(/<\/style/gi,'<\\/style');
const notices=[];
for(const [pkg,target] of [['three','three-LICENSE.txt'],['heroicons','heroicons-LICENSE.txt'],['tailwindcss','tailwindcss-LICENSE.txt']]) {
 const text=await readFile(`node_modules/${pkg}/LICENSE`,'utf8');await mkdir('licenses',{recursive:true});await writeFile(`licenses/${target}`,text);notices.push(`${pkg}\n${text}`);
}
let html=await readFile('src/shell.html','utf8');
const icons=new Set([...html.matchAll(/\{\{icon:([a-z0-9-]+)\}\}/g)].map(m=>m[1]));
for(const name of icons){const svg=(await readFile(`node_modules/heroicons/24/outline/${name}.svg`,'utf8')).replace('<svg ',`<svg data-icon="heroicons:${name}" aria-hidden="true" class="icon" `);html=html.replaceAll(`{{icon:${name}}}`,svg);}
html=html.replace('{{CSS}}',()=>css).replace('{{SCRIPT}}',()=>script).replace('{{LICENSES}}',()=>notices.join('\n\n').replace(/-->/g,'-- >'));
if(/\{\{(?:icon|CSS|SCRIPT|LICENSES)/.test(html))throw Error('Unresolved template token');
await writeFile('index.html',html);
await mkdir('dist',{recursive:true});await writeFile('dist/index.html',html);await writeFile('dist/.nojekyll','');
const iconAssets=[...icons].map(name=>({file:'index.html',selector:`[data-icon="heroicons:${name}"]`,category:'icon',source:`heroicons@2.2.0/24/outline/${name}.svg`,license:'MIT',substitution:null}));
await writeFile('asset-manifest.json',JSON.stringify({assets:[...iconAssets,{file:'src/scene.js',category:'image',source:'Original procedural geometry and textures created in code',license:'Project MIT license',substitution:'Reference imagery is not embedded; planets, spacecraft and launchpad are generated.'}],externalAssets:0,fonts:'System fonts only'},null,2)+'\n');
const catalog=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AEROVA — Interface components</title><style>${css}\nhtml,body{overflow:auto!important;height:auto!important}body{padding:40px;background:#050914;color:#f3f6fa;font:16px Arial}main{max-width:960px;margin:auto}section{margin:32px 0;padding:24px;border:1px solid #28394b;border-radius:16px}h1{font-size:40px}h2{font-size:22px;margin-bottom:20px}button,a{margin-right:12px}p{margin:12px 0;color:#91a3b7}.samples{display:flex;gap:16px;flex-wrap:wrap}</style></head><body><main><p>AEROVA / DESIGN SYSTEM</p><h1>Flight interface components</h1><p>Components used by the single-file game. Edit design-system.json and rebuild to update tokens.</p><section><h2>Action and focus states</h2><div class="samples"><button class="button button-primary" onclick="this.textContent='Systems ready'">Initialize flight</button><button class="button button-secondary" onclick="document.getElementById('component-dialog').showModal()">Open mission dialog</button></div></section><section><h2>Instrument colors</h2><div class="samples"><span class="rounded-panel bg-lime px-6 py-4 text-void">Action</span><span class="rounded-panel bg-cyan px-6 py-4 text-void">Signal</span><span class="rounded-panel bg-amber px-6 py-4 text-void">Propellant</span><span class="rounded-panel bg-danger px-6 py-4 text-void">Impact</span></div></section><section><h2>Official Heroicons</h2><div class="samples">${[...icons].slice(0,8).map(name=>`<span style="display:inline-flex;gap:8px;align-items:center">${html.match(new RegExp('<svg data-icon="heroicons:'+name+'"[\\s\\S]*?<\\/svg>'))?.[0]||''}<span>${name}</span></span>`).join('')}</div></section><section><h2>Return to the flight</h2><a href="index.html" class="button button-primary">Open AEROVA</a></section><dialog id="component-dialog" class="mission-dialog"><h2>Mission dialog</h2><p>Native modal focus containment. Press Escape or close.</p><button class="button button-primary" onclick="this.closest('dialog').close()">Close</button></dialog></main></body></html>`;
await writeFile('components.html',catalog);
console.log(`Built index.html: ${(Buffer.byteLength(html)/1024).toFixed(1)} KiB, ${icons.size} official inline icons, no runtime assets.`);
