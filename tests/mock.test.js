const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const scripts = ['legacy-questions.js', 'questions.js', 'app.js'].map(f => fs.readFileSync(f, 'utf8'));
function environment(initial = {}, now = Date.now()) {
  const values = new Map(Object.entries(initial));
  const app = { innerHTML: '', addEventListener(type, fn) { this.handler = fn; } };
  class FakeDate extends Date { static now() { return now; } }
  const ctx = {console, Date: FakeDate, localStorage: {getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k)}, document: {getElementById: id => id === 'app' ? app : null}, window: {scrollTo() {}}, confirm: () => true, setInterval: fn => {ctx.tick=fn;return 1}, clearInterval() {}};
  vm.createContext(ctx); scripts.forEach(s => vm.runInContext(s, ctx));
  return {ctx, app, values, click(action, data={}) {app.handler({target:{closest:()=>({dataset:{action,...data}})}})}, advance(ms){now+=ms}};
}
const {ctx,app,values,click,advance}=environment();
const evaluate = code => vm.runInContext(code, ctx);
const banks=evaluate('banks');
for(const [key,min] of Object.entries({literature:50,language:25,sanskrit:15,general:30})) {
  assert.ok(banks[key].length >= min);
  for(const q of banks[key]) { assert.equal(q.options.length,4); assert.equal(new Set(q.options).size,4); assert.ok(q.options.includes(q.answer)); assert.ok(q.question && q.explanation); }
}
for(let n=1;n<=3;n++) {
  const p=evaluate(`makePaper(${n})`);
  assert.equal(p.length,120); assert.equal(new Set(p.map(q=>q.id)).size,120);
  assert.deepEqual([p.filter(q=>q.topic==='साहित्य').length,p.filter(q=>q.topic==='भाषा, व्याकरण व काव्यशास्त्र').length,p.filter(q=>q.topic==='संस्कृत').length,p.filter(q=>q.topic==='सामान्य ज्ञान').length],[50,25,15,30]);
  assert.equal(JSON.stringify(p),JSON.stringify(evaluate(`makePaper(${n})`)));
}
click('start',{paper:'1'}); assert.match(app.innerHTML,/प्रश्न 1/);
let correctIndex=evaluate('makePaper(1)[0].options.indexOf(makePaper(1)[0].answer)');
click('answer',{option:String(correctIndex)});click('next');click('skip');assert.match(app.innerHTML,/प्रश्न 3/);click('previous');click('submit');assert.match(app.innerHTML,/1 × 3 − 0 × 1 = 3 अंक/);assert.equal((app.innerHTML.match(/class="review-card"/g)||[]).length,120);assert.equal(values.get('hindipathshala-attempt-v1'),undefined);
click('home');click('start',{paper:'2'}); const wrongIndex=evaluate('(makePaper(2)[0].options.indexOf(makePaper(2)[0].answer)+1)%4');click('answer',{option:String(wrongIndex)});click('submit');assert.match(app.innerHTML,/0 × 3 − 1 × 1 = -1 अंक/); click('home');click('start',{paper:'2'});advance(120*60*1000);ctx.tick();assert.match(app.innerHTML,/समय समाप्त/);assert.match(app.innerHTML,/0 × 3 − 0 × 1 = 0 अंक/);
const legacyAttempt={paper:1,index:0,answers:Array(120).fill(null),deadline:Date.now()+100000};
const legacy=environment({'hindipathshala-attempt-v1':JSON.stringify(legacyAttempt)});assert.match(legacy.app.innerHTML,/पुराना प्रश्नपत्र/);legacy.click('submit');assert.match(legacy.app.innerHTML,/0 × 3/);assert.ok(legacy.values.has('hindipathshala-history-v1'));assert.ok(!legacy.values.has('hindipathshala-history-v2'));
console.log('Pass: paper structure, answer integrity, stable selection, score, skip, deadline, legacy attempts.');
