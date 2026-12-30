// Bundles everything into one file: docs/index.html (works from GitHub Pages or by double-click).
import {build} from 'esbuild';import fs from 'fs';
const r=await build({entryPoints:['src/main.js'],bundle:true,minify:!process.env.DEV,format:'iife',target:'es2022',write:false,legalComments:'none'});
const f=(p,fam,w,s)=>`@font-face{font-family:"${fam}";font-weight:${w};font-style:${s};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync('node_modules/@fontsource/'+p).toString('base64')}) format("woff2")}`;
const fonts=[f('barlow-condensed/files/barlow-condensed-latin-700-italic.woff2','Barlow Condensed',700,'italic'),f('barlow/files/barlow-latin-500-normal.woff2','Barlow',500,'normal'),f('barlow/files/barlow-latin-700-normal.woff2','Barlow','600 700','normal')].join('');
let h=fs.readFileSync('src/index.html','utf8');h=h.replace('/*FONTS*/',()=>fonts).replace('/*WORLD*/',()=>fs.readFileSync('src/world.bin.gz').toString('base64')).replace('/*JS*/',()=>r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'));
fs.mkdirSync('docs',{recursive:true});fs.writeFileSync('docs/index.html',h);fs.writeFileSync('docs/.nojekyll','');console.log('docs/index.html',(h.length/1e6).toFixed(2)+' MB');
