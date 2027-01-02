import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {stripTypeScriptTypes} from 'node:module';
import {readFileSync as read} from 'node:fs';
const source=read('../frontend/helper/api/getPublicData.ts','utf8');
const axios={isCancel:e=>e.code==='ERR_CANCELED',isAxiosError:e=>e.isAxiosError===true};
async function simulate(code){
 const api={get:async()=>{throw Object.assign(new Error('transport'),{code,isAxiosError:true})}};
 const mod=new vm.SourceTextModule(stripTypeScriptTypes(source));
 await mod.link(name=>new vm.SyntheticModule('default ISpecialist IProduct IProductsResponse IActiveEvent IOrder ITestimonial ICategory ServiceApi PaginationProps'.split(' '),function(){
   this.setExport('default',name==='./axios'?api:axios);
 }));
 await mod.evaluate();
 return mod.namespace.getPublicActiveEvents({});
}
for(const code of ['ERR_CANCELED','ECONNABORTED']){
 test('calendar can identify '+code,async()=>{
  await assert.rejects(simulate(code),e=>axios.isAxiosError(e)&&e.code===code);
 });
}
test('all locales contain calendar actions and errors',()=>{
 const missing=[];
 for(const lang of ['uk','en','nl','pl','de']){
  const {events}=JSON.parse(read('../frontend/messages/'+lang+'.json','utf8'));
  for(const key of ['retry','timeoutError','errorLoading'])if(!events[key])missing.push(lang+'.'+key);
 }
 assert.deepEqual(missing,[]);
});
