// 名字按会话保存。开除、重新聘用、调换工位都保留原名。
const pool=(`Milo Luna Finn Zoe Kai Ruby Theo Ivy Leo Maya Max Nora Toby Iris Arlo Nova
Liam June Noah Lily Ezra Nia Otto Skye Jade Ollie Remy Kira Sage Nico Bea Lila
Hugo Ella Yuki Evan Emma Owen Mia Rory Joy Ben Mia Mae Alex Rose Cleo Gray Will
Ollie Luke Eden Dean Coco Nina Luca Rin Theo Lex Lucy Quinn Tom Jo June Eden Liv
Juno Mina Pike Aya Zane Beau Jules Rain Anna Alan Ellie Rina Yuri Mona Cam Lara
Troy Amy Troy Ken Ellis Nico Noel Tom Jack Faye Aki Mira Niko Ian Asha Cody Eve
Naomi Ray Rio Jude Milo Leon Hana Gail Elio Ryan Evie Blake Cole Tess Sid Sol
Zack Tia Dawn Hope Hank Lily Sia Hana Jax Hugo Ron Belle Izzy Eli Aura Ash Tara
Ava Troy Sean Leah Edie Eve Ace Dani Lois Rory Hugo Lena Sean Kate Stan Miko Lumi`).split(/\s+/)
const given=[...new Set(pool)]
const suffix='ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const key=s=>s.normalize('NFKC').trim().toLowerCase()
export function directory(save){
  const names=new Map(),owners=new Map([['pip','@boss'],['老板','@boss'],['codex','@studio']])
  let cursor=0
  function store(id,name){
    if(names.has(id))owners.delete(key(names.get(id)))
    names.set(id,name)
    owners.set(key(name),id)
  }
  function load(data){
    for(const [id,name] of Object.entries(data||{})){
      if(!id||names.has(id)||typeof name!=='string'||!name.trim()||owners.has(key(name)))continue
      store(id,name)
    }
  }
  function next(){
    let name
    do{
      let n=Math.floor(cursor/given.length),family=''
      while(n>0){n--;family=suffix[n%26]+family;n=Math.floor(n/26)}
      name=given[cursor++%given.length]+(family?' '+family:'')
    }while(owners.has(key(name)))
    return name
  }
  function assign(threads){
    const changes=[]
    for(const t of threads){
      if(t.included&&!names.has(t.id)){
        store(t.id,next())
        changes.push([t.id,names.get(t.id)])
      }
      t.nickname=names.get(t.id)||''
    }
    if(changes.length)save(Object.fromEntries(changes))
  }
  function rename(id,value){
    const name=value.normalize('NFKC').trim().replace(/\s+/g,' ')
    if(!names.has(id))return '该员工已不在名单中。'
    if(!name||[...name].length>12||!/[\p{Letter}\p{Number}]/u.test(name)||/[\p{C}]/u.test(name))return '请输入 1 至 12 个字符，至少包含一个字母、汉字或数字。'
    const taken=owners.get(key(name))
    if(taken&&taken!==id)return '这个名字已经有人用了，换一个吧。'
    store(id,name)
    save({[id]:name})
    return ''
  }
  return {load,assign,rename}
}
