// Run with node test_dashboard.cjs. Exercise the browser logic without contacting Sarvam.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(__dirname+'/lesson.js','utf8');
const context = {subjectKey:s=>s.toLowerCase(),normalize:s=>s.toLowerCase()};
vm.runInNewContext(source.slice(source.indexOf('const historyKey ='),source.indexOf('function retryLesson')), context);
const {summarize,storeReviews,reviews} = context;
const date = day => new Date(2026,2,day,10).getTime();
const row = (topic,day,skills,level='School') => ({topic,level,parent:'',language:'Hindi',date:date(day),skills});
const rows = [row('Trees',9,[4,4,null,null]),row('trees',9,[0,0,null,null]),
  row('Graphs',8,[3,3,null,null]),row('Trees',7,[2,2,2,2],'Advanced')];
const result = summarize(rows,date(9));
assert.equal(result.streak,3);
assert.equal(summarize(rows,date(10)).streak,3);
assert.equal(summarize(rows,date(11)).streak,0);
assert.equal(result.topics.length,3);
assert.equal(result.strong,1);
assert.equal(result.average,56);
assert.equal(result.next.level,'Advanced');
assert.equal(summarize([]).next,undefined);
assert.equal(summarize(rows.slice(0,3)).next.topic,'Graphs');
storeReviews(rows);
assert.equal(reviews().length,4); // denied storage
let value;
context.localStorage={setItem:(k,v)=>value=v,getItem:()=>value,removeItem:()=>value=null};
storeReviews(rows);
assert.equal(reviews().length,4);
storeReviews(Array(112).fill(rows[0]));
assert.equal(reviews().length,100);
storeReviews([]);
assert.equal(reviews().length,0);
value='invalid';
assert.equal(reviews().length,0);
console.log('Dashboard checks passed');
