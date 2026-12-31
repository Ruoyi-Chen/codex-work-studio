import * as THREE from 'three'
import {dimensions} from './path.js'

// All of the blocks in each stationary layer share one mesh.
export function makeRoom(side=1) {
  const root = new THREE.Group()
  root.name = 'Studio'
  root.scale.x=side
  const geometry = new THREE.BoxGeometry()
  const matte = new THREE.MeshLambertMaterial()
  const luminous = new THREE.MeshBasicMaterial()
  function batch(name, material = matte, casts = true, parent = root) {
    const data = []
    const put = (x, y, z, w, h, d, color) => data.push([x, y, z, w, h, d, color])
    put.finish = () => {
      const mesh = new THREE.InstancedMesh(geometry, material, data.length)
      const matrix = new THREE.Matrix4()
      const tint = new THREE.Color()
      data.forEach(([x, y, z, w, h, d, c], i) => {
        mesh.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z))
        mesh.setColorAt(i, tint.set(c))
      })
      mesh.name = name
      mesh.castShadow = casts
      mesh.receiveShadow = material === matte
      mesh.computeBoundingSphere()
      parent.add(mesh)
      data.length = 0
      return mesh
    }
    return put
  }

  let seed = 417
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = colors => colors[Math.floor(random() * colors.length)]
  const ink = 0x254258, dark = 0x1c3448, steel = 0x457384, teal = side>0?0x79669e:0x41928d
  const sage = side>0?0xb1a0ce:0x85bab0, lightSage = side>0?0xefe1ff:0xb9dacf, cream = 0xffedca, ivory = 0xfff8e5
  const wood = 0xd98f55, oak = 0xf0b573, maple = 0xffd392, walnut = 0x8c553b
  const red = 0xd65f45, orange = 0xff9164, honey = 0xffbc46
  const base = batch('Platform and planks', matte, false)
  const wall = batch('Wall and trim', matte, false)
  const put = batch('Cabinets and plants')
  const glow = batch('Window view and lights', luminous, false)
  // Foundation with a stepped profile, inset brass trim and oak nosing.
  base(-.10, -.695, -.10, 20.12, .17, 13.72, dark)
  base(-.10, -.48, -.10, 20.37, .30, 13.98, ink)
  base(-.10, -.35, -.10, 20.39, .055, 14.0, steel)
  base(-.10, -.238, -.10, 20.46, .17, 14.03, walnut)
  base(-.10, -.152, -.10, 20.44, .106, 14.01, oak)
  base(-.1, -.085, -.1, 20.25, .095, 13.85, 0xc48958)
  for (const x of [-9.57, -5.1, -.1, 4.9, 9.37]) {
    base(x, -.49, 6.902, .38, .29, .047, steel)
    base(x, -.49, 6.931, .125, .12, .026, honey)
  }
  for (const z of [-6.40, -.1, 6.2]) {
    base(10.095, -.49, z, .05, .29, .38, steel)
    base(10.124, -.49, z, .025, .12, .125, honey)
  }
  const boards = [0xf6ca8b, 0xf7d098, 0xf4c78c, 0xf6cd95, 0xf6ce91, 0xf3c589, 0xf5cc90]
  for (let i = 0; i < 25; i++) {
    const d = 13.6 / 25
    const z = -6.8 + (i + .5) * d
    let x = -10
    while (x < 9.999) {
      let w = x === -10 ? .96 + (i * 1.5) % 2.7 : 2.9 + random() * 1.75
      if (x + w > 9.32) w = 10 - x
      base(x + w / 2, -.029, z, w - .018, .058, d - .014, pick(boards))
      base(x + w / 2, -.003, z + d / 2 - .026, w - .032, .009, .025, 0xffda9d)
      for (let k = 0; k < 3; k++) {
        const span = (.055 + .21 * random()) * w
        base(x + span / 2 + (w - span) * random(), -.003, z + (random() - .5) * .34,
          span, .01, .034 + random() * .024, pick([0xfbd49c, 0xfbd79e, 0xedba7f, 0xf3c486]))
      }
      x += w
    }
  }
  base(0, -.03, 6.785, 20.19, .068, .135, 0xe4a260)
  base(10.009, -.03, -.1, .16, .068, 13.72, 0xe4a260)
  base(-.06, .003, -6.445, 20, .017, .54, 0xd99d63)
  base(-9.69, .003, -1.84, .6, .022, 9.24, 0xd99d63)

  // Plaster walls, low wainscoting and an open front for the cutaway camera.
  wall(0, 2.72, -6.90, 20.3, 5.48, .33, cream)
  for (const [z,d] of [[-1.99,9.95]]) {
    wall(-dimensions.wall, 2.72, z, .33, 5.48, d, cream)
    wall(-9.898, .595, z, .10, 1.17, d, sage)
    wall(-9.84, .128, z, .16, .25, d, ink)
    wall(-9.835, 1.17, z, .20, .11, d, oak)
  }

  wall(.04, .59, -6.68, 20.18, 1.17, .15, sage)
  for (let i = 0; i < 23; i++) {
    wall(-9.6 + i * .88, .65, -6.57, .044, .93, .096, lightSage)
  }
  wall(0, .12, -6.58, 20.13, .24, .21, ink)
  wall(0, 1.18, -6.56, 20.1, .105, .25, oak)
  for (const [y,h,w,c] of [[5.29,.12,.44,wood],[5.43,.19,.46,ink],[5.59,.14,.53,steel],[5.70,.092,.435,lightSage]]) {
    wall(-.05,y,-6.92,20.44,h,w,c)
    wall(-dimensions.wall,y,-2.04,w,h,10.02,c)
  }
  for (const [x,z] of [[-dimensions.wall,-6.78],[-dimensions.wall,2.91],[9.94,-6.81]]) {
    wall(x, 2.708, z, .45, 5.416, .47, ink)
    wall(x + .015, 2.7, z + .02, .46, 5.07, .477, steel)
    wall(x, 5.14, z, .55, .24, .58, ink)
    wall(x, 5.02, z, .51, .086, .55, oak)
    wall(x, .253, z, .54, .504, .565, ink)
    wall(x, .51, z, .5, .08, .56, oak)
  }

  // A hand-built pixel skyline sits inside the frame. The view is unlit
  // so the sky stays bright even when the interior light changes.
  const vista = (x,y,w,h,c,layer=0) => glow(x,y,-6.686 + layer * .013,w,h,.012,c)
  const skyline = [0xdaf4ed,0x8adcf4,0x54b8ed].map(c=>new THREE.Color(c))
  for (let i=0; i<32; i++) {
    const u=i/31, j=u>.5 ? 1 : 0
    vista(0,1.32+(i+.5)*.118,12.49,.119,skyline[j].clone().lerp(skyline[j+1],2*u-j).getHex())
  }
  function cloud(x,y,s) {
    for (const [dx,dy,w,h] of [[0,0,17,1],[-1,1,12,1],[-2,2.5,8,2],[-3,4,4,1],[3,2,3,1]]) {
      vista(x+dx*s,y+dy*s,w*s,h*s,dy===0 ? 0xd6f3ff : 0xfffcec, 1)
    }
  }
  cloud(-4.7,3.93,.148)
  cloud(-1.78,3.34,.083)
  cloud(.96,3.946,.101)
  cloud(3.62,3.12,.094)
  for (let i=-4;i<=4;i++) {
    const w=[9,9,7,7,3][Math.abs(i)]
    vista(4.94,3.686+i*.094,w*.094,.096,0xffefad,2)
  }
  for(let i=0;i<58;i++) {
    const x=-6.18 + i*.216
    const h=1.42+.31*Math.sin(x*1.34)+.155*Math.cos(x*3.1)+random()*.14
    vista(x,1.3+h/2,.22,h,0x9ad2de,3)
  }
  for (let i=0;i<26;i++) {
    const x=-6.01 + i*.48
    const h=.49+1.04*random()
    vista(x,1.26+h/2,.49,h,pick([0x91bed6,0x84b4ce,0x9fcadf]),4)
    if(random()<.38) vista(x+.06,1.23+h,.22,.22,0x91bdd7,5)
  }
  const city = [
    [-5.97,.64,2.68],[-5.37,.57,1.96],[-4.64,.94,2.22],[-3.82,.77,2.57],
    [-3.2,.47,3.09],[-2.42,.75,1.87],[-1.8,.64,2.49],[-.68,.78,1.99],
    [.27,.57,2.36],[.87,.61,2.11],[1.65,.79,3.22],[2.46,.86,2.33],
    [3.5,.81,1.97],[4.23,.69,2.55],[5.23,.77,2.09],[5.88,.72,2.91]
  ]
  for(const [x,w,y] of city){
    const h=y-1.3
    const c=pick([0x6996b9,0x70a7c2,0x84bdd5,0x578cac])
    vista(x,1.3+h/2,w,h,c,6)
    vista(x-w*.375,1.3+h/2,w*.25,h,0x91c9dc,7)
    vista(x,y,w+.045,.075,0xc0e4e9,8)
    if(h>1.45) {
      vista(x,y+.111,w*.53,.16,c,7)
      vista(x,y+.28,.042,.23,c,8)
    }
    for (let u=x-w*.2;u<x+w*.42;u+=.164) {
      for (let v=y-.19;v>1.4;v-=.21) {
        if(random()>.23) vista(u,v,.082,.104,pick([0xbce6ef,0xffe8ab,0x9dcedf]),8)
      }
    }
  }
  // Frames, sill, rolled shades, pull cords.
  for (const y of [1.38,5.015]) wall(0,y,-6.405,12.64,.2,.32,ink)
  for (const x of [-6.19,-3.05,0,3.05,6.19]) {
    wall(x,3.18,-6.424,Math.abs(x)>6?.23:.13,3.63,.315,ink)
    wall(x-.04,3.18,-6.252,.045,3.49,.04,steel)
  }
  wall(0,4.66,-6.406,12.4,.083,.28,steel)
  wall(0,1.264,-6.28,12.95,.123,.85,wood)
  wall(0,1.37,-6.28,12.98,.122,.9,maple)
  wall(0,5.06,-6.344,12.95,.22,.51,wood)
  wall(0,5.15,-6.32,13.08,.128,.54,maple)
  for (const x of [-4.6,-1.52,1.52,4.6]) {
    const n=Math.abs(x)>3 ? 3 : 1
    for(let j=0;j<n;j++) {
      wall(x,4.906-.115*j,-6.19,3.02,.091,.21,j===n-1?0xe3a760:cream)
    }
  }
  wall(6.006,4.23,-6.158,.036,1.32,.043,walnut)
  wall(6.006,3.534,-6.16,.097,.18,.09,honey)

  function plant(x,y,z,s,pot=orange,kind='ivy') {
    const p=(a,b,c,w,h,d,col) => put(x+a*s,y+b*s,z+c*s,w*s,h*s,d*s,col)
    if(y<.03) {
      base(x,.007,z,.924*s,.004,.924*s,0xedb979)
      base(x,.009,z,.841*s,.006,.841*s,0xda985d)
    }
    p(0,.046,0,.71,.092,.71,walnut)
    p(0,.22,0,.75,.29,.75,pot)
    p(0,.41,0,.858,.22,.858,pot)
    p(0,.555,0,.924,.108,.924,pot===ivory?cream:oak)
    p(0,.619,0,.78,.04,.78,walnut)
    const foliage = [0x286b57,0x3c8b60,0x60a944,0x8ad354,0x1c7768,0x6dc077]
    if (kind==='daisies') {
      for(const [dx,dy,dz,col] of [[-.31,1.52,-.06,ivory],[.05,1.81,-.15,honey],[.32,1.29,.1,ivory]]) {
        p(dx,(dy+.62)/2,dz,.066,dy-.62,.071,foliage[0])
        p(dx+.078,dy-.47,dz,.229,.124,.184,foliage[2])
        p(dx-.127,dy-.375,dz,.189,.135,.161,foliage[3])
        p(dx,dy,dz,.428,.158,.127,col)
        p(dx,dy,dz,.154,.435,.13,col)
        p(dx,dy,dz+.091,.157,.165,.073,col===ivory?honey:red)
      }
      return
    }
    if (kind==='snake') {
      for(let i=0;i<7;i++) {
        const a=Math.PI*.79*i
        const u=.34*Math.cos(a),v=.263*Math.sin(a)
        const h=2.042+Math.cos(i*1.471)*.486
        p(u,(h+.6)/2,v,.226,h-.6,.171,foliage[i%2?1:4])
        p(u,h+.057,v,.132,.117,.11,foliage[2])
        p(u+.09,(h+.6)/2,v+.09,.063,h-.6,.044,foliage[3])
        for(let j=.78;j<h-.086;j+=.26) p(u-.041,j,v+.086,.137,.057,.033,foliage[5])
      }
      return
    }
    for (let i=0;i<9;i++) {
      const a=i*Math.PI*.728
      const u=Math.cos(a),v=Math.sin(a)
      const h=1.94-i*.114+random()*.19
      const r=.15+i*.063
      p(u*r*.27,(h+.5)/2,v*r*.27,.078,h-.5,.078,foliage[0])
      p(u*r*.45,h-.18,v*r*.45,.24,.48,.23,foliage[1])
      p(u*r*.74,h+.017,v*r*.74,.34,.25,.32,foliage[i%2?2:4])
      p(u*r,h+(i<4?.19:-.07),v*r,.214,.29,.22,foliage[i%2?3:5])
    }
  }
  function books(x,y,z,n,scale=1) {
    const bindings = [steel,teal,red,honey,lightSage,ink,orange,0x71889b]
    for(let i=0;i<n;i++) {
      const w=(.117+random()*.11)*scale
      const h=(.49+random()*.283)*scale
      const d=.441*scale
      put(x+w/2,y+h/2,z,w-.012,h,d,pick(bindings))
      put(x+w/2,y+h*.76,z+d/2,w*.77,.045*scale,.02,cream)
      if(i%2===0) put(x+w/2,y+h*.2,z+d/2,w*.77,.031*scale,.02,maple)
      x += w
    }
  }
  // Bookshelf and local-time wall clock.
  put(-8.08,1.46,-6.168,3.17,2.75,.76,walnut)
  for (const y of [.179,1.087,2.02,2.94]) {
    put(-8.08,y,-6.034,3.36,.138,1.024,oak)
    put(-8.08,y+.055,-5.519,3.33,.031,.02,maple)
  }
  for(const x of [-9.635,-8.075,-6.53]) put(x,1.50,-5.785,.162,2.78,.477,wood)
  for(const x of [-8.83,-7.31]) {
    put(x,.62,-5.628,1.349,.725,.135,0xe9a866)
    put(x,.781,-5.527,.383,.089,.083,ink)
  }
  books(-9.44,2.095,-5.824,7,.982)
  books(-7.75,1.16,-5.824,6)
  for(const [x,y] of [[-8.87,1.16],[-7.314,2.099]]) {
    put(x,y+.305,-5.88,1.19,.61,.58,lightSage)
    put(x,y+.57,-5.868,1.253,.136,.63,teal)
    put(x,y+.32,-5.569,.474,.185,.07,cream)
    put(x,y+.324,-5.522,.284,.075,.02,ink)
  }
  plant(-9.201,3.011,-6.035,.65,ivory,'daisies')
  books(-7.526,3.011,-5.982,5,.849)
  const clockX = -8.08, clockY = 4.243
  function disk(r,z,c) {
    for(let i=-6;i<=6;i++) {
      const w=[13,13,13,11,11,9,5][Math.abs(i)]
      put(clockX,clockY+i*r,z,w*r,r+.002,.106,c)
    }
  }
  disk(.122,-6.572,ink)
  disk(.102,-6.5,ivory)
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6
    put(clockX+Math.sin(a)*.54,clockY+Math.cos(a)*.54,-6.441,i%3?.065:.088,.088,.021,ink)
  }
  put(clockX,clockY,-6.286,.154,.154,.065,red)
  function clockHand(length,width,z) {
    const pivot=new THREE.Group()
    pivot.position.set(clockX,clockY,z)
    root.add(pivot)
    const hand=batch('Clock hand',matte,false,pivot)
    hand(0,length*.42,0,width,length,.026,ink)
    hand.finish()
    return pivot
  }
  const minuteHand=clockHand(.50,.067,-6.369)
  const hourHand=clockHand(.347,.116,-6.412)

  // Coffee bar and a small framed landscape.
  for (const x of [6.754,9.37]) put(x,.19,-5.89,.174,.34,.68,ink)
  put(8.076,.731,-5.986,3.111,1.04,.962,ink)
  for(const x of [7.33,8.821]) {
    put(x,.73,-5.519,1.419,.90,.11,teal)
    put(x,.98,-5.432,.49,.072,.083,honey)
  }
  put(8.076,1.31,-5.989,3.25,.161,1.138,oak)
  put(8.076,1.401,-5.987,3.25,.046,1.14,maple)
  const cx = 8.586
  put(cx,1.48,-6.01,1.294,.114,.83,ink)
  put(cx,1.96,-6.165,1.294,.867,.53,red)
  put(cx,2.367,-6.036,1.32,.429,.89,orange)
  put(cx,2.364,-5.57,1.129,.281,.054,ink)
  put(cx-.233,2.365,-5.536,.421,.142,.056,lightSage)
  put(cx+.214,2.365,-5.533,.122,.126,.056,red)
  put(cx+.414,2.365,-5.533,.122,.126,.056,honey)
  put(cx,2.10,-5.736,.597,.142,.274,steel)
  put(cx,1.547,-5.712,1.082,.041,.245,steel)
  put(cx,1.733,-5.734,.35,.32,.318,ivory)
  put(cx+.209,1.742,-5.747,.093,.168,.096,ivory)
  put(cx,1.896,-5.736,.25,.013,.248,walnut)
  plant(7.161,1.424,-5.961,.592,ivory,'snake')
  wall(8.061,3.955,-6.587,2.535,1.963,.224,walnut)
  wall(8.061,3.955,-6.451,2.401,1.834,.087,ivory)
  wall(8.061,3.955,-6.388,2.122,1.553,.06,0xffcf86)
  wall(8.465,4.194,-6.341,.59,.384,.065,red)
  wall(8.465,4.194,-6.339,.391,.59,.063,red)
  for(let i=0;i<21;i++) {
    const u=i/20
    const h1=.387+.63*(1-Math.min(Math.abs(u-.32)*2,1))+.053*random()
    const h2=.282+.419*Math.max(0,1-Math.abs(u-.792)*2.11)
    wall(7.058+.1*i,3.176+h1/2,-6.278,.101,h1,.064,sage)
    wall(7.058+.1*i,3.176+h2/2,-6.226,.101,h2,.056,ink)
  }
  plant(-5.51,1.43,-6.205,.57,red,'snake')
  plant(5.47,1.43,-6.224,.692,orange)
  plant(4.849,1.43,-6.075,.372,ivory,'daisies')

  // Side wall organizer, calendar, lights and tall greenery.
  wall(-9.811,3.193,-3.312,.21,2.614,4.932,wood)
  wall(-9.676,3.193,-3.312,.092,2.38,4.698,0xe8ac73)
  for(let i=0;i<6;i++) {
    const z=-5.11+(i%3)*1.354+random()*.22
    const y=2.583+Math.floor(i/3)*1.007+random()*.154
    const c=[ivory,lightSage,ivory,0xffec97,ivory,0xffb193][i]
    wall(-9.607,y,z,.045,.78,1.02,c)
    wall(-9.572,y+.33,z,.037,.094,.106,red)
    wall(-9.572,y+.136,z,.026,.085,.68,steel)
    wall(-9.572,y-.028,z,.026,.055,.68,walnut)
    wall(-9.572,y-.16,z-.08,.026,.055,.52,walnut)
  }
  wall(-9.819,3.13,1.022,.17,1.666,1.91,walnut)
  wall(-9.713,3.10,1.022,.062,1.468,1.76,ivory)
  wall(-9.666,3.754,1.022,.062,.278,1.76,red)
  for(let i=0;i<5;i++) for(let j=0;j<4;j++) {
    wall(-9.666,2.553+j*.278,.445+i*.287,.056,.157,.19,i===3&&j===2?red:lightSage)
  }
  for(const z of [-3.334,1.06]) {
    wall(-9.535,4.841,z,.70,.147,2.121,ink)
    glow(-9.321,4.734,z,.243,.115,1.786,0xffefae)
  }
  plant(-9.478,.014,-4.932,.661)
  plant(-9.481,.014,.92,.7,ivory,'snake')
  plant(9.504,0,-3.872,.863,orange,'snake')
  plant(9.536,0,-2.962,.55,ivory,'daisies')
  plant(9.55,0,5.76,.823,ivory)
  plant(9.564,0,4.83,.568,orange,'daisies')

  // 门框和通行点共用侧墙的中线。两扇门沿墙滑进各自的夹层。
  const frame=new THREE.Group()
  frame.name='Room doorway'
  frame.position.set(-dimensions.wall,0,dimensions.doorZ)
  root.add(frame)
  const casing=batch('Door frame',matte,false,frame)
  casing(0,.03,0,.64,.07,2.70,steel)
  // 入口前侧的短墙将门套接到地板边缘。
  casing(0,1.92,1.91,.35,3.84,1.24,cream)
  casing(0,.56,1.91,.4,1.12,1.24,sage)
  casing(0,1.16,1.91,.43,.13,1.24,oak)
  casing(0,.12,1.91,.42,.24,1.24,ink)
  casing(0,3.84,1.98,.52,.20,1.17,ink)
  casing(0,4.01,1.98,.56,.14,1.17,maple)
  casing(0,1.93,2.46,.46,3.86,.17,ink)
  casing(0,1.94,2.555,.31,3.69,.052,teal)
  for(const end of [-1,1]){
    casing(0,1.895,end*1.383,.57,3.79,.30,ink)
    for(const face of [-1,1]){
      casing(face*.30,1.845,end*1.383,.054,3.60,.183,teal)
      casing(face*.30,3.39,end*1.383,.09,.145,.245,honey)
    }
    casing(0,.165,end*1.383,.66,.33,.345,ink)
  }
  casing(0,3.78,0,.697,.355,3.19,ink)
  casing(0,4.002,0,.735,.13,3.24,oak)
  casing(0,4.091,0,.578,.081,2.70,teal)
  casing(0,4.16,0,.445,.112,1.58,ink)
  const indicator = new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:0xffc456}))
  indicator.scale.set(.257,.075,1.31)
  indicator.position.set(0,4.235,0)
  frame.add(indicator)
  for(const face of [-1,1]){
    casing(face*.256,1.554,-1.92,.205,.63,.42,ink)
    casing(face*.367,1.676,-1.92,.054,.21,.267,0x9fe6c8)
  }
  casing.finish()
  const doorLeaves=[-1,1].map(end=>{
    const group=new THREE.Group()
    group.name='Sliding door'
    frame.add(group)
    const panel=batch('Door panel',matte,false,group)
    panel(0,1.827,0,.114,3.554,1.246,teal)
    for(const face of [-1,1]){
      panel(face*.065,1.81,0,.026,3.23,1.108,sage)
      panel(face*.085,2.38,0,.026,1.681,.925,ink)
      panel(face*.102,2.38,0,.016,1.462,.742,0x8edaea)
      panel(face*.113,2.82,0,.012,.224,.745,0xc3efec)
      panel(face*.113,2.575,0,.012,.085,.745,0xc3efec)
      panel(face*.088,.82,0,.041,.961,1.053,teal)
      panel(face*.111,.819,0,.024,.782,.858,steel)
      panel(face*.124,1.33,-end*.504,.052,.55,.089,honey)
    }
    panel(0,1.822,-end*.585,.19,3.56,.078,ink)
    panel.finish()
    return group
  })
  // Narrow welcome mat with a woven border and an inward-pointing motif.
  base(-9.06,.018,4.3,1.423,.032,2.719,ink)
  base(-9.06,.036,4.3,1.249,.012,2.545,teal)
  for(const z of [3.19,5.41]) base(-9.06,.043,z,1.23,.009,.059,lightSage)
  for(let i=-2;i<=2;i++) base(-8.852-.134*Math.abs(i),.045,4.3+.13*i,.217,.011,.144,ivory)
  base.finish()
  wall.finish()
  put.finish()
  glow.finish()

  let lastMinute=-1
  function update(t,open=0) {
    const travel=THREE.MathUtils.clamp(open,0,1)
    for(const [i,leaf] of doorLeaves.entries())leaf.position.z=(i?1:-1)*(.624+1.244*travel)
    indicator.material.color.setHex(travel>.04?0x64ffb0:0xffc456)
    const minute=Math.floor(Date.now()/60000)
    if(minute!==lastMinute) {
      lastMinute=minute
      const now=new Date()
      minuteHand.rotation.z=-side*now.getMinutes()*Math.PI/30
      hourHand.rotation.z=-side*(now.getHours()%12+now.getMinutes()/60)*Math.PI/6
    }
  }
  update(0,0)
  return {root,update}
}
