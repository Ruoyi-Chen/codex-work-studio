// 只在浏览器中使用虚构数据，检查桌宠在不同宽度下的文字和原有点击区域。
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
  const stage={mini:true,asPip:false,team(){}}
  const lamp=()=>Object.assign(document.createElement('i'),{className:'lamp'})
  window.staff=samples().slice(0,4).map((t,i)=>({...t,roomName:['运营','游戏设计','产品体验','美术设计工作间 2'][i],nickname:['Milo','Luna','Finn','很长的名字很长的名字'][i]}))
  window.pet=petList({stage,lamp,launch:id=>window.lastTap=id,age:()=>'15 分钟前',send(){}})
  pet.update(staff,'test0','',true)
`,resolveDir:src},bundle:true,write:false})
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
try{
  const page=await browser.newPage({deviceScaleFactor:2})
  await page.setContent('<body class="mini"><div id="pet"><div id="petRows"></div><div id="petFoot"><button id="petHome">工作室</button><div id="petPages"><button id="petPrev"></button><span id="petPage"></span><button id="petNext"></button></div></div></div></body>')
  await page.addStyleTag({content:css.join('\n')})
  await page.addScriptTag({content:code.outputFiles[0].text})
  for(const width of [244,300]){
    await page.setViewportSize({width,height:322})
    assert.deepEqual(await page.locator('.petBrief').allTextContents(),['请确认要用「App 体验」还是「官网反馈」','浇水动画','正在检查手机横屏下的按钮位置','已按尺寸整理好图标和页面预览'])
    assert.equal(await page.locator('.petRoom').first().isVisible(),width===300)
    assert.equal(await page.locator('.petTag').evaluateAll(tags=>tags.every(tag=>tag.scrollHeight<=tag.clientHeight&&tag.scrollWidth<=tag.clientWidth)),true)
    assert.equal(await page.locator('.petStatus').evaluateAll(tags=>tags.every(tag=>tag.scrollWidth<=tag.clientWidth)),true)
    assert.match(await page.locator('.petRow').first().getAttribute('aria-label'),/运营.*待协助[\s\S]*官网反馈/)
    await page.evaluate(()=>pet.tap(39,182))
    assert.equal(await page.evaluate(()=>lastTap),'test2')
    if(process.env.SHOTS)await page.screenshot({path:'tests/brief-'+width+'.png',omitBackground:true})
  }
  await page.evaluate(()=>{
    staff[0].detail='请确认使用最新的表格。'
    staff[0].roomName='工单'
    pet.update(staff,'test0','',true)
  })
  assert.equal(await page.locator('.petBrief').first().textContent(),'请确认使用最新的表格')
  assert.equal(await page.locator('.petRoom').first().textContent(),'工单')
  console.log('Pet briefs, grouping, refresh and preserved tap targets passed at 244 and 300 px.')
}finally{await browser.close()}
