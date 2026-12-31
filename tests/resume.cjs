// Use the real front-end with synthetic data and a mock native message bridge.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
;(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args:['--enable-unsafe-swiftshader','--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1270,height:800}})
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    await page.addInitScript(()=>{
      window.requestAnimationFrame=()=>0
      window.bridgeLog=[]
      window.webkit={messageHandlers:{studio:{postMessage(m){bridgeLog.push(m)}}}}
    })
    const url=pathToFileURL(path.resolve(process.argv[2]||'dist/Codex 工作室.app/Contents/Resources/index.html')).href
    const titles=['剪辑短片','拓竹打印机','安装软件','周末安排']
    const threads=titles.map((title,i)=>({id:'task'+i,title,request:'整理本周任务',detail:'正在整理文件',updated:Date.now()/1000-i,
      status:'working',turns:2,actions:3}))
    const payload=data=>page.evaluate(p=>studio.receive(p),{threads,...data})
    const last=key=>page.evaluate(key=>bridgeLog.filter(m=>m.action===key).at(-1)?.value,key)
    const click=sel=>page.evaluate(s=>document.querySelector(s).click(),sel)
    const state=()=>page.evaluate(()=>studio.state)
    const saved=async()=>{await page.evaluate(()=>studio.mini(true));return last('viewState')}
    const reopen=target=>page.evaluate(target=>studio.mini(false,false,target),target)
    await page.goto(url)
    await payload()
    await click('#roomLinks button:nth-child(2)')
    await click('#in')
    const first=await saved()
    assert.equal(first.scene.view,'print-1')
    assert.equal(first.scene.scale,1.2)
    await reopen('office')
    assert.equal((await state()).roomFocus,1)
    assert.deepEqual(await saved(),first)
    await reopen('task2')
    assert.equal((await state()).focus,2)
    await click('#expandChat')
    await click('#planButton')
    await page.locator('#draft').fill('这份内容只保留在内存')
    const current=await saved()
    assert.ok(current.large&&current.plan&&current.id==='task2')
    assert.ok(!JSON.stringify(current).includes('这份内容'))
    await reopen('office')
    assert.equal(await page.locator('#draft').inputValue(),'这份内容只保留在内存')
    assert.equal((await state()).focus,2)
    await page.reload()
    await payload({viewState:current})
    assert.equal((await state()).focus,2)
    assert.ok((await state()).entry>2.5)
    assert.equal(await page.locator('#draft').inputValue(),'')
    assert.equal(await page.locator('#panel.large').count(),1)
    assert.equal(await page.locator('#progress').isVisible(),true)
    assert.equal(await last('conversation'),'task2')
    assert.equal(await last('message'),undefined)
    await page.reload()
    await payload({threads:threads.slice(0,2),viewState:current})
    assert.ok(!(await state()).selected&&(await state()).entry>2.5)
    assert.equal(await last('conversation'),undefined)
    assert.deepEqual(errors,[])
    console.log('Native bridge simulation passed: room, zoom, manual minimize, direct visit, cold resume, missing seat and draft privacy.')
  }finally{await browser.close()}
})()
