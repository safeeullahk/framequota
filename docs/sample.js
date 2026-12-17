// Draw synthetic sample frames locally, without shipping customer files or stock assets.
function drawSample(id) {
  const c = document.createElement("canvas")
  c.width = 900
  c.height = 600
  const g = c.getContext("2d")
  const paint = (color, x,y,w,h) => {g.fillStyle=color;g.fillRect(x,y,w,h)}
  const shape = (color,...p) => {
    g.fillStyle=color;g.beginPath()
    for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
    g.closePath();g.fill()
  }
  const sky=g.createLinearGradient(0,0,0,450)
  sky.addColorStop(0,["#628795","#5f7693","#8c9ba9","#efa37c"][id%4])
  sky.addColorStop(1,"#fff0cf")
  const dark="#283635", warm="#a86d4d", white="#f4ecdc", green="#477363"
  const offset=(id%5)*36
  const windowFrame=(x,y,w,h)=>{
    paint(dark,x,y,w,h)
    paint(sky,x+7,y+7,w-14,h-14)
    shape(green,x+7,y+h-50,x+w*.58,y+h-100,x+w-7,y+h-72,x+w-7,y+h-7,x+7,y+h-7)
    paint(dark,x+w/2-3,y,6,h)
  }
  if([7,16,11,10,17,8,6].includes(id)) {
    paint(sky,0,0,900,600);paint(green,0,420,900,180)
    shape("#cbb998",350,420,510,420,820,600,240,600)
    paint(white,80+offset,200,620,260)
    paint(warm,132+offset,120,390,230)
    paint(dark,110+offset,110,442,18)
    windowFrame(200+offset,164,285,122)
    paint(dark,55+offset,300,670,21)
    windowFrame(119+offset,340,233,120)
    paint(dark,405+offset,330,85,130)
    windowFrame(533+offset,340,140,120)
    if([7,8,6].includes(id))paint("#68babc",0,498,900,102)
  } else {
    paint(white,0,0,900,600);paint("#bd9374",0,435,900,165)
    shape("#d1c7b6",0,0,150,62,150,435,0,540)
    shape("#b2a89b",900,0,790,62,790,435,900,505)
    windowFrame(185+offset,96,343,295)
    paint("#decdb1",120,472,665,95)
    if([22,23,19,4].includes(id)){
      paint("#937364",120,335,650,154)
      for(let i=1;i<6;i++)paint("#614f47",120+i*108,335,3,154)
      paint(white,110,325,670,19)
      paint(dark,420,269,8,56);paint(dark,420,269,55,7)
    } else {
      const fabric=[13,14].includes(id)?"#b8ae97":id%2?"#557269":"#ca7046"
      paint(fabric,135+offset,309,478,160)
      paint("#fff7ed",170+offset,339,160,72);paint("#edd6ba",350+offset,339,173,72)
      paint(fabric,127+offset,401,495,80);paint(dark,138+offset,478,474,10)
      if([13,14].includes(id))paint(white,127+offset,401,495,54)
      else {paint(warm,170,458,228,18);paint(dark,190,476,12,60);paint(dark,362,476,12,60)}
    }
    paint(dark,696,152,6,213);paint(warm,643,130,110,58)
  }
  g.fillStyle="rgba(20,28,30,.72)";g.fillRect(23,24,137,32)
  g.fillStyle="white";g.font="bold 15px sans-serif";g.fillText("SAMPLE  /  "+id,38,45)
  return c.toDataURL("image/jpeg",.88)
}
