const express = require('express');
const axios = require('axios');
const publicUrl = (process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || process.env.BASE_URL || '').replace(/\/$/, '');
const pool = require('../config/db');

const router = express.Router();
const {payable,summary} = require('../pricing');

/**
 * =====================================================
 * CREATE BILL
 * =====================================================
 */
router.post('/billplz', async (req, res) => {
  try {
    const { booking_id } = req.body;

    if (!booking_id) {
      return res.status(400).json({ error: 'booking_id diperlukan' });
    }

    const result = await pool.query(
      'SELECT * FROM bookings WHERE id = $1',
      [booking_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Booking tidak dijumpai' });
    }

    const booking = result.rows[0];

    if (booking.payment_status !== 'PENDING') {
      return res.status(400).json({ error: 'Booking sudah dibayar' });
    }

    const {total} = summary(booking);
    if (req.body.expected_cents !== undefined && req.body.expected_cents !== total) {
      return res.status(409).json({error:'Jumlah berubah. Muat semula halaman untuk semak bayaran.'});
    }
    if (booking.bill_id) {
      return res.json({
        payment_url: `https://www.billplz.com/bills/${booking.bill_id}`
      });
    }



    const billRes = await axios.post(
      `${process.env.BILLPLZ_BASE_URL}/bills`,
      {
        collection_id: process.env.BILLPLZ_COLLECTION_ID,
        description: `Tempahan Buffet - ${booking.customer_name}`,
        email: booking.email,
        name: booking.customer_name,
        amount: total,
        callback_url: `${publicUrl}/api/payment/callback`,
        redirect_url: `${publicUrl}/api/payment/return`
      },
      {
        auth: {
          username: process.env.BILLPLZ_API_KEY,
          password: ''
        }
      }
    );

    await pool.query(
      'UPDATE bookings SET bill_id = $1 WHERE id = $2',
      [billRes.data.id, booking_id]
    );

    res.json({ payment_url: billRes.data.url });

  } catch (err) {
    console.error("CREATE BILL ERROR:", err.response?.data || err.message);
    res.status(500).json({ error: 'Gagal cipta bill' });
  }
});


/**
 * =====================================================
 * RETURN (SOURCE OF TRUTH)
 * =====================================================
 */
async function verifyBill(id) {
  if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(id)) return null;
  const { rows } = await pool.query('SELECT id, total_amount FROM bookings WHERE bill_id = $1', [id]);
  if (rows.length !== 1) return null;
  const { data } = await axios.get(process.env.BILLPLZ_BASE_URL + '/bills/' + id, {
    auth: { username: process.env.BILLPLZ_API_KEY, password: '' },
    timeout: 10000
  });
  const expected = payable(rows[0].total_amount);
  if (data.id !== id || data.collection_id !== process.env.BILLPLZ_COLLECTION_ID ||
      data.paid !== true || Number(data.paid_amount) !== expected) return null;
  const result = await pool.query(
    "UPDATE bookings SET payment_status = 'PAID' WHERE bill_id = $1 AND id = $2 RETURNING id",
    [id, rows[0].id]
  );
  return result.rows[0]?.id;
}

router.get('/return', async (req, res) => {
  try {
    const id = await verifyBill(req.query['billplz[id]']);
    if (id) return res.redirect('/success.html?booking_id=' + encodeURIComponent(id));
  } catch (err) {
    console.error('Bill lookup failed', err.message);
  }
  res.redirect('/payment-failed.html');
});

router.post('/callback', async (req, res) => {
  try {
    await verifyBill(req.body?.id);
    res.send('OK');
  } catch (err) {
    console.error('Callback verification failed', err.message);
    res.sendStatus(502);
  }
});

module.exports = router;
