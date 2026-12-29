const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(__dirname+'/lesson.js','utf8');
const nodes = {};
const el = id => nodes[id] ??= {value:'',classList:{add(){},remove(){}},setAttribute(){},
  removeAttribute(){},children:[],replaceChildren(){this.children=[];},append(...items){this.children.push(...items);}};
let task;
const ctx = {el,document:{createElement:()=>el(Symbol())},config:{},state:{turns:[]},
  savedPaths:[],setTimeout:fn=>{task=fn;},clearTimeout:()=>{task=null;}};
vm.runInNewContext(source.slice(source.indexOf('const topics ='),source.indexOf('};',source.indexOf('const topics ='))+2)
  +source.slice(source.indexOf('const field ='),source.indexOf("el('level').onchange")),ctx);
function search(text) {el('topic').value=text;ctx.suggest();}
const titles=()=>el('topicOptions').children.map(n=>n.children[0].textContent);
async function test() {
  search('DSA');
  assert(titles().includes('Graphs'));
  let complete;
  ctx.request=()=>new Promise(resolve=>{complete=resolve;});
  const pending=task();
  search('Trees');
  complete({subject:'Old',topics:[{topic:'Old result'}]});
  await pending;
  assert(titles().includes('Binary Trees') && !titles().includes('Old result'));
  assert(titles().includes('Trees in Data Structures') && titles().includes('Trees in Botany'));
  assert.equal(task,null);
  search('Graph');
  assert(titles().includes('Graph Theory') && titles().includes('Graph Data Structures'));
  search('Trees in Data Structures');
  let count=0;
  ctx.request=async()=>{count++;throw Error('Temporary failure');};
  await task();
  await task();
  assert.equal(count,2);
  assert.match(el('topicHint').textContent,/Could not load/);
  search('Mechanics');
  ctx.request=async()=>({subject:'Physics',topics:[{topic:'Kinematics'}]});
  await task();
  search('Mechanics');
  assert.equal(task,null);
  assert(titles().includes('Kinematics'));
  search('Thermodynamics');
  ctx.request=async()=>{throw Object.assign(Error('Limit'),{status:429});};
  await task();
  assert.equal(el('topicHint').textContent,'Limit');
  const session = {config:{session:'expired'},lang:()=> 'English'};
  vm.runInNewContext(source.slice(source.indexOf('let renewal;'),source.indexOf('function lock(')),session);
  const calls=[];
  session.fetch=async (path,init)=>{
    calls.push(path);
    if (path==='/config') return {ok:true,json:async()=>({session:'new'})};
    if (init.headers['X-TeachBack-Session']==='expired')
      return {status:403,json:async()=>({error:'Demo session expired. Reload.'})};
    return {ok:true,json:async()=>({text:'answer'})};
  };
  assert.equal((await session.request('lesson',{})).text,'answer');
  assert.deepEqual(calls,['/lesson','/config','/lesson']);
  session.fetch=async()=>({status:403,json:async()=>({error:'Wrong origin'})});
  await assert.rejects(session.request('lesson',{}),/Wrong origin/);
  console.log('Search and session checks passed');
}
test().catch(error=>{console.error(error);process.exitCode=1;});
