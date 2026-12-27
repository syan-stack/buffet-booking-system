const assert=require('node:assert/strict');
const app=require('express')();
const db=require('./config/db');
const axios=require('axios');
const buffet=require('./public/js/buffet');
buffet.today=()=> '2027-01-01';
assert.equal(buffet.ramadanDates.length,30);
assert.equal(buffet.ramadanDates.at(-1),'2027-03-09');
const router=require('./routes/booking');
let used=0, saved, billed;
db.query=async(sql,params)=>{
 if(sql.startsWith('SELECT COALESCE')) return {rows:[{total:used}]};
 if(sql.startsWith('INSERT')) {
   saved={id:123,total_pax:params[3],total_amount:params[4],pax_details:params[8],payment_status:'PENDING'};
 }
 return {rows:[saved]};
};
axios.post=async(url,data)=>{billed=data.amount;return {data:{id:'mock',url:'https://example.com'}}};
app.use(require('express').json());
app.use('/api/bookings',router);
app.use('/api/payment',require('./routes/payment'));
const server=app.listen(0,'127.0.0.1',async()=>{
 try {
  const base='http://127.0.0.1:'+server.address().port;
  const body={booking_date:'2027-02-08',adult:1,infant:1,senior:1,child:1,oku:1,customer_name:'Test',phone:'0123456789',email:'test@example.com'};
  const post=(over,path='/api/bookings')=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,...over})});
  for(const invalid of [{adult:-1},{senior:1.5},{email:''},{booking_date:'2023-04-01'},{booking_date:'2099-02-30'},{infant:199},{adult:0,child:0,senior:0,oku:0},{adult:'1'}]) assert.equal((await post(invalid)).status,400);
  for (const date of ['2027-02-07','2027-03-10','2027-02-29']) {
    assert.equal((await post({booking_date:date})).status,400);
    assert.equal((await fetch(base+'/api/bookings/availability/'+date)).status,400);
  }
  assert.equal((await post({booking_date:'2027-03-09'})).status,200);
  buffet.today=()=> '2027-02-08';
  assert.equal((await post({})).status,400);
  buffet.today=()=> '2027-01-01';
  used=196;assert.equal((await post({})).status,400);
  used=195;assert.equal((await post({expected_cents:1})).status,409);
  assert.equal((await post({total_amount:1})).status,200);
  const info=await (await fetch(base+'/api/bookings/123')).json();
  assert.equal(info.total_pax,5);assert.equal(info.total_amount,'176.70');assert.equal(info.pax_details.infant,1);
  assert.equal((await post({booking_id:123},'/api/payment/billplz')).status,200);
  assert.equal(billed,17830);
  assert.equal(info.payment.total,billed);
  assert.equal(info.payment.fee,160);
  assert.equal(info.payment.lines.length,5);
  assert.equal(info.payment.lines[0].earlyBird,true);
  assert.equal(info.payment.lines[3].amount,0);
  assert.equal((await post({booking_id:123,expected_cents:17670},'/api/payment/billplz')).status,409);
  const {summary}=require('./pricing');
  assert.equal(summary({total_pax:1,total_amount:'49.90'}).total,5150);
  assert.equal(summary({total_pax:1,total_amount:'45.00',pax_details:{adult:1}}).total,4660);
  assert.equal(summary({total_pax:4,total_amount:'90.00',pax_details:{adult:2,infant:2}}).total,9160);
  assert.throws(()=>summary({total_pax:2,total_amount:'45.00',pax_details:{adult:1}}));
  console.log('PASS 5 pax, RM176.70 + RM1.60, invalid bookings rejected');
 } finally {server.close()}
});
