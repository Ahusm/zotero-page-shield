const assert=require('node:assert/strict');
const fs=require('node:fs'); const vm=require('node:vm'); const path=require('node:path');
const root=path.resolve(__dirname,'..');
let logs=[], events=[], stopped=false, errors=[];
const context=vm.createContext({
 Zotero:{Reader:{_readers:[],registerEventListener(n){events.push(n)}},debug(x){logs.push(x)},logError(e){errors.push(e)}},
 Services:{scriptloader:{loadSubScript(file,scope){vm.runInNewContext(fs.readFileSync(file,'utf8'),scope)}}},
 ChromeUtils:{importESModule(){return {setInterval(){return 1},clearInterval(){stopped=true}}},waiveXrays(x){return x}}
});
vm.runInContext(fs.readFileSync(path.join(root,'bootstrap.js'),'utf8'),context);
context.startup({rootURI:root+'/',id:'page-shield@bos.local',version:'0.2.0'});
assert.equal(events.length,2); assert.equal(errors.length,0); assert.ok(logs.some(x=>x.includes('startup OK')));
context.shutdown();assert.ok(stopped);
console.log('PASS: bootstrap startup/shutdown without Components global (mock).');
