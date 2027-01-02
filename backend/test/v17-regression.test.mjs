import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import vm from 'node:vm';
const text=path=>read(path,'utf8');
const major=text('../.nvmrc').trim();
for(const dir of ['.','../frontend']){
 test(dir+' Docker base matches .nvmrc',()=>{
  assert.equal(text(dir+'/Dockerfile').match(/^FROM node:(\d+)/m)?.[1],major);
 });
}
test('Compose backend sees frontend files for regression tests',()=>{
 const service=text('../docker-compose.yml').split(/^ {2}backend:\s*$/m)[1]?.split(/^ {2}frontend:\s*$/m)[0];
 assert.match(service,/^\s*-\s+\.\/frontend:\/frontend:ro\s*$/m);
});
test('ETIMEDOUT survives API helper', async()=>{
 const axios={isAxiosError:e=>e.isAxiosError===true,isCancel:()=>false};
 const error=Object.assign(new Error('timeout'),{code:'ETIMEDOUT',isAxiosError:true});
 const api={get:async()=>{throw error}};
 const mod=new vm.SourceTextModule(stripTypeScriptTypes(text('../frontend/helper/api/getPublicData.ts')));
 await mod.link(name=>new vm.SyntheticModule('default ISpecialist IProduct IProductsResponse IActiveEvent IOrder ITestimonial ICategory ServiceApi PaginationProps'.split(' '),function(){
  this.setExport('default',name==='./axios'?api:axios);
 }));
 await mod.evaluate();
 await assert.rejects(mod.namespace.getPublicActiveEvents({}),e=>e===error);
});
