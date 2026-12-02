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

    // Gambar stok dari Unsplash berdasarkan kategori atau nama
    const getImageUrl = (item) => {
      const keywords = item.kategori.toLowerCase().includes('kopi') ? 'coffee' : 
                       item.kategori.toLowerCase().includes('makanan') ? 'pastry' : 'drink';
      return `https://source.unsplash.com/400x300/?${keywords},${item.nama.replace(/\s+/g, '-')}`;
    };

    const cards = menuItems.map(item => `
      <div class="card">
        <div class="card-img" style="background-image: url('${getImageUrl(item)}'); background-size: cover; background-position: center; height: 200px;"></div>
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
            --primary: #4A2C2A;
            --secondary: #D4A373;
            --bg-color: #FEFAE0;
            --text-dark: #2B211C;
            --text-light: #6B5B53;
          }
          * { margin: 0; padding: 0; box-sizing: border-box; font-family: 'Poppins', sans-serif; }
          body { background-color: var(--bg-color); color: var(--text-dark); }
          header { background: var(--primary); color: white; padding: 1rem 5%; display: flex; justify-content: space-between; align-items: center; position: sticky; top: 0; z-index: 100; }
          header h1 { font-family: 'Playfair Display', serif; font-size: 1.8rem; }
          nav a { color: white; text-decoration: none; margin-left: 2rem; font-size: 0.9rem; font-weight: 300; }
          .hero { display: flex; align-items: center; justify-content: space-between; padding: 5rem 5%; background: linear-gradient(135deg, #f3e5d8 0%, #FEFAE0 100%); }
          .hero-text { max-width: 50%; }
          .hero-text h2 { font-family: 'Playfair Display', serif; font-size: 3.5rem; line-height: 1.2; margin-bottom: 1rem; color: var(--primary); }
          .hero-text p { color: var(--text-light); margin-bottom: 2rem; font-size: 1.1rem; }
          .btn-primary { background: var(--primary); color: white; padding: 0.8rem 2rem; border: none; border-radius: 5px; font-size: 1rem; cursor: pointer; text-decoration: none; display: inline-block; }
          .hero-image { width: 45%; border-radius: 50% 20% 50% 20%; box-shadow: 20px 20px 0 var(--secondary); }
          .about { padding: 5rem 5%; text-align: center; background: white; }
          .about h3 { font-family: 'Playfair Display', serif; font-size: 2.5rem; color: var(--primary); margin-bottom: 1rem; }
          .about p { max-width: 700px; margin: 0 auto; color: var(--text-light); line-height: 1.8; }
          .menu-container { padding: 5rem 5%; }
          .section-title { text-align: center; font-family: 'Playfair Display', serif; font-size: 2.5rem; color: var(--primary); margin-bottom: 3rem; }
          .menu-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 2rem; }
          .card { background: white; border-radius: 15px; overflow: hidden; box-shadow: 0 10px 20px rgba(0,0,0,0.05); transition: transform 0.3s; }
          .card:hover { transform: translateY(-10px); }
          .card-body { padding: 1.5rem; }
          .category { background: var(--secondary); color: var(--primary); padding: 0.2rem 0.8rem; border-radius: 20px; font-size: 0.7rem; font-weight: 600; text-transform: uppercase; }
          .card h3 { font-family: 'Playfair Display', serif; margin: 1rem 0 0.5rem; font-size: 1.4rem; }
          .desc { color: var(--text-light); font-size: 0.9rem; margin-bottom: 1rem; }
          .card-footer { display: flex; justify-content: space-between; align-items: center; }
          .price { font-weight: 600; font-size: 1.2rem; color: var(--primary); }
          .add-btn { background: var(--primary); color: white; border: none; padding: 0.5rem 1rem; border-radius: 5px; cursor: pointer; transition: 0.2s; }
          .add-btn:hover { background: #331e1c; }
          .cart { background: white; border-radius: 15px; padding: 2rem; box-shadow: 0 10px 20px rgba(0,0,0,0.05); height: fit-content; position: sticky; top: 100px; }
          .cart h2 { font-family: 'Playfair Display', serif; margin-bottom: 1.5rem; color: var(--primary); }
          .cart-items { margin-bottom: 1.5rem; max-height: 250px; overflow-y: auto; }
          .cart-item { display: flex; justify-content: space-between; margin-bottom: 0.8rem; font-size: 0.9rem; }
          .cart-total { display: flex; justify-content: space-between; font-weight: 600; border-top: 1px solid #eee; padding-top: 1rem; margin-bottom: 1.5rem; font-size: 1.2rem; }
          .form-group { margin-bottom: 1rem; }
          .form-group input { width: 100%; padding: 0.8rem; border: 1px solid #ddd; border-radius: 5px; font-family: 'Poppins', sans-serif; }
          .checkout-btn { width: 100%; background: var(--primary); color: white; border: none; padding: 1rem; border-radius: 5px; cursor: pointer; font-weight: 600; font-size: 1rem; }
          .checkout-btn:disabled { opacity: 0.5; cursor: not-allowed; }
          .status { margin-top: 1rem; font-size: 0.9rem; text-align: center; }
          .success { color: #2e7d32; }
          .error { color: #c62828; }
          @media (max-width: 900px) { .hero { flex-direction: column; text-align: center; } .hero-text { max-width: 100%; margin-bottom: 2rem; } .hero-image { width: 80%; } }
          @media (max-width: 768px) { .container { grid-template-columns: 1fr; } .cart { position: static; margin-top: 2rem; } }
        </style>
      </head>
      <body>
        <header>
          <h1>Warung Kopi</h1>
          <nav><a href="#home">Home</a><a href="#about">About</a><a href="#menu">Menu</a></nav>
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

        <div class="container menu-container" id="menu" style="display: grid; grid-template-columns: 1fr 350px; gap: 3rem; max-width: 1400px; margin: 0 auto;">
          <div>
            <h2 class="section-title" style="text-align: left; margin-bottom: 2rem;">Menu Pilihan</h2>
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

app.listen(PORT, '0.0.0.0', () => {
  console.log('Running on ' + PORT);
});
