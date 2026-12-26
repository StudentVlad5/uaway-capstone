import test from "node:test";
import assert from "node:assert/strict";
import { canManageEvent, seatCount, adjustSeats, orderQuery } from "../src/helper/orderPolicy.js";
import { normalizeLanguages } from "../src/helper/normalizeLanguages.js";

test("seller owns event, admin can manage legacy events", () => {
  assert.ok(canManageEvent({role:"seller", id:"a"}, {author:"a"}));
  assert.ok(canManageEvent({role:"admin"}, {}));
});
test("deny missing identities, unrelated sellers and clients", () => {
  for (const [user, event] of [
    [{role:"seller"}, {}], [{role:"seller",id:"a"}, null],
    [{role:"seller",id:"a"}, {author:"b"}], [{role:"user",id:"a"}, {author:"a"}]
  ]) assert.equal(canManageEvent(user, event), false);
});
test("positive integer seats only", () => {
  assert.equal(seatCount("2"), 2);
  for (const value of [0,-1,1.5,true,[2],{},NaN,Infinity,"1e2",2**53])
    assert.throws(() => seatCount(value));
});
test("last seat, overflow, release, underflow", () => {
  const slot = {status:"active", seats:3, booking:2, vacancies:1};
  adjustSeats(slot, 1);
  assert.throws(() => adjustSeats(slot, 1));
  assert.deepEqual([slot.booking,slot.vacancies],[3,0]);
  adjustSeats(slot,-3);
  assert.throws(() => adjustSeats(slot,-1));
  assert.deepEqual([slot.booking,slot.vacancies],[0,3]);
});
test("inactive slots accept releases only", () => {
  for (const status of ["blocked","archived"]) {
    const slot = {status,seats:3,booking:1};
    assert.throws(() => adjustSeats(slot,1));
    adjustSeats(slot,-1);
    assert.equal(slot.vacancies,3);
  }
});
test("bounded pagination", () => {
  assert.equal(orderQuery({limit:"100"}).limit,100);
  for (const input of [{limit:0},{limit:101},{page:1.5},{page:[1]},{search:{}},{search:"x".repeat(81)}])
    assert.equal(orderQuery(input),null);
});
test("literal case-insensitive search", () => {
  const {rx} = orderQuery({search:" A[.* "});
  assert.ok(rx.test("a[.*"));
  assert.ok(!rx.test("abc"));
});
test("language normalization preserves first occurrence and ignores nonstrings", () => {
  assert.deepEqual(normalizeLanguages([" UK ","uk",null,{}, "NL"]),["uk","nl"]);
  for (const value of [undefined, [], [null," "]]) assert.deepEqual(normalizeLanguages(value),["en"]);
});
