(async () => {
  const id = new URLSearchParams(location.search).get('booking_id');
  const card = document.querySelector('section');
  const title = card.querySelector('h1');
  const message = card.querySelector('p');
  const symbol = card.querySelector('path');
  try {
    if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) throw new Error();
    const response = await fetch('/api/bookings/'+encodeURIComponent(id),{cache:'no-store'});
    if (!response.ok) throw new Error();
    const data = await response.json();
    if (data.payment_status !== 'PAID') throw new Error();
    const date = new Intl.DateTimeFormat('ms-MY',{dateStyle:'long',timeZone:'UTC'}).format(new Date(data.booking_date));
    const list = card.querySelector('dl');
    for (const [label,value] of [['ID tempahan',data.id],['Nama',data.customer_name],['Tarikh',date],['Jumlah pax',data.total_pax],['Status','Dibayar']]) {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = label;
      detail.textContent = value;
      row.append(term,detail);
      list.append(row);
    }
    list.hidden = false;
    card.className = 'success';
    title.textContent = 'Tempahan berjaya';
    message.textContent = 'Simpan tangkap layar ini sebagai bukti tempahan.';
    symbol.setAttribute('d','M3 12l6 6L21 6');
  } catch {
    card.className = 'failed';
    title.textContent = 'Bayaran belum disahkan';
    message.textContent = id ? 'Jika wang telah ditolak, semak status sebelum membuat bayaran semula.' : 'Buka pautan pengesahan yang diterima selepas bayaran.';
    symbol.setAttribute('d','M12 5v9m0 4v1');
  }
  document.title = title.textContent + ' | Kopi Tenggek';
})();
