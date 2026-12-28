#!/usr/bin/env node
// Source-specific social cards. No browser dependencies or user data.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {socialPathForRoute} from './social-path.mjs';
import {mark,markSize} from './build-brand-icons.mjs';
const require=createRequire(import.meta.url);
let sharp;
try {sharp=require('sharp');}
catch {console.error('Install dev-only sharp (npm install --no-save sharp@0.35.5) or put it on NODE_PATH.');process.exit(2);}
const root=path.resolve(import.meta.dirname,'..');
const verify=process.argv.includes('--check');
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const unesc=s=>String(s).replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
// Archivo's outlines, so the cards come out identical on any machine, fonts installed or not.
const font=JSON.parse(fs.readFileSync(path.join(root,'scripts/card-font.json'),'utf8'));
function allHtml(dir){
 const out=[];
 for(const e of fs.readdirSync(dir,{withFileTypes:true})){
  if(e.name.startsWith('.')||['tests','node_modules','assets','docs'].includes(e.name))continue;
  const f=path.join(dir,e.name);
  if(e.isDirectory())out.push(...allHtml(f));
  else if(e.name==='index.html')out.push(f);
 }
 return out;
}
function meta(html,key,attr='property'){
 const pre='<meta '+attr+'="'+key+'" content="';
 const a=html.indexOf(pre);assert.ok(a>=0,'missing '+key);
 const b=html.indexOf('">',a+pre.length);assert.ok(b>a,'unclosed '+key);
 return unesc(html.slice(a+pre.length,b));
}
function setMeta(html,key,attr,value){
 const pre='<meta '+attr+'="'+key+'" content="';
 const a=html.indexOf(pre);assert.ok(a>=0,'missing '+key);
 const b=html.indexOf('">',a+pre.length);assert.ok(b>a,'unclosed '+key);
 return html.slice(0,a+pre.length)+esc(value)+html.slice(b);
}
function width(s,size,face='hand'){
 const f=font[face];let n=0;
 for(const ch of s){assert.ok(f.glyphs[ch],'no card outline for '+JSON.stringify(ch)+': rebuild scripts/card-font.json');n+=f.glyphs[ch][0];}
 return n*size/f.upm;
}
function text(s,x,y,size,fill,face='hand'){
 const f=font[face],k=size/f.upm;let at=0,out='';
 for(const ch of s){const [adv,d]=f.glyphs[ch];if(d)out+='<path transform="translate('+at+')" d="'+d+'"/>';at+=adv;}
 return '<g fill="'+fill+'" transform="translate('+x+' '+y.toFixed(1)+') scale('+k.toFixed(5)+' '+(-k).toFixed(5)+')">'+out+'</g>';
}
function lineLayout(title){
 let size=64,lines=[];
 const layout=()=>{
  lines=[];
  for(const word of title.split(/\s+/)){
   const prior=lines.at(-1)||'',next=prior?prior+' '+word:word;
   if(!prior||width(next,size)>600&&prior)lines.push(word);
   else lines[lines.length-1]=next;
  }
 };
 layout();
 while((lines.length*size>300||lines.some(l=>width(l,size)>600))&&size>26){size-=2;layout();}
 assert.ok(lines.length<=8,'unrenderable social title '+title);
 return {size,lines};
}
const SILK='#f0f2ee',QUIET='#aab1ad',W=1200,H=630;
// The same light as on the pages, held at one moment, going round Notch. Notch stands in the middle of
// the right 38.2%, on the line 38.2% down.
await import('../field.js');
const DOG={x:Math.round(W*.809),y:Math.round(H*.382),k:10};
function light(quiet){
 const out=[];let d='';
 const n=v=>(Math.round(v*10)/10).toString();
 const ctx={beginPath(){d='';},moveTo(x,y){d+='M'+n(x)+' '+n(y);},lineTo(x,y){d+='L'+n(x)+' '+n(y);},
  stroke(){if(d)out.push('<path stroke="'+this.strokeStyle.replace(/\s/g,'')+'" d="'+d+'"/>');}};
 const half=[markSize[0]*DOG.k/2+16,markSize[1]*DOG.k/2+16];
 globalThis.NotchLight.drawField(ctx,{t:3.4,w:W,h:H,pitch:23,cx:DOG.x,cy:DOG.y,scroll:0,pointer:{x:0,y:0,on:0},taps:[],quiet,rise:false,fall:false,
  shade:(x,y)=>Math.abs(x-DOG.x)<half[0]&&Math.abs(y-DOG.y)<half[1]?1:0});
 return '<g fill="none" stroke-linecap="round" stroke-width="'+n(ctx.lineWidth)+'">'+out.join('')+'</g>';
}
function cardSVG(title){
 const {size,lines}=lineLayout(title);
 const top=Math.round(H*.618-lines.length*size*1.06/2-20);
 const by='Nayte Wilson, independent Apple Silicon research';
 const quiet=[{x:72,y:72,w:width('MacBrains Labs',34),h:34,clear:true},{x:72,y:548,w:1056,h:30,clear:true},
  ...lines.map((x,i)=>({x:72,y:top+i*size*1.06,w:width(x,size),h:size,clear:true}))];
 return [
 '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">',
 '<title>',esc(title),'</title>',
 '<rect width="1200" height="630" fill="#0d0f0f"/>',
 light(quiet),
 '<g shape-rendering="crispEdges" transform="translate('+(DOG.x-markSize[0]*DOG.k/2)+' '+(DOG.y-markSize[1]*DOG.k/2)+') scale('+DOG.k+')">',mark,'</g>',
 text('MacBrains Labs',72,100,34,SILK),
 ...lines.map((x,i)=>text(x,72,top+size*.8+i*size*1.06,size,SILK)),
 text('macbrainslabs.org',72,572,24,QUIET,'sans'),
 text(by,1128-width(by,24,'sans'),572,24,QUIET,'sans'),
 '</svg>'
 ].join('');
}
async function run(){
 let count=0;
 for(const file of allHtml(root).sort()){
  const rel=path.relative(root,file).split(path.sep).join('/');
  const route='/'+rel.slice(0,-'index.html'.length);
  const before=fs.readFileSync(file,'utf8');
  assert.equal(meta(before,'og:url'),'https://macbrainslabs.org'+route,'canonical route mismatch');
  const title=meta(before,'og:title'),imagePath=socialPathForRoute(route);
  const imageURL='https://macbrainslabs.org'+imagePath;
  let after=before;
  for(const [key,attr,value] of [
   ['og:image','property',imageURL],
   ['og:image:secure_url','property',imageURL],
   ['twitter:image','name',imageURL],
   ['og:image:alt','property',(route==='/'?'':'MacBrains Labs research: ')+title],
   ['twitter:image:alt','name',(route==='/'?'':'MacBrains Labs research: ')+title]
  ])after=setMeta(after,key,attr,value);
  const svg=cardSVG(title),png=await sharp(Buffer.from(svg)).png({palette:true,colours:256,dither:0,compressionLevel:9}).toBuffer();
  const out=path.join(root,imagePath.slice(1)),source=out.replace(/\.png$/i,'.svg');
  if(verify){
   assert.equal(before,after,rel+' social metadata drift');
   assert.equal(fs.readFileSync(source,'utf8'),svg,rel+' social SVG drift');
   assert.deepEqual(fs.readFileSync(out),png,rel+' social PNG drift');
  }else{
   fs.mkdirSync(path.dirname(out),{recursive:true});
   fs.writeFileSync(file,after);
   fs.writeFileSync(source,svg);
   fs.writeFileSync(out,png);
  }
  const info=await sharp(png).metadata();
  assert.equal(info.width,1200);assert.equal(info.height,630);
  assert.ok(png.length<250000,'social card unexpectedly heavy '+route);
  count++;
 }
 console.log(verify?'PASS validated':'GENERATED',count,'page-specific social previews');
}
run().catch(e=>{console.error(e.stack||e);process.exitCode=1});
