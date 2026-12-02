const express = require('express');
const { Pool } = require('pg');
const app = express();
const PORT = process.env.PORT || 3000;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

app.use(express.json());

// --- API ---

// 1. Ambil Menu
app.get('/api/menu', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM menu ORDER BY kategori, nama');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Buat Pesanan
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

// 3. Ambil Daftar Pesanan (Untuk Admin)
app.get('/api/orders', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT o.id, o.nama_pemesan, o.no_meja, o.total_harga, o.created_at,
             json_agg(json_build_object('nama', m.nama, 'qty', oi.quantity, 'subtotal', oi.subtotal)) as items
      FROM orders o
      JOIN order_items oi ON o.id = oi.order_id
      JOIN menu m ON oi.menu_id = m.id
      GROUP BY o.id
      ORDER BY o.created_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- TAMPILAN FRONTEND (HTML & CSS) ---

app.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM menu ORDER BY kategori, nama');
    const menuItems = result.rows;

    // Mapping Gambar Spesifik dari Unsplash
    const getImageUrl = (nama) => {
      const n = nama.toLowerCase();
      if (n.includes('kopi susu')) return 'https://images.unsplash.com/photo-1559525839-b184a4d698c7?ixlib=rb-4.0.3&auto=format&fit=crop&w=500&q=80';
      if (n.includes('americano')) return 'https://images.unsplash.com/photo-1551030173-122aabc4489c?ixlib=rb-4.0.3&auto=format&fit=crop&w=500&q=80';
      if (n.includes('latte')) return 'https://images.unsplash.com/photo-1570968915860-54d5c301fa9f?ixlib=rb-4.0.3&auto=format&fit=crop&w=500&q=80';
      if (n.includes('cokelat')) return 'https://images.unsplash.com/photo-1511381939415-e44015466834?ixlib=rb-4.0.3&auto=format&fit=crop&w=500&q=80';
      if (n.includes('croissant')) return 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?ixlib=rb-4.0.3&auto=format&fit=crop&w=500&q=80';
      if (n.includes('pisang')) return 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?ixlib=rb-4.0.3&auto=format&fit=crop&w=500&q=80';
      return 'https://images.unsplash.com/photo-1497935586351-b67a49e012bf?ixlib=rb-4.0.3&auto=format&fit=crop&w=500&q=80'; // Default Kopi
    };

    const cards = menuItems.map(item => `
      <div class="card">
        <div class="card-img" style="background-image: url('${getImageUrl(item.nama)}');"></div>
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
        <title>Warung Kopi - Teman Terbaik Harimu</title>
        <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=Poppins:wght@300;400;600&display=swap" rel="stylesheet">
        <style>
          :root {
            --primary: #3E2723;
            --secondary: #D84315;
            --accent: #FFB300;
            --bg-color: #FAFAFA;
            --text-dark: #212121;
            --text-light: #757575;
            --card-bg: #FFFFFF;
          }
          * { margin: 0; padding: 0; box-sizing: border-box; font-family: 'Poppins', sans-serif; }
          body { background-color: var(--bg-color); color: var(--text-dark); scroll-behavior: smooth; }
          
          /* Navbar */
          header { background: var(--primary); color: white; padding: 1rem 5%; display: flex; justify-content: space-between; align-items: center; position: sticky; top: 0; z-index: 100; box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
          header h1 { font-family: 'Playfair Display', serif; font-size: 1.8rem; letter-spacing: 1px; }
          nav a { color: white; text-decoration: none; margin-left: 2rem; font-size: 0.9rem; font-weight: 400; transition: 0.3s; }
          nav a:hover { color: var(--accent); }
          
          /* Hero */
          .hero { display: flex; align-items: center; justify-content: space-between; padding: 6rem 5%; background: linear-gradient(135deg, #FFF8E1 0%, #FFECB3 100%); border-bottom-left-radius: 50px; border-bottom-right-radius: 50px; }
          .hero-text { max-width: 50%; }
          .hero-text h2 { font-family: 'Playfair Display', serif; font-size: 3.8rem; line-height: 1.1; margin-bottom: 1.5rem; color: var(--primary); }
          .hero-text p { color: var(--text-light); margin-bottom: 2rem; font-size: 1.1rem; line-height: 1.6; }
          .btn-primary { background: var(--secondary); color: white; padding: 0.8rem 2.5rem; border: none; border-radius: 30px; font-size: 1rem; cursor: pointer; text-decoration: none; display: inline-block; font-weight: 600; transition: 0.3s; box-shadow: 0 4px 15px rgba(216, 67, 21, 0.3); }
          .btn-primary:hover { transform: translateY(-3px); box-shadow: 0 6px 20px rgba(216, 67, 21, 0.4); }
          .hero-image { width: 45%; border-radius: 30% 70% 70% 30% / 30% 30% 70% 70%; box-shadow: -20px 20px 0 var(--accent); object-fit: cover; }
          
          /* About */
          .about { padding: 6rem 5%; text-align: center; background: white; }
          .about h3 { font-family: 'Playfair Display', serif; font-size: 2.5rem; color: var(--primary); margin-bottom: 1rem; }
          .about p { max-width: 700px; margin: 0 auto; color: var(--text-light); line-height: 1.8; font-size: 1.1rem; }
          
          /* Menu */
          .menu-container { padding: 6rem 5%; display: grid; grid-template-columns: 1fr 380px; gap: 3rem; max-width: 1400px; margin: 0 auto; }
          .section-title { font-family: 'Playfair Display', serif; font-size: 2.5rem; color: var(--primary); margin-bottom: 2rem; }
          .menu-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 2rem; }
          .card { background: var(--card-bg); border-radius: 20px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.05); transition: transform 0.3s; display: flex; flex-direction: column; }
          .card:hover { transform: translateY(-10px); }
          .card-img { height: 220px; background-size: cover; background-position: center; }
          .card-body { padding: 1.5rem; display: flex; flex-direction: column; flex: 1; }
          .category { background: #FFF3E0; color: var(--secondary); padding: 0.3rem 1rem; border-radius: 20px; font-size: 0.7rem; font-weight: 600; text-transform: uppercase; width: fit-content; }
          .card h3 { font-family: 'Playfair Display', serif; margin: 1rem 0 0.5rem; font-size: 1.4rem; }
          .desc { color: var(--text-light); font-size: 0.9rem; margin-bottom: 1.5rem; flex: 1; }
          .card-footer { display: flex; justify-content: space-between; align-items: center; }
          .price { font-weight: 700; font-size: 1.2rem; color: var(--primary); }
          .add-btn { background: var(--primary); color: white; border: none; padding: 0.6rem 1.2rem; border-radius: 20px; cursor: pointer; font-weight: 600; transition: 0.2s; }
          .add-btn:hover { background: var(--secondary); }
          
          /* Cart */
          .cart { background: var(--card-bg); border-radius: 20px; padding: 2rem; box-shadow: 0 10px 30px rgba(0,0,0,0.08); height: fit-content; position: sticky; top: 100px; }
          .cart h2 { font-family: 'Playfair Display', serif; margin-bottom: 1.5rem; color: var(--primary); border-bottom: 2px solid #FFF3E0; padding-bottom: 1rem; }
          .cart-items { margin-bottom: 1.5rem; max-height: 250px; overflow-y: auto; }
          .cart-item { display: flex; justify-content: space-between; margin-bottom: 1rem; font-size: 0.95rem; border-bottom: 1px dashed #eee; padding-bottom: 0.5rem; }
          .cart-total { display: flex; justify-content: space-between; font-weight: 700; border-top: 2px solid #FFF3E0; padding-top: 1.5rem; margin-bottom: 1.5rem; font-size: 1.3rem; color: var(--primary); }
          .form-group { margin-bottom: 1rem; }
          .form-group input { width: 100%; padding: 0.8rem 1rem; border: 1px solid #ddd; border-radius: 10px; font-family: 'Poppins', sans-serif; transition: 0.3s; }
          .form-group input:focus { outline: none; border-color: var(--secondary); box-shadow: 0 0 0 3px rgba(216, 67, 21, 0.1); }
          .checkout-btn { width: 100%; background: var(--secondary); color: white; border: none; padding: 1rem; border-radius: 10px; cursor: pointer; font-weight: 600; font-size: 1.1rem; transition: 0.3s; }
          .checkout-btn:hover { background: #BF360C; }
          .checkout-btn:disabled { opacity: 0.5; cursor: not-allowed; }
          .status { margin-top: 1rem; font-size: 0.9rem; text-align: center; font-weight: 600; }
          .success { color: #2E7D32; }
          .error { color: #C62828; }

          @media (max-width: 900px) { .hero { flex-direction: column; text-align: center; padding: 4rem 5%; } .hero-text { max-width: 100%; margin-bottom: 2rem; } .hero-image { width: 80%; } .menu-container { grid-template-columns: 1fr; } .cart { position: static; } }
        </style>
      </head>
      <body>
        <header>
          <h1>Warung Kopi</h1>
          <nav><a href="#home">Home</a><a href="#about">About</a><a href="#menu">Menu</a><a href="/admin" style="color:var(--accent);">Admin</a></nav>
        </header>

        <section class="hero" id="home">
          <div class="hero-text">
            <h2>Elevate Your Coffee Experience</h2>
            <p>Biji kopi segar, rasa kaya, dan racikan sempurna — dikirim ke pintu Anda.</p>
            <a href="#menu" class="btn-primary">Pesan Sekarang</a>
          </div>
          <img src="https://images.unsplash.com/photo-1497935586351-b67a49e012bf?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80" alt="Kopi" class="hero-image">
        </section>

        <section class="about" id="about">
          <h3>Tentang Kami</h3>
          <p>Warung Kopi kami didirikan dengan cinta untuk biji kopi lokal. Setiap cangkir diseduh dengan hati, menggunakan biji pilihan dari petani Indonesia. Kami percaya bahwa kopi bukan hanya minuman, tapi pengalaman yang menghubungkan orang.</p>
        </section>

        <div class="menu-container" id="menu">
          <div>
            <h2 class="section-title">Menu Pilihan</h2>
            <div class="menu-grid" id="menu-grid">${cards}</div>
          </div>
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

// Halaman Admin untuk melihat pesanan
app.get('/admin', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8">
      <title>Admin - Daftar Pesanan</title>
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;600&display=swap" rel="stylesheet">
      <style>
        body { font-family: 'Poppins', sans-serif; background: #FAFAFA; padding: 2rem; color: #212121; }
        h1 { color: #3E2723; }
        .order-card { background: white; padding: 1.5rem; border-radius: 10px; box-shadow: 0 4px 12px rgba(0,0,0,0.05); margin-bottom: 1rem; border-left: 5px solid #D84315; }
        .order-header { display: flex; justify-content: space-between; margin-bottom: 1rem; }
        .order-header strong { font-size: 1.2rem; }
        .order-items { color: #757575; font-size: 0.9rem; }
        .order-total { margin-top: 1rem; font-weight: bold; text-align: right; color: #3E2723; }
      </style>
    </head>
    <body>
      <h1>Daftar Pesanan Masuk</h1>
      <div id="orders-container">Memuat pesanan...</div>
      <script>
        async function loadOrders() {
          try {
            const res = await fetch('/api/orders');
            const orders = await res.json();
            const container = document.getElementById('orders-container');
            if (orders.length === 0) {
              container.innerHTML = '<p>Belum ada pesanan.</p>';
              return;
            }
            container.innerHTML = orders.map(o => \`
              <div class="order-card">
                <div class="order-header">
                  <strong>Pesanan #\${o.id} - \${o.nama_pemesan} (Meja \${o.no_meja})</strong>
                  <span>\${new Date(o.created_at).toLocaleString('id-ID')}</span>
                </div>
                <div class="order-items">
                  \${o.items.map(i => \`\${i.nama} (x\${i.qty})\`).join(', ')}
                </div>
                <div class="order-total">Total: Rp \${o.total_harga.toLocaleString('id-ID')}</div>
              </div>
            \`).join('');
          } catch (err) {
            document.getElementById('orders-container').innerHTML = 'Gagal memuat pesanan.';
          }
        }
        loadOrders();
        setInterval(loadOrders, 10000); // Refresh tiap 10 detik
      </script>
    </body>
    </html>
  `);
});

app.listen(PORT, '0.0.0.0', () => {
  console.log('Running on ' + PORT);
});
