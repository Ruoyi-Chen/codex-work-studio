// 使用虚构数据检查桌宠排版和原生窗口转发的点击坐标。
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {readFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'

const src=fileURLToPath(new URL('../src',import.meta.url))
const css=await Promise.all(['style.css','pet-extra.css'].map(file=>readFile(src+'/'+file,'utf8')))
const code=await build({stdin:{contents:`
  import {petList} from './pet.js'
  import {samples} from './demo.js'
  const stage=window.stage={mini:true,asPip:false,team(){}}
  const lamp=()=>Object.assign(document.createElement('i'),{className:'lamp'})
  window.staff=samples().slice(0,4).map((t,i)=>({...t,roomName:['运营','游戏设计','产品体验','美术设计工作间 2'][i],nickname:['Milo','Luna','Finn','很长的名字很长的名字'][i]}))
  window.calls=[]
  const options={stage,lamp,launch:id=>calls.push(['launch',id]),age:()=>'15 分钟前',send(){}}
  window.pet=petList({...options,visit:id=>calls.push(['visit',id]),openThread:id=>calls.push(['codex',id])})
  window.preview=()=>petList(options)
  pet.update(staff,'test0','',true)
`,resolveDir:src},bundle:true,write:false})
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
try{
  const page=await browser.newPage({deviceScaleFactor:2})
  await page.setContent('<body class="mini"><div id="pet"><div id="petRows"></div><div id="petFoot"><button id="petHome">工作室</button><div id="petPages"><button id="petPrev"></button><span id="petPage"></span><button id="petNext"></button></div></div></div></body>')
  await page.addStyleTag({content:css.join('\n')})
  await page.addScriptTag({content:code.outputFiles[0].text})
  const tap=(x,y)=>page.evaluate(([x,y])=>pet.tap(x,y),[x,y])
  const checkCalls=async expected=>assert.deepEqual(await page.evaluate(()=>calls.splice(0)),expected)
  for(const width of [244,300]){
    await page.setViewportSize({width,height:322})
    assert.deepEqual(await page.locator('.petBrief').allTextContents(),['请确认要用「App 体验」还是「官网反馈」','浇水动画','正在检查手机横屏下的按钮位置','已按尺寸整理好图标和页面预览'])
    assert.equal(await page.locator('.petRoom').first().isVisible(),width===300)
    assert.equal(await page.locator('.petTag').evaluateAll(tags=>tags.every(tag=>tag.scrollHeight<=tag.clientHeight&&tag.scrollWidth<=tag.clientWidth)),true)
    assert.equal(await page.locator('.petStatus').evaluateAll(tags=>tags.every(tag=>tag.scrollWidth<=tag.clientWidth)),true)
    assert.match(await page.locator('.petRow').first().getAttribute('aria-label'),/运营.*待协助[\s\S]*官网反馈/)
    assert.equal(await page.locator('.petRow button.petAvatar').count(),4)
    assert.equal(await page.locator('.petRow button.petTag').count(),4)
    assert.match(await page.locator('.petAvatar').first().getAttribute('aria-label'),/Milo.*工作间动画/)
    assert.match(await page.locator('.petTag').first().getAttribute('aria-label'),/Codex.*原会话/)
    await tap(39,182)
    await tap(118,182)
    await tap(width-12,195)
    await tap(40,35)
    await tap(102,16)
    await checkCalls([['visit','test2'],['codex','test2'],['codex','test2'],['visit','test0'],['codex','test0']])
    await tap(125,69)
    await tap(-1,15)
    await tap(width,35)
    await tap(39,322)
    await checkCalls([])
    if(process.env.SHOTS)await page.screenshot({path:'tests/brief-'+width+'.png',omitBackground:true})
  }
  await page.evaluate(()=>{
    staff[0].detail='请确认使用最新的表格。'
    staff[0].roomName='工单'
    pet.update(staff,'test0','',true)
  })
  assert.equal(await page.locator('.petBrief').first().textContent(),'请确认使用最新的表格')
  assert.equal(await page.locator('.petRoom').first().textContent(),'工单')
  await page.evaluate(()=>{
    const more=staff.slice(0,3).map((t,i)=>({...t,id:'page2-'+i}))
    pet.update([...staff,...more],'test0','',true)
  })
  await page.locator('#petNext').click()
  await page.setViewportSize({width:300,height:252})
  await tap(41,105)
  await tap(107,105)
  await page.locator('.petAvatar').last().click()
  await page.locator('.petBrief').last().click()
  await checkCalls([['visit','page2-1'],['codex','page2-1'],['visit','page2-2'],['codex','page2-2']])
  await page.locator('#petHome').click()
  await checkCalls([['launch','office']])
  await page.setViewportSize({width:300,height:112})
  await page.evaluate(()=>pet.update([],'','',true))
  await tap(140,37)
  await checkCalls([['launch','office']])
  await page.evaluate(()=>{stage.asPip=true;pet.paint()})
  await tap(75,32)
  await checkCalls([['launch','']])
  await page.evaluate(()=>{stage.asPip=false;window.pet=preview();pet.update(staff.slice(0,1),'test0','',true)})
  await tap(41,35)
  await tap(140,35)
  await checkCalls([['launch','test0'],['launch','test0']])
  console.log('Pet summaries, avatar and conversation targets, paging, empty space, solo and preview passed at 244 and 300 px.')
}finally{await browser.close()}
