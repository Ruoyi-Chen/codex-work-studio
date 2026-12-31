import * as T from 'three'
import {pip} from '../src/pip.js'
import {person} from '../src/people.js'
let scene=new T.Scene()
let r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
r.setPixelRatio(1)
r.setSize(1440,760)
document.body.append(r.domElement)
const hemi=new T.HemisphereLight(0xfffaff,0xffd5c1,1.94);scene.add(hemi)
const sun=new T.DirectionalLight(0xfff2db,2.1);sun.position.set(-7,18,10);scene.add(sun)
const fill=new T.DirectionalLight(0xb9eaff,.81);fill.position.set(7,8,-8);scene.add(fill)
const cam=new T.OrthographicCamera(-3.36,3.36,3.24,-.31,.1,100)
cam.position.set(0,.75,20);cam.lookAt(0,0,0)
let list=[pip(),pip(),pip()]
for(let i=0;i<3;i++){
  const a=list[i]
  scene.add(a.root);a.root.position.x=(i-1)*2.06;a.root.rotation.y=[0,-.62,.34][i]
  for(let j=0;j<20;j++)a.update((j+1)/30,i===2?'happy':'idle')
}
r.render(scene,cam)
console.log('calls/triangles',r.info.render.calls,r.info.render.triangles)
window.other=()=>{
  for(let i=0;i<3;i++){let a=list[i];a.root.rotation.y=[1.45,Math.PI,-.72][i];for(let j=0;j<30;j++)a.update(1+j/30,i===2?'walking':'idle')}
  r.render(scene,cam)
}

window.compare=()=>{
  list.forEach(a=>a.root.removeFromParent())
  const duo=[person(2,{standing:true}),pip()]
  for(let i=0;i<2;i++){
    const a=duo[i]
    scene.add(a.root);a.root.position.x=(i-.5)*2.08;a.root.rotation.y=-.1
    for(let j=0;j<20;j++)a.update((j+1)/30,'idle')
  }
  r.render(scene,cam)
}
