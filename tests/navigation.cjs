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
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      window.routes=[]
      window.webkit={messageHandlers:{studio:{postMessage({action,value}){
        if(['open','visit','expand','conversation','seen','message'].includes(action))routes.push([action,value])
      }}}}
    })
    await page.goto(pathToFileURL(path.resolve(process.argv[2]||'dist/Codex 工作室.app/Contents/Resources/index.html')).href)
    const jobs=['短片剪辑','视频字幕','文档整理','安装软件','网站开发','3D 打印','本周安排'].map((title,i)=>({
      title,request:'整理任务',detail:'检查下一步',id:'00000000-0000-7000-8000-00000000000'+i,
      updated:Math.floor(Date.now()/1000)-i*10,status:'working',actions:4,turns:2
    }))
    const refresh=()=>page.evaluate(threads=>studio.receive({threads}),jobs)
    const tap=(x,y)=>page.evaluate(([x,y])=>studio.tapPet(x,y),[x,y])
    const check=async expected=>assert.deepEqual(await page.evaluate(()=>routes.splice(0)),expected)
    const mini=async()=>{
      await page.evaluate(()=>studio.mini(true))
      await page.setViewportSize({width:300,height:322})
    }
    const state=()=>page.evaluate(()=>studio.state)
    await refresh()
    await mini()
    await page.evaluate(()=>studio.pressPet(164,35))
    jobs[3].status='help'
    await refresh()
    await tap(164,35)
    await check([['open',jobs[0].id]])
    await tap(164,35)
    await check([['open',jobs[3].id]])
    jobs[3].status='working'
    await refresh()
    assert.ok((await state()).mini&&!(await state()).selected)
    await page.evaluate(()=>studio.failed())
    assert.equal(await page.locator('#petError').isVisible(),true)
    await page.evaluate(()=>document.getElementById('petError').hidden=true)
    await tap(283,299)
    await page.setViewportSize({width:300,height:252})
    await tap(142,105)
    await check([['open',jobs[5].id]])
    assert.ok((await state()).mini)
    await tap(39,105)
    await check([['visit',jobs[5].id]])
    // Mirror the native visit callback after expansion. No message history should be requested.
    await page.setViewportSize({width:1270,height:800})
    await page.evaluate(id=>studio.mini(false,false,id,true),jobs[5].id)
    await page.waitForSelector('.tag.watching:visible')
    assert.equal((await state()).roomFocus,1)
    assert.ok((await state()).watching&&!(await state()).selected)
    assert.equal(await page.locator('#panel').isHidden(),true)
    assert.equal(await page.locator('.tag.watching span').textContent(),'3D 打印')
    await check([])
    await page.locator('.tag.watching').click()
    await check([['open',jobs[5].id]])
    await page.locator('#boardButton').click()
    await page.locator('.jobOpen').filter({hasText:'网站开发'}).click()
    await check([['open',jobs[4].id]])
    await page.locator('#closeBoard').click()
    await page.locator('#roster').click()
    await page.locator('.row .name').filter({hasText:'网站开发'}).click()
    await check([['open',jobs[4].id]])
    await page.locator('#leave').click()
    // A new urgent task preempts page two. Take the ID from the newly rendered row.
    jobs[6].status='help'
    await refresh()
    await mini()
    await tap(170,35)
    await check([['open',jobs[6].id]])
    assert.ok((await state()).mini&&!(await state()).selected)
    assert.deepEqual(errors,[])
    console.log('Task card, avatar, paging, failed deep link, work badge, board, roster and urgency reorder passed.')
  }finally{await browser.close()}
})()
