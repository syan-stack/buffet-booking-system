'use strict';
const el = id => document.getElementById(id);
const money = cents => 'RM ' + (cents / 100).toFixed(2);
const pay = el('payBtn');
let bookingId = new URLSearchParams(location.search).get('booking_id');
if (!bookingId) {
  try { bookingId = localStorage.getItem('booking_id'); } catch {}
}
function renderItem(item) {
  const line = document.createElement('div');
  line.className = 'line';
  const label = document.createElement('div');
  label.textContent = item.label;
  if (item.earlyBird) {
    const badge = document.createElement('span');
    badge.className = 'promo';
    badge.textContent = 'Early Bird';
    label.append(badge);
  }
  const count = document.createElement('small');
  count.textContent = item.quantity + ' × ' + money(item.unit);
  label.append(count);
  const amount = document.createElement('b');
  amount.textContent = item.amount ? money(item.amount) : 'Percuma';
  line.append(label,amount);
  el('items').append(line);
}
async function loadBooking() {
  if (!bookingId || !/^[a-z0-9_-]+$/i.test(bookingId)) {
    el('status').textContent = 'Sila buat tempahan dahulu.';
    return;
  }
  try {
    const res = await fetch('/api/bookings/'+encodeURIComponent(bookingId),{cache:'no-store'});
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    const bill = data.payment;
    el('name').textContent = data.customer_name;
    el('phone').textContent = data.phone;
    el('date').textContent = new Intl.DateTimeFormat('ms-MY',{
      weekday:'long',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'
    }).format(new Date(data.booking_date));
    el('pax').textContent = bill.pax;
    el('items').replaceChildren();
    bill.lines.forEach(renderItem);
    for (const key of ['subtotal','fee','total']) el(key).textContent = money(bill[key]);
    el('status').textContent = 'Tempahan #'+data.id;
    el('receipt').hidden = false;
    if (data.payment_status !== 'PENDING') {
      pay.textContent = data.payment_status === 'PAID' ? 'Bayaran diterima' : 'Bayaran tidak tersedia';
      return;
    }
    pay.disabled = false;
    pay.onclick = async () => {
      pay.disabled = true;
      pay.textContent = 'Menghubungkan ke Billplz…';
      el('error').textContent = '';
      try {
        const response = await fetch('/api/payment/billplz',{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({booking_id:bookingId,expected_cents:bill.total})
        });
        const result = await response.json();
        if (!response.ok || !result.payment_url) throw new Error(result.error || 'Gagal membuka bil.');
        location.assign(result.payment_url);
      } catch (error) {
        el('error').textContent = error instanceof TypeError ? 'Semak sambungan internet anda.' : error.message;
        pay.disabled = false;
        pay.textContent = 'Bayar melalui Billplz';
      }
    };
  } catch (error) {
    el('status').textContent = error instanceof TypeError ? 'Gagal memuatkan tempahan. Sila muat semula.' : error.message;
  }
}
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});
loadBooking();
