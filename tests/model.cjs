const {chromium}=require('playwright-core'),path=require('node:path'),fs=require('node:fs')
require('esbuild').buildSync({entryPoints:['tests/model-entry.js'],bundle:true,outfile:'tests/model-build.js'})
fs.writeFileSync('tests/model.html','<body style="margin:0;background:#fff6ed"><script src="./model-build.js"></script></body>')
;(async()=>{
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:1440,height:760}})
p.on('pageerror',e=>console.log(e.message));p.on('console',m=>console.log(m.text().slice(0,120)))
await p.goto('file://'+path.resolve('tests/model.html'))
await p.screenshot({path:'tests/pip-first.png'})
await p.evaluate(()=>other())
await p.screenshot({path:'tests/pip-back.png'})
await p.evaluate(()=>compare())
await p.screenshot({path:'tests/duo.png',clip:{x:236,y:0,width:968,height:760}})
}finally{await browser.close()}
})()
