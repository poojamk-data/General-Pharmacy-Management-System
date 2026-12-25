const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const money = n => Math.round(n * 100) / 100;
const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const icons = { 'Pain Relief': '💊', 'Vitamins': '🍊', 'Wellness': '🥤', 'First Aid': '🩹', 'Personal Care': '🧴' };
let db = load(), category = 'All';
const cart = {}; // medicine id -> quantity
const available = () => db.medicines.filter(m => m.expiry >= today && +m.quantity > 0);

function change(id, step) {
  const m = available().find(x => x.id === id);
  const q = Math.min((cart[id] || 0) + step, m ? +m.quantity : 0);
  if (q > 0) cart[id] = q; else delete cart[id];
  draw();
}

function draw() {
  const list = available(), text = $('find').value.toLowerCase();
  $('cats').innerHTML = ['All', ...new Set(list.map(m => m.category))]
    .map(c => `<button class="${c === category ? 'on' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
  $('products').innerHTML = list.filter(m => (category === 'All' || m.category === category) && m.name.toLowerCase().includes(text))
    .map(m => `<div class="card"><div class="pic">${icons[m.category] || '⚕️'}</div><h3>${esc(m.name)}</h3><small>${esc(m.company)}</small>
      <b>₹${esc(m.price)}</b><button data-add="${m.id}">Add to cart</button></div>`).join('') || '<p>No products found.</p>';

  const lines = list.filter(m => cart[m.id]);
  const sub = lines.reduce((s, m) => s + m.price * cart[m.id], 0), gst = money(sub * db.settings.gst / 100);
  $('items').innerHTML = lines.length ? lines.map(m => `<p>${esc(m.name)}<br>₹${esc(m.price)} × ${cart[m.id]}
      <button data-less="${m.id}">−</button> <button data-add="${m.id}">+</button></p>`).join('') +
      `<p>Subtotal ₹${money(sub)}<br>GST ₹${gst}<br><b>Total ₹${money(sub + gst)}</b></p>` : '<p>Your cart is empty.</p>';
  $('count').textContent = lines.reduce((s, m) => s + cart[m.id], 0);
}

document.addEventListener('click', e => {
  const d = e.target.dataset;
  if (d.add) change(+d.add, 1);
  if (d.less) change(+d.less, -1);
  if (d.cat) { category = d.cat; draw(); }
});
$('find').oninput = draw;
$('cartBtn').onclick = () => $('drawer').hidden = false;
$('close').onclick = () => $('drawer').hidden = true;

$('checkout').onsubmit = e => {
  e.preventDefault();
  db = load(); // latest stock
  const ids = Object.keys(cart).map(Number);
  if (!ids.length) return alert('Your cart is empty.');
  if (ids.some(id => !available().some(m => m.id === id && +m.quantity >= cart[id]))) {
    ids.forEach(id => delete cart[id]); draw();
    return alert('Stock has changed. Please add your items again.');
  }
  let sub = 0;
  ids.forEach(id => {
    const m = db.medicines.find(x => x.id === id);
    sub += m.price * cart[id];
    m.quantity -= cart[id];
    delete cart[id];
  });
  const gst = money(sub * db.settings.gst / 100);
  const order = { no: db.bills.length + 1, date: today, ...Object.fromEntries(new FormData(e.target)), discount: 0, gst, total: money(sub + gst) };
  db.bills.push(order);
  localStorage.setItem('pharmacy', JSON.stringify(db));
  e.target.reset(); draw(); $('drawer').hidden = true;
  alert(`Order #${order.no} placed. Total ₹${order.total}, cash on delivery.`);
};
addEventListener('storage', () => { db = load(); draw(); });
draw();
