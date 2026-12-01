cat > index.js << 'EOF'
const express = require('express');
const { Pool } = require('pg');
const app = express();
const PORT = process.env.PORT || 3000;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

app.use(express.json());

// API untuk mengambil menu
app.get('/api/menu', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM menu ORDER BY kategori, nama');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// API untuk membuat pesanan
app.post('/api/order', async (req, res) => {
  const { nama_pemesan, no_meja, items } = req.body;
  try {
    const client = await pool.connect();
    await client.query('BEGIN');
    const orderResult = await client.query(
      'INSERT INTO orders (nama_pemesan, no_meja, total_harga) VALUES ($1, $2, 0) RETURNING id',
      [nama_pemesan, no_meja]
    );
    const orderId = orderResult.rows[0].id;
    let total = 0;
    for (const item of items) {
      const menu = await client.query('SELECT harga FROM menu WHERE id = $1', [item.id]);
      const harga = menu.rows[0].harga;
      total += harga * item.quantity;
      await client.query(
        'INSERT INTO order_items (order_id, menu_id, quantity, harga_satuan, subtotal) VALUES ($1, $2, $3, $4, $5)',
        [orderId, item.id, item.quantity, harga, harga * item.quantity]
      );
    }
    await client.query('UPDATE orders SET total_harga = $1 WHERE id = $2', [total, orderId]);
    await client.query('COMMIT');
    res.status(201).json({ order_id: orderId, total_harga: total });
  } catch (err) {
    await pool.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  }
});

// Halaman utama (HTML + CSS + JS dalam satu file)
app.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM menu ORDER BY kategori, nama');
    const menuItems = result.rows;

    const cards = menuItems.map(item => `
      <div class="card">
        <div class="card-image" style="background-color: #f3e5d8; display: flex; align-items: center; justify-content: center; height: 150px; color: #8b5a2b; font-size: 3rem;">☕</div>
        <div class="card-body">
          <span class="category">${item.kategori}</span>
          <h3>${item.nama}</h3>
          <p class="desc">${item.deskripsi || 'Disiapkan segar untukmu.'}</p>
          <div class="card-footer">
            <span class="price">Rp ${item.harga.toLocaleString('id-ID')}</span>
            <button class="add-btn" data-id="${item.id}" data-nama="${item.nama}" data-harga="${item.harga}">+ Tambah</button>
          </div>
        </div>
      </div>
    `).join('');

    const html = `
      <!DOCTYPE html>
      <html lang="id">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Warung Kopi</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; font-family: 'Segoe UI', sans-serif; }
          body { background: #f7f1e8; color: #2b211c; }
          header { background: #2b211c; color: #fffaf3; padding: 1.5rem; text-align: center; }
          header h1 { font-size: 2.5rem; }
          .container { max-width: 1200px; margin: 2rem auto; padding: 0 1rem; display: grid; grid-template-columns: 1fr 350px; gap: 2rem; }
          .menu-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 1.5rem; }
          .card { background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
          .card-body { padding: 1rem; }
          .category { background: #f1e5d8; color: #684633; padding: 0.2rem 0.6rem; border-radius: 20px; font-size: 0.7rem; font-weight: bold; text-transform: uppercase; }
          .card h3 { margin: 0.5rem 0; font-size: 1.1rem; }
          .desc { color: #887c72; font-size: 0.85rem; margin-bottom: 0.8rem; }
          .card-footer { display: flex; justify-content: space-between; align-items: center; }
          .price { font-weight: bold; color: #c68b55; }
          .add-btn { background: #684633; color: white; border: none; padding: 0.4rem 0.8rem; border-radius: 6px; cursor: pointer; }
          .cart { background: white; border-radius: 12px; padding: 1.5rem; box-shadow: 0 4px 12px rgba(0,0,0,0.05); height: fit-content; position: sticky; top: 2rem; }
          .cart h2 { margin-bottom: 1rem; font-size: 1.3rem; }
          .cart-items { margin-bottom: 1rem; max-height: 200px; overflow-y: auto; }
          .cart-item { display: flex; justify-content: space-between; margin-bottom: 0.5rem; font-size: 0.9rem; }
          .cart-total { display: flex; justify-content: space-between; font-weight: bold; border-top: 1px solid #eee; padding-top: 1rem; margin-bottom: 1rem; }
          .form-group { margin-bottom: 0.8rem; }
          .form-group input { width: 100%; padding: 0.6rem; border: 1px solid #ddd; border-radius: 6px; }
          .checkout-btn { width: 100%; background: #684633; color: white; border: none; padding: 0.8rem; border-radius: 6px; cursor: pointer; font-weight: bold; }
          .checkout-btn:disabled { opacity: 0.5; cursor: not-allowed; }
          .status { margin-top: 0.5rem; font-size: 0.85rem; text-align: center; }
          .success { color: #55745c; }
          .error { color: #b44336; }
          @media (max-width: 768px) { .container { grid-template-columns: 1fr; } .cart { position: static; } }
        </style>
      </head>
      <body>
        <header><h1>Warung Kopi</h1><p>Menu Pilihan Terbaik</p></header>
        <div class="container">
          <div class="menu-grid" id="menu-grid">${cards}</div>
          <div class="cart">
            <h2>Keranjang</h2>
            <div class="cart-items" id="cart-items"><p style="color:#999;font-size:0.9rem;">Belum ada item.</p></div>
            <div class="cart-total"><span>Total</span><span id="cart-total">Rp 0</span></div>
            <form id="order-form">
              <div class="form-group"><input type="text" id="nama" placeholder="Nama Pemesan" required></div>
              <div class="form-group"><input type="text" id="meja" placeholder="Nomor Meja" required></div>
              <button type="submit" class="checkout-btn" id="checkout-btn" disabled>Pesan Sekarang</button>
              <div class="status" id="status"></div>
            </form>
          </div>
        </div>
        <script>
          let cart = [];
          const cartItemsEl = document.getElementById('cart-items');
          const cartTotalEl = document.getElementById('cart-total');
          const checkoutBtn = document.getElementById('checkout-btn');
          const statusEl = document.getElementById('status');

          function renderCart() {
            if (cart.length === 0) {
              cartItemsEl.innerHTML = '<p style="color:#999;font-size:0.9rem;">Belum ada item.</p>';
              cartTotalEl.textContent = 'Rp 0';
              checkoutBtn.disabled = true;
              return;
            }
            cartItemsEl.innerHTML = cart.map(item => \`
              <div class="cart-item"><span>\${item.nama} (x\${item.quantity})</span><span>Rp \${(item.harga * item.quantity).toLocaleString('id-ID')}</span></div>
            \`).join('');
            const total = cart.reduce((sum, item) => sum + item.harga * item.quantity, 0);
            cartTotalEl.textContent = \`Rp \${total.toLocaleString('id-ID')}\`;
            checkoutBtn.disabled = false;
          }

          document.querySelectorAll('.add-btn').forEach(btn => {
            btn.addEventListener('click', () => {
              const id = btn.dataset.id;
              const nama = btn.dataset.nama;
              const harga = parseInt(btn.dataset.harga);
              const existing = cart.find(i => i.id === id);
              if (existing) existing.quantity += 1;
              else cart.push({ id, nama, harga, quantity: 1 });
              renderCart();
            });
          });

          document.getElementById('order-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const nama = document.getElementById('nama').value;
            const meja = document.getElementById('meja').value;
            if (!nama || !meja || cart.length === 0) return;
            checkoutBtn.disabled = true;
            checkoutBtn.textContent = 'Mengirim...';
            try {
              const res = await fetch('/api/order', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nama_pemesan: nama, no_meja: meja, items: cart.map(i => ({ id: i.id, quantity: i.quantity })) })
              });
              const data = await res.json();
              if (!res.ok) throw new Error(data.error || 'Gagal');
              statusEl.className = 'status success';
              statusEl.textContent = \`Pesanan #\${data.order_id} berhasil! Total Rp \${data.total_harga.toLocaleString('id-ID')}\`;
              cart = [];
              renderCart();
              e.target.reset();
            } catch (err) {
              statusEl.className = 'status error';
              statusEl.textContent = err.message;
            } finally {
              checkoutBtn.textContent = 'Pesan Sekarang';
              checkoutBtn.disabled = false;
            }
          });
        </script>
      </body>
      </html>
    `;
    res.send(html);
  } catch (err) {
    res.status(500).send('Error: ' + err.message);
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log('Running on ' + PORT);
});
EOF
