const buffet = require('./public/js/buffet');
const fee = 160;
function payable(amount) {
  const cents = Math.round(Number(amount)*100);
  if (!Number.isSafeInteger(cents) || cents <= 0) throw new Error('Invalid booking amount');
  return cents + fee;
}
function summary(booking) {
  const total = payable(booking.total_amount);
  const pax = Number(booking.total_pax);
  const counts = booking.pax_details;
  const result = { pax, subtotal:total-fee, fee, total, lines:[] };
  // Older bookings retain their stored amount without applying current discounts.
  if (!counts) return result;
  const check = buffet.totals(counts);
  if (!check || check.pax !== pax) throw new Error('Invalid guest counts');
  if (check.cents !== result.subtotal) return result;
  for (const [key,item] of Object.entries(buffet.tickets)) {
    const quantity = counts[key];
    if (!quantity) continue;
    result.lines.push({label:item.label,quantity,unit:item.cents,
      earlyBird:item.regular > item.cents,amount:quantity*item.cents});
  }
  return result;
}
module.exports = {payable,summary};
