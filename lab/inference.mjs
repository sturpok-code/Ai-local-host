import reserve from './reserve.json' with {type:'json'};
import fresh from './fresh.json' with {type:'json'};
import {handle} from '../worker.mjs';
import {catalog} from '../catalog.mjs';
import fixtures from '../evaluation.json' with {type:'json'};
import {evaluate} from '../evaluate.mjs';
import extra from './challenge.json' with {type:'json'};
const model='qwen2.5:1.5b';
// A deliberately small smoke-test model for both stages. Do not deploy as a guard.
const env={MI_AI_ENABLED:'true',MI_GUARD:model,MI_MODEL:model};
const results={}, failed=[];
let exact=0,skipped=0,emptyErrors=0;
for(const set of [fixtures,extra,fresh,reserve]){
exact=0;skipped=0;emptyErrors=0;
for(const {id,task,source,expected} of set){
  const role=catalog.find(c=>c[0]===task)[1];
  const start=Date.now();
  const response=await handle({roles:[role,'AI'],request:{action:'review',task,source}},env);
  if(response.status!==200)failed.push(id);
  const pairs=(response.items??[]).map(x=>[x.line,x.label]);
  results[id]=pairs;
  const ok=response.status===200 && JSON.stringify(pairs)===JSON.stringify(expected);
  if(ok)exact++;
  if(!response.coverage?.models.length)skipped++;
  if(!expected.length && pairs.length)emptyErrors++;
  console.log('CASE',id,response.status,ok?'match':'check',Date.now()-start,JSON.stringify(pairs));
  if(failed.length===5&&Object.keys(results).length===5)throw Error('Local inference unavailable');
}
console.log('SET_SUMMARY',JSON.stringify({size:set.length,exact,skipped,emptyErrors}));
if(set!==fixtures)continue;
const {scores}=evaluate(results);
console.log('SMOKE_SUMMARY',JSON.stringify({exact,failed,total:fixtures.length,overall:scores.overall,en:scores.en,lv:scores.lv}));
}
if(failed.length)process.exitCode=1;
