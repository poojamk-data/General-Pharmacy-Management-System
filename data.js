// Shared by the store (index.html) and the admin panel (admin.html)
function load() {
  const data = JSON.parse(localStorage.getItem('pharmacy')) || { medicines: [], customers: [], suppliers: [], employees: [], bills: [],
    settings: { pharmacy: 'General Pharmacy', address: 'Main Road', contact: '9999999999', email: 'info@pharmacy.com', gstNo: 'DEMO', gst: 5, username: 'admin', password: 'admin123' } };
  if (!data.seeded && !data.medicines.length) {
    data.medicines = [['Paracetamol 500mg', 'Pain Relief', 30], ['Pain Relief Gel', 'Pain Relief', 95], ['Vitamin C Tablets', 'Vitamins', 120],
      ['Multivitamin', 'Vitamins', 250], ['ORS Sachet', 'Wellness', 22], ['Antiseptic Liquid', 'First Aid', 85], ['Bandage Roll', 'First Aid', 40], ['Hand Sanitizer', 'Personal Care', 60]]
      .map(([name, category, price], i) => ({ id: i + 1, name, category, company: 'Demo Pharma', batch: 'B' + (100 + i), mfg: '2026-01-01', expiry: '2028-12-31', purchasePrice: price * 0.7, price, quantity: 50, rack: 'R1' }));
    data.seeded = true;
    localStorage.setItem('pharmacy', JSON.stringify(data));
  }
  return data;
}
