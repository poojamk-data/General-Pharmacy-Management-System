const $ = id => document.getElementById(id);
let db = load();
let cart = [];
addEventListener('storage', () => db = load());
const save = () => localStorage.setItem('pharmacy', JSON.stringify(db));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const today = (d = new Date()) => new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const low = m => +m.quantity <= 10;
const expired = m => m.expiry < today();
const money = n => Math.round(n * 100) / 100;

const fields = {
  medicines: ['name', 'category', 'company', 'batch', 'mfg', 'expiry', 'purchasePrice', 'price', 'quantity', 'rack'],
  customers: ['name', 'phone', 'email', 'address', 'gender'],
  suppliers: ['name', 'company', 'phone', 'email', 'address'],
  employees: ['name', 'position', 'phone', 'email', 'salary', 'address']
};
const types = { mfg: 'date', expiry: 'date', purchasePrice: 'number', price: 'number', quantity: 'number', salary: 'number', gst: 'number', email: 'email', phone: 'tel', password: 'password' };
const input = (f, v = '') => `<label>${f}<input name="${f}" type="${types[f] || 'text'}" value="${esc(v)}" required
  ${types[f] === 'number' ? `min="0" step="${f === 'quantity' ? 1 : 0.01}"` : ''} ${f === 'phone' ? 'pattern="[0-9]{10}"' : ''}></label>`;
