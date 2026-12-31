import assert from 'node:assert/strict'
import {grouping,assignGroups,arrange,serialize} from '../src/groups.js'
const g=grouping(), jobs=['视频剪辑','拓竹切片','修复 github 问题','周末计划','Bambu 设备','API 开发','playtime','3D 打印','小红书选题','拍摄 3D 打印视频','appetite'].map((title,i)=>({id:'t'+i,title}))
assignGroups(jobs,g)
assert.deepEqual(jobs.map(t=>t.group),['video','print','dev','general','print','dev','general','print','video','video','general'])
g.categories.push({id:'toy',name:'模型玩具',words:'拓竹, 玩具'})
g.manual.set('t2','video')
const restored=grouping(JSON.parse(JSON.stringify(serialize(g))))
assignGroups(jobs,restored)
assert.equal(jobs[1].group,'toy')
assert.equal(jobs[2].group,'video')
const batch=Array.from({length:14},(_,i)=>({title:'剪辑素材',id:'batch-'+i}))
const all=[...batch,...jobs]
assignGroups(all,restored)
const {rooms,seats}=arrange(all,restored)
assert.deepEqual(rooms.filter(r=>r.group==='video').map(r=>r.n),[6,6,6])
assert.equal(new Set(seats.map(t=>t.id)).size,all.length)
for(const r of rooms){
  const local=seats.filter(s=>s.roomKey===r.key)
  assert.ok(local.every(t=>t.group===r.group&&t.roomName===r.name))
  assert.equal(local.length,r.n)
}
assert.deepEqual(arrange([],g),{rooms:[],seats:[]})
console.log('Automatic classification, custom rules, overrides and dedicated rooms passed.')
