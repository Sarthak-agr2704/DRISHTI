// Lightweight handler test with a mock DOM. No browser or packages required.
// Does not test CSS, layout, the download prompt or native input widgets.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8'),items=new Map();
const context=new Proxy({},{get:(obj,key)=>obj[key]||(()=>{})});
let csv,callback;
class Element{
 constructor(){this.children=[];this.classList={toggle(){}}}
 set innerHTML(s){this.markup=s;register(s);this.children=[...s.matchAll(/<button /g)].map(()=>new Element())}
 get innerHTML(){return this.markup}
 setAttribute(){}
 focus(){}
 showModal(){this.open=true}
 close(){this.open=false}
 getContext(){return context}
 insertAdjacentHTML(_,s){register(s)}
 click(){this.onclick?.()}
}
function register(s){
 for(const match of s.matchAll(/<[^>]*\bid="([^"]+)"[^>]*>/g)){
  const ele=new Element();ele.value=match[0].match(/value="([^"]+)"/)?.[1];items.set(match[1],ele);
 }
}
register(html);
const e=id=>{assert.ok(items.has(id),id);return items.get(id)};
e('weather').children=['Day','Rain','Night','Rain + Night'].map(textContent=>Object.assign(new Element(),{textContent}));
const env=vm.createContext({document:{getElementById:e,createElement:()=>new Element(),fonts:{ready:Promise.resolve()}},performance,
requestAnimationFrame:f=>{callback=f;return 1},cancelAnimationFrame:()=>{},Blob,URL:{createObjectURL:b=>{csv=b;return 'test'}},setTimeout:()=>{}});
for(const [,f] of html.matchAll(/script src="([^"]+)"/g))vm.runInContext(fs.readFileSync(f,'utf8'),env,{filename:f});
assert.match(e('metrics').innerHTML,/-34.0 m/);
e('rows').children[1].click();assert.match(e('metrics').innerHTML,/-6.5 m/);
e('rows').children[2].click();assert.match(e('metrics').innerHTML,/\+18.5 m/);
e('weather').children[2].click();assert.match(e('conclusion').innerHTML,/cannot close/);
e('data').click();e('paste').value='-2';e('apply').click();assert.ok(e('err').textContent);
e('paste').value='20 30 40';e('apply').click();assert.equal(e('popup').open,false);
e('export').click();const custom=csv;
e('reset').click();e('export').click();
e('test').value=24;e('test').oninput();assert.match(e('metrics').innerHTML,/66.0 m/);
e('play').click();callback(performance.now()+5550);assert.match(e('play').textContent,/Replay/);
e('how').click();assert.ok(e('popup').open);
assert.match(e('chart').innerHTML,/<svg /);
assert.match(e('matrix').innerHTML,/Wet night/);
assert.match(e('metrics').innerHTML,/Max safe speed/);
e('weather').children[3].click();assert.match(e('condition').innerHTML,/Rain \+ Night/);
e('saveSnap').click();assert.match(e('snapshots').innerHTML,/snap-load/);
Promise.all([custom.text(),csv.text()]).then(([a,b])=>{
 assert.equal(a.split('\n').length,10);assert.equal(b.split('\n').length,61);
 assert.equal(b.split('\n').slice(1).map(v=>Number(v.split(',').pop())).reduce((x,y)=>x+y),27);
 console.log('Handler checks passed, including CSV generation, custom speeds and replay.');
});
