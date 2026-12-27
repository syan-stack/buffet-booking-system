const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const {summary} = require('../pricing');
const buffet = require('../public/js/buffet');

function validDay(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(day);
  return Number.isFinite(+date) && date.toISOString().slice(0,10) === day;
}
async function availability(date) {
  const result = await pool.query(
    "SELECT COALESCE(SUM(total_pax),0) AS total FROM bookings WHERE booking_date=$1 AND payment_status='PAID'", [date]);
  const used = Number(result.rows[0].total);
  return { date, used, remaining: Math.max(0,buffet.limit-used) };
}
const insert = `INSERT INTO bookings
  (booking_date, adult, child, total_pax, total_amount, email, customer_name, phone, payment_status, pax_details)
  VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'PENDING',$9::jsonb) RETURNING id`;

router.prepare = async () => {
  // Existing bookings keep their original counts and amounts.
  await pool.query('ALTER TABLE bookings ADD COLUMN IF NOT EXISTS pax_details jsonb');
  await pool.query('EXPLAIN ' + insert, ['2030-01-01',1,0,1,'45.00','test@example.com','Test','0123456789','{}']);
};

router.get('/availability/:date', async (req,res) => {
  if (!validDay(req.params.date)) return res.status(400).json({error:'Tarikh tidak sah.'});
  res.set('Cache-Control','no-store').json(await availability(req.params.date));
});

router.post('/', async (req,res) => {
  const body = req.body || {};
  const bad = error => res.status(400).json({error});
  const {booking_date: date} = body;
  if (!validDay(date) || date <= buffet.today()) return bad('Pilih tarikh selepas hari ini.');
  const [name,phone,email] = ['customer_name','phone','email'].map(k =>
    typeof body[k] === 'string' ? body[k].trim() : '');
  if (!name || name.length>100 || !/^\+?[0-9 ()-]{8,22}$/.test(phone) ||
      !/^\d{8,15}$/.test(phone.replace(/\D/g,'')) || email.length>150 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad('Semak nama, nombor telefon dan emel.');
  const counts = Object.fromEntries(Object.keys(buffet.tickets).map(k=>[k,body[k]===undefined?0:body[k]]));
  const total = buffet.totals(counts);
  if (!total || total.pax>buffet.limit || !total.cents) return bad('Pilih sekurang-kurangnya satu pax berbayar dan maksimum 200 pax.');
  if (body.expected_cents !== undefined && body.expected_cents !== total.cents)
    return res.status(409).json({error:'Harga telah berubah. Muat semula halaman.'});
  const {remaining} = await availability(date);
  if (total.pax>remaining) return bad('Baki '+remaining+' pax untuk tarikh ini.');
  const {rows} = await pool.query(insert,[date,counts.adult,counts.child,total.pax,
    (total.cents/100).toFixed(2),email,name,phone,counts]);
  res.json({booking_id:rows[0].id});
});

router.get('/:id', async (req,res) => {
  const {rows} = await pool.query(`SELECT id, to_char(booking_date,'YYYY-MM-DD') AS booking_date,
    customer_name, phone, total_amount, total_pax, payment_status, pax_details
    FROM bookings WHERE id=$1`,[req.params.id]);
  if (!rows.length) return res.status(404).json({error:'Booking tidak dijumpai'});
  res.set('Cache-Control','no-store').json({...rows[0],payment:summary(rows[0])});
});
router.use((err,req,res,next)=>{
  console.error('Booking operation failed',err.code);
  res.status(500).json({error:'Tempahan tidak dapat diproses. Sila cuba lagi.'});
});
module.exports = router;
