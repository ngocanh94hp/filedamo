import test from 'node:test';
import assert from 'node:assert/strict';
import {computeScores} from '../src/lib/scores.ts';
import {vnBusinessDate} from '../src/lib/vn-business-date.ts';

const makeDriver=(id)=>({id,code:id,zaloName:id,fullName:id,birthYear:'',phone:'',vehicleType:'',vehicleColor:'',seats:'',plate:'',address:'',memberType:'',status:'Đang hoạt động',note:'',joinDate:'2026-10-01'});
test('Pass and san điểm can result in negative balance, without rejection',()=>{
 const a=makeDriver('A'),b=makeDriver('B');
 const passes=[{id:'pass-1',date:'2026-10-05',passerId:'A',receiverId:'B',points:1.5,content:'Khách',cancelled:false},
  {id:'pass-cancel',date:'2026-10-06',passerId:'A',receiverId:'B',points:100,content:'Hủy',cancelled:true}];
 const adjustments=[{id:'san-A',date:'2026-10-10',driverId:'A',direction:'sub',points:2,reason:'San điểm',note:'',transferId:'T',cancelled:false},
 {id:'san-B',date:'2026-10-10',driverId:'B',direction:'add',points:2,reason:'San điểm',note:'',transferId:'T',cancelled:false}];
 const october=computeScores([a,b],passes,adjustments,'2026-10');
 assert.equal(october.find(x=>x.driver.id==='A').balance,-.5);
 assert.equal(october.find(x=>x.driver.id==='B').balance,.5);
 assert.equal(october.find(x=>x.driver.id==='A').passPoints,1.5);
 assert.equal(october.find(x=>x.driver.id==='B').receivePoints,1.5);
 assert.equal(computeScores([a,b],passes,adjustments,'2026-11').find(x=>x.driver.id==='A').opening,-.5);
});
test('Cancelled transfer produces no adjustment or change in total',()=>{
 const rows=computeScores([makeDriver('A'),makeDriver('B')],[],[
  {id:'1',date:'2026-10-12',driverId:'A',direction:'sub',points:5,reason:'San điểm',note:'',transferId:'T2',cancelled:true},
  {id:'2',date:'2026-10-12',driverId:'B',direction:'add',points:5,reason:'San điểm',note:'',transferId:'T2',cancelled:true},
 ],'2026-10');
 assert.deepEqual(rows.map(r=>r.balance),[0,0]);
});
test('Only transaction month movements affect monthly counters',()=>{
 const rows=computeScores([makeDriver('A'),makeDriver('B')],
  [{id:'p',date:'2026-09-30',passerId:'A',receiverId:'B',points:1,content:'',cancelled:false}],[],'2026-10');
 assert.equal(rows[0].opening,1);assert.equal(rows[0].passCount,0);
 assert.equal(rows[1].opening,-1);assert.equal(rows[1].receiveCount,0);
});

test('Vietnam midnight does not slip into previous UTC date',()=>{
 assert.equal(vnBusinessDate('2026-10-19T17:00:00.000Z'),'2026-10-20');
 assert.equal(vnBusinessDate('2026-10-20'),'2026-10-20');
});
