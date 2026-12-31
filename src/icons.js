const shapes={
 board:'M1 1h14v14H1V1zm2 2v10h10V3H3zm1 1h2v2H4zm3 0h5v2H7zM4 7h2v2H4zm3 0h5v2H7zM4 10h2v2H4zm3 0h5v2H7z',
 volume:'M1 6h3V5h1V4h1V3h1V2h2v12H7v-1H6v-1H5v-1H4v-1H1zm9-1h1v1h1v4h-1v1h-1zm2-3h1v1h1v2h1v6h-1v2h-1v1h-1v-2h1V4h-1z',
 mute:'M1 6h3V5h1V4h1V3h1V2h2v12H7v-1H6v-1H5v-1H4v-1H1zm9-1h2v2h1V5h2v2h-1v2h1v2h-2V9h-1v2h-2V9h1V7h-1z',
 door:'M2 15V1h12v14h-2V3H4v12H2zm3 0V4h6v11H5zm3-6h2V7H8v2z',
 overview:'M1 1h6v2H3v4H1zm8 0h6v6h-2V3H9zM1 9h2v4h4v2H1zm12 0h2v6H9v-2h4zM5 5h6v6H5z',
 team:'M4 1h4v1h1v5H8v1H4V7H3V2h1zm1 2v3h2V3zM2 9h8v1h1v1h1v4H0v-4h1v-1h1zm1 2v2h6v-2zm7-9h3v1h1v4h-1v1h-3V6h2V4h-2zm2 7h2v1h1v1h1v4h-3v-2h1v-2h-2z',
 mini:'M1 2h14v10h-4v1h2v2H3v-2h2v-1H1zm2 2v6h10V4zM5 6h2v2H5zm4 0h2v2H9z',
 left:'M10 2h3v2h-2v2H9v2H7v1h2v2h2v2h2v2h-3v-1H8v-2H6v-2H4V7h2V5h2V3h2z',
 right:'M3 2h3v1h2v2h2v2h2v3h-2v2H8v2H6v1H3v-2h2v-2h2V9h2V8H7V6H5V4H3z',
 minus:'M2 7h12v3H2z',plus:'M2 7h5V2h2v5h5v2H9v5H7V9H2z',
 home:'M7 1h2v2h2v2h2v2h2v2h-2v5H3V9H1V7h2V5h2V3h2zm0 9v3h2v-3z',
 x:'M2 2h3v2h2v2h2V4h2V2h3v3h-2v2h-2v2h2v2h2v3h-3v-2H9v-2H7v2H5v2H2v-3h2V9h2V7H4V5H2z',
 jump:'M3 1h12v12h-2V5h-2v2H9v2H7v2H5v2H3v2H1v-4h2V9h2V7h2V5h2V3H3z',
 search:'M4 1h6v1h2v2h1v6h-2v1h2v1h2v3h-3v-2h-2v-2H9v1H4v-1H2V9H1V4h1V2h2zm0 3v5h5V8h1V4z'
}
export const logo=[
'       dd           ',
'      dffd    dd    ',
'       dd    dffd   ',
'        d   dddd    ',
'   ddddddddddddd    ',
'  deeeeeeeeeeeead   ',
' deffffffffffffead  ',
' deffddddddddffead  ',
' deddnnnnnnnnddead  ',
' dednnnnnnnnnndead  ',
'deddnttnnnttnnddade ',
'deddnttnnnttnnddadd ',
'daddnnnnnnnnnnddadd ',
' ddeddddddddddeadd  ',
'  daeeeeeeeeeeaad   ',
'   ddaaaddaaaddd    ',
'    dddd dddd       '
]
export const colors={d:'#1b3446',a:'#dd7140',e:'#ffac41',f:'#ffed92',t:'#74f9da',n:'#28475c'}
export const pipIcon=[
 '   w        w   ',
 '  wmw      wmw  ',
 '  wmmwwwwwwmmw  ',
 '  hhhhhhhhhhhh  ',
 '  hkkkhhhhhmhh  ',
 '  hhhhhhhhmmmh  ',
 '  hhppphhpppmh  ',
 ' wshpppppppphsw ',
 ' wsrphhpphhprsw ',
 ' msrphhpphhprsm ',
 ' wsrphhpphhprsw ',
 '  rbbppppppbbr  ',
 '  rrppphhppprr  ',
 '  rrpppppppprr  ',
 '    ooowwooo    ',
 '   oowohhowoo   '
]
export const pipColors={h:'#175e73',k:'#42aba9',p:'#ffd1b7',b:'#ff8f86',r:'#26a999',s:'#198b95',w:'#fff',m:'#ffda5a',o:'#ffa638'}
export function icon(key){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox',key==='logo'?'0 0 20 17':'0 0 16 16')
  svg.setAttribute('aria-hidden','true')
  if(key==='logo'||key==='pip'){
    const image=key==='pip'?pipIcon:logo
    const palette=key==='pip'?pipColors:colors
    image.forEach((row,y)=>[...row].forEach((v,x)=>{
      if(palette[v])svg.innerHTML+='<rect x="'+x+'" y="'+y+'" width="1" height="1" fill="'+palette[v]+'"/>'
    }))
  }else{
    svg.innerHTML='<path fill="currentColor" fill-rule="evenodd" d="'+shapes[key]+'"/>'
  }
  return svg
}
