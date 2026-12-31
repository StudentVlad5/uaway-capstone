import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const helper = name=>import(pathToFileURL(resolve('src/helper',name+'.js')));
const {getBookingAvailability:availability}=await helper('eventBookingPolicy');
const {canReserve}=await helper('orderPolicy');
const now=Date.parse('2027-01-01T00:00Z');
const slot={status:'active',seats:4,booking:0,timezone:'Europe/Amsterdam',date:'2027-03-28',time:'02:30'};
test('DST gap closes a single slot without throwing',()=>{
  assert.equal(availability(slot,now).bookingClosedReason,'INVALID_EVENT_TIME');
});
test('existing real slot missing UTC agrees with reservation guard',()=>{
  const real={...slot,_id:'real',time:'12:00'};
  assert.equal(availability(real,now).canBook,canReserve(real,now));
});
test('missing end does not overwrite a stored start',()=>{
  const real={...slot,time:'12:00',startsAtUtc:'2026-12-31T12:00:00Z'};
  assert.equal(availability(real,now).canBook,false);
});
test('valid virtual slot remains available',()=>{
  assert.equal(availability({...slot,isVirtual:true,time:'12:00'},now).canBook,true);
});
