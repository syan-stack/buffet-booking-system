'use strict';
const byId = id => document.getElementById(id);
const form = byId('booking');
const date = byId('booking_date');
const seat = byId('seat-info');
const pay = byId('payBtn');
const error = byId('error');
const counts = {};
let remaining = null, busy = false, request = 0;
const money = cents => (cents/100).toFixed(2);

for (const [key,item] of Object.entries(buffet.tickets)) {
  counts[key] = key==='adult' ? 1 : 0;
  const row = document.createElement('div');
  row.className = 'row';
  const price = item.regular ? '<s>RM'+money(item.regular)+'</s> · <b>EB RM'+money(item.cents)+'</b>' :
    item.cents ? 'RM'+money(item.cents) : '<b>PERCUMA</b>';
  row.innerHTML = '<p>'+item.label+'<small>'+price+'</small></p><div class="controls"><button type="button" aria-label="Kurang '+item.label+'">−</button><output id="'+key+'"></output><button type="button" aria-label="Tambah '+item.label+'">+</button></div>';
  byId('choices').append(row);
  row.querySelectorAll('button').forEach((button,i)=>{
    button.onclick = () => {
      counts[key] += i ? 1 : -1;
      render();
    };
  });
}
function render() {
  const {pax,cents} = buffet.totals(counts);
  const limit = remaining ?? buffet.limit;
  for (const key of Object.keys(counts)) {
    const out = byId(key);
    out.value = counts[key];
    out.previousElementSibling.disabled = busy || counts[key]===0;
    out.nextElementSibling.disabled = busy || pax>=limit;
  }
  byId('total_pax').textContent = pax;
  byId('total_amount').textContent = money(cents);
  error.textContent = !cents ? 'Pilih sekurang-kurangnya satu pax berbayar.' :
    pax>limit ? 'Kurangkan jumlah pax atau pilih tarikh lain.' : '';
  pay.disabled = busy || !cents || remaining===null || pax>limit;
  pay.textContent = busy ? 'Memproses…' : 'Teruskan ke pembayaran';
}
async function checkDate() {
  const id = ++request;
  remaining = null;
  render();
  byId('date-text').textContent = date.value ? new Intl.DateTimeFormat('ms-MY',{
    weekday:'long',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'
  }).format(new Date(date.value)) : 'Pilih tarikh';
  if (!date.value || !date.validity.valid) {
    seat.textContent = 'Pilih tarikh selepas hari ini';
    return;
  }
  seat.textContent = 'Menyemak baki pax…';
  try {
    const res = await fetch('/api/bookings/availability/'+date.value,{cache:'no-store'});
    const data = await res.json();
    if (id!==request) return;
    if (!res.ok || !Number.isInteger(data.remaining)) throw new Error();
    remaining = data.remaining;
    seat.textContent = remaining ? 'Baki '+remaining+' pax' : 'Tarikh ini telah penuh';
  } catch {
    if (id!==request) return;
    const retry = document.createElement('button');
    retry.type='button';
    retry.textContent='Semak baki semula';
    retry.onclick=checkDate;
    seat.replaceChildren(retry);
  }
  render();
}
date.min = new Date(Date.parse(buffet.today())+86400000).toISOString().slice(0,10);
date.value = date.min;
date.onchange = checkDate;
date.onclick = () => {
  try { date.showPicker?.(); } catch { /* Native picker remains available. */ }
};
window.addEventListener('pageshow',()=>{
  busy = false;
  checkDate();
});
form.onsubmit = async event => {
  event.preventDefault();
  if (pay.disabled || busy) return;
  const payload = {...Object.fromEntries(new FormData(form)),...counts,expected_cents:buffet.totals(counts).cents};
  busy = true;
  render();
  try {
    const res = await fetch('/api/bookings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    const data = await res.json();
    if (!res.ok || !data.booking_id) throw new Error(data.error || 'Tempahan gagal.');
    try { localStorage.setItem('booking_id',data.booking_id); } catch {}
    location.assign('payment.html?booking_id='+encodeURIComponent(data.booking_id));
  } catch (err) {
    busy=false;
    render();
    error.textContent = err.message === 'Failed to fetch' ? 'Semak sambungan internet anda.' : err.message;
  }
};