const table = (cols, rows) => `<div class="scroll"><table><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr>
  ${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}">No records</td></tr>`}</table></div>`;
const records = (list, cols) => table(cols, list.map(x => cols.map(c => esc(x[c]))));
const searchBox = '<input id="search" placeholder="Search...">';
function bindSearch() {
  $('search').oninput = e => document.querySelectorAll('#view tr').forEach((tr, i) =>
    tr.hidden = i > 0 && !tr.textContent.toLowerCase().includes(e.target.value.toLowerCase()));
}

function crud(type, editId) {
  const cols = fields[type], old = db[type].find(x => x.id === editId) || {};
  $('view').innerHTML = `<form class="form" id="f">${cols.map(f => input(f, old[f])).join('')}
    <button>${editId ? 'Update' : 'Add'}</button><button type="button" id="clear">Clear</button></form>${searchBox}` +
    table(['ID', ...cols, 'Actions'], db[type].map(x => [x.id, ...cols.map(c => esc(x[c])),
      `<button data-edit="${x.id}">Edit</button> <button data-del="${x.id}">Delete</button>`]));
  $('f').onsubmit = e => {
    e.preventDefault();
    const item = Object.fromEntries(new FormData(e.target));
    if (type === 'medicines' && item.expiry <= item.mfg) return alert('Expiry date must be after manufacturing date.');
    if (editId) Object.assign(old, item);
    else db[type].push({ id: Date.now(), ...item });
    save(); crud(type);
  };
  $('clear').onclick = () => crud(type);
  $('view').querySelectorAll('[data-edit]').forEach(b => b.onclick = () => crud(type, +b.dataset.edit));
  $('view').querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    if (!confirm('Delete this record?')) return;
    db[type] = db[type].filter(x => x.id !== +b.dataset.del);
    save(); crud(type);
  });
  bindSearch();
}

function billing() {
  const stock = db.medicines.filter(m => !expired(m) && +m.quantity > 0);
  const sub = cart.reduce((s, i) => s + i.qty * i.price, 0);
  $('view').innerHTML = `<div class="form"><label>Medicine<select id="med">${stock.map(m => `<option value="${m.id}">${esc(m.name)} (₹${esc(m.price)}, ${esc(m.quantity)} left)</option>`).join('')}</select></label>
    <label>Quantity<input id="qty" type="number" min="1" value="1"></label><button id="add">Add to bill</button></div>` +
    table(['Medicine', 'Qty', 'Price', 'Amount'], cart.map(i => [esc(i.name), i.qty, i.price, money(i.qty * i.price)])) +
    `<p><b>Subtotal: ₹${money(sub)}</b></p><div class="form"><label>Customer<input id="cust"></label>
    <label>Discount %<input id="disc" type="number" min="0" max="100" value="0"></label>
    <button id="make">Generate invoice</button><button id="empty">Clear bill</button></div>`;
  $('add').onclick = () => {
    const m = stock.find(x => x.id === +$('med').value), q = +$('qty').value;
    if (!m || !Number.isInteger(q) || q < 1) return alert('Choose a medicine and a valid quantity.');
    const line = cart.find(i => i.id === m.id);
    if (q + (line ? line.qty : 0) > +m.quantity) return alert('Not enough stock.');
    if (line) line.qty += q; else cart.push({ id: m.id, name: m.name, price: +m.price, qty: q });
    billing();
  };
  $('empty').onclick = () => { cart = []; billing(); };
  $('make').onclick = () => {
    const customer = $('cust').value.trim(), rate = +$('disc').value;
    if (!cart.length || !customer || rate < 0 || rate > 100) return alert('Add items, a customer name and a discount from 0 to 100.');
    if (cart.some(i => !stock.some(m => m.id === i.id && +m.quantity >= i.qty))) return alert('Stock has changed. Clear the bill and add again.');
    const discount = money(sub * rate / 100), gst = money((sub - discount) * db.settings.gst / 100);
    const bill = { no: db.bills.length + 1, date: today(), customer, discount, gst, total: money(sub - discount + gst) };
    cart.forEach(i => db.medicines.find(m => m.id === i.id).quantity -= i.qty);
    db.bills.push(bill); save();
    const s = db.settings;
    $('view').innerHTML = `<h3>${esc(s.pharmacy)}</h3><p>${esc(s.address)} | ${esc(s.contact)} | GSTIN: ${esc(s.gstNo)}</p>
      <p>Bill No: ${bill.no} | Date: ${bill.date} | Customer: ${esc(customer)}</p>` +
      table(['Medicine', 'Qty', 'Price', 'Amount'], cart.map(i => [esc(i.name), i.qty, i.price, money(i.qty * i.price)])) +
      `<p>Discount: ₹${discount} | GST: ₹${gst}</p><h3>Grand Total: ₹${bill.total}</h3><button onclick="print()">Print</button>`;
    cart = [];
  };
}

const billCols = ['no', 'date', 'customer', 'phone', 'address', 'discount', 'gst', 'total'];
const pages = {
  Dashboard() {
    const sales = db.bills.filter(b => b.date === today());
    const cards = [['Medicines', db.medicines.length], ['Customers', db.customers.length], ['Suppliers', db.suppliers.length],
      ['Employees', db.employees.length], ['Sales Today', '₹' + money(sales.reduce((s, b) => s + b.total, 0))],
      ['Total Revenue', '₹' + money(db.bills.reduce((s, b) => s + b.total, 0))],
      ['Low Stock', db.medicines.filter(low).length], ['Expired', db.medicines.filter(expired).length]];
    $('view').innerHTML = `<div class="cards">${cards.map(c => `<div class="card">${c[0]}<b>${c[1]}</b></div>`).join('')}</div>
      <h3>Recent Bills</h3>` + records(db.bills.slice(-5).reverse(), billCols);
  },
  Medicines: () => crud('medicines'),
  Billing: billing,
  Customers: () => crud('customers'),
  Suppliers: () => crud('suppliers'),
  Employees: () => crud('employees'),
  Stock() {
    $('view').innerHTML = searchBox + table(['Medicine', 'Quantity', 'Expiry', 'Status'], db.medicines.map(m =>
      [esc(m.name), esc(m.quantity), esc(m.expiry), expired(m) ? '⛔ Expired' : low(m) ? '⚠️ Low stock' : '✅ OK'])) +
      '<p>To change stock, edit the medicine in Medicines.</p>';
    bindSearch();
  },
  Reports() {
    const med = list => records(list, fields.medicines);
    const reports = {
      'Daily Sales': () => records(db.bills.filter(b => b.date === today()), billCols),
      'Monthly Sales': () => records(db.bills.filter(b => b.date.startsWith(today().slice(0, 7))), billCols),
      'Medicines': () => med(db.medicines), 'Low Stock': () => med(db.medicines.filter(low)), 'Expired': () => med(db.medicines.filter(expired)),
      'Customers': () => records(db.customers, fields.customers), 'Suppliers': () => records(db.suppliers, fields.suppliers),
      'Employees': () => records(db.employees, fields.employees)
    };
    $('view').innerHTML = `<div class="form"><select id="type">${Object.keys(reports).map(k => `<option>${k}</option>`).join('')}</select><button onclick="print()">Print</button></div><div id="out"></div>`;
    const show = () => $('out').innerHTML = `<h3>${$('type').value} Report</h3>` + reports[$('type').value]();
    $('type').onchange = show; show();
  },
  Settings() {
    $('view').innerHTML = `<form class="form" id="f">${Object.entries(db.settings).map(([k, v]) => input(k, v)).join('')}<button>Save</button></form>`;
    $('f').onsubmit = e => { e.preventDefault(); Object.assign(db.settings, Object.fromEntries(new FormData(e.target))); save(); alert('Saved.'); };
  },
  Logout() { if (confirm('Log out?')) location.reload(); }
};

function open_(name) {
  if (name !== 'Logout') $('title').textContent = name;
  pages[name]();
}
Object.keys(pages).forEach(name => {
  const b = document.createElement('button');
  b.textContent = name; b.onclick = () => open_(name); $('nav').append(b);
});
$('show').onchange = e => $('pass').type = e.target.checked ? 'text' : 'password';
$('loginForm').onsubmit = e => {
  e.preventDefault();
  if ($('user').value !== db.settings.username || $('pass').value !== db.settings.password) return alert('Wrong username or password.');
  $('login').hidden = true; $('app').hidden = false; open_('Dashboard');
};
setInterval(() => $('clock').textContent = `👤 ${db.settings.username} | ${new Date().toLocaleString()}`, 1000);
