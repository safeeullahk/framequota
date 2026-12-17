import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
const read = file => readFileSync(new URL("../docs/"+file,import.meta.url),"utf8")
const app = read("app.js")
const html = read("index.html")
const samples = read("sample.js")

test("all resources local and sample generator loads before app",()=>{
  assert.deepEqual([...html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)].map(m=>m[1]),["style.css","sample.js","app.js"])
  assert.ok(html.includes("connect-src data: blob:"))
  assert.ok(read("style.css").includes(".workspace"))
})
test("bundle parses and gallery references 18 distinct scenes",()=>{
  new Function(app)
  new Function(samples)
  const ids=[...app.matchAll(/drawSample\((\d+)\)/g)].map(m=>m[1])
  assert.equal(ids.length,18)
  assert.equal(new Set(ids).size,18)
})
test("sample drawing uses the intended dimensions for each scene",()=>{
  const noop=()=>{}
  const canvas={getContext:()=>({createLinearGradient:()=>({addColorStop:noop}),fillRect:noop,fillText:noop,beginPath:noop,lineTo:noop,closePath:noop,fill:noop}),toDataURL:(type)=>type}
  const draw=new Function("document",samples+"\nreturn drawSample")({createElement:()=>canvas})
  for(const [,id] of app.matchAll(/drawSample\((\d+)\)/g)){
    assert.equal(draw(Number(id)),"image/jpeg")
    assert.equal(canvas.width,900)
    assert.equal(canvas.height,600)
  }
})
