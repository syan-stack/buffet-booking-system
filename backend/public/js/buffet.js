'use strict';
const buffet = {
  limit: 200,
  // JAKIM 1448H, Malaysia. End excludes 1 Syawal.
  ramadanDates: Array.from({length:30}, (_,i) =>
    new Date(Date.UTC(2027,1,8+i)).toISOString().slice(0,10)),
  canBook(day) {
    return this.ramadanDates.includes(day) && day > this.today();
  },
  tickets: {
    adult:  {label:'Dewasa', cents:4500, regular:4990},
    senior: {label:'Warga emas (>60 tahun)', cents:4590},
    child:  {label:'Kanak-kanak (6–12 tahun)', cents:3990},
    infant: {label:'Kanak-kanak (≤5 tahun)', cents:0},
    oku:    {label:'OKU', cents:4590}
  },
  totals(counts) {
    let pax = 0, cents = 0;
    for (const [key, ticket] of Object.entries(this.tickets)) {
      const n = counts[key] === undefined ? 0 : counts[key];
      if (!Number.isSafeInteger(n) || n < 0 || n > this.limit) return null;
      pax += n;
      cents += n * ticket.cents;
    }
    return {pax, cents};
  },
  today() {
    return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kuala_Lumpur'}).format(new Date());
  }
};
if (typeof module !== 'undefined') module.exports = buffet;
