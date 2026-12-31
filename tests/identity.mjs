import assert from 'node:assert/strict'
import {person} from '../src/people.js'
import {pip} from '../src/pip.js'

for(const sitting of [false,true]){
  const original=person(2,{standing:!sitting})
  const actor=pip({sitting})
  const motion=sitting?'working':'walking'
  for(let i=0;i<90;i++){
    original.update(i/30,motion,.09)
    actor.update(i/30,motion,.09)
    for(const a of [original,actor])a.root.updateMatrixWorld(true)
    for(const name of ['eyes','smile','portrait','sleeve','leg','hand']){
      const first=original.root.getObjectByName(name),second=actor.root.getObjectByName(name)
      assert.ok(first.matrixWorld.equals(second.matrixWorld),name)
      if(name==='eyes'||name==='smile'){
        assert.deepEqual(first.geometry.attributes.position.array,second.geometry.attributes.position.array)
        assert.deepEqual(first.geometry.attributes.color.array,second.geometry.attributes.color.array)
      }
    }
  }
  assert.notDeepEqual(original.root.getObjectByName('portrait').geometry.attributes.color.array,actor.root.getObjectByName('portrait').geometry.attributes.color.array)
  assert.notDeepEqual(original.root.getObjectByName('jacket').geometry.attributes.color.array,actor.root.getObjectByName('jacket').geometry.attributes.color.array)
}
console.log('Pip and purple worker share the same facial features and typing/walking rig.')
