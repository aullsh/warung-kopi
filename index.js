const express = require('express');
const { Pool } = require('pg');
const app = express();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

app.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM menu');
    
    // Membuat kartu menu dalam format HTML
    const menuCards = result.rows.map(item => `
      <div class="card">
        <h3>${item.nama}</h3>
        <p class="price">Rp ${item.harga.toLocaleString('id-ID')}</p>
        <span class="category">${item.kategori}</span>
      </div>
    `).join('');

    // Template HTML lengkap dengan CSS
    const html = `
      <!DOCTYPE html>
      <html lang="id">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Warung Kopi</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; }
          body { background-color: #f4f4f9; color: #333; }
          header { background-color: #2c3e50; color: white; padding: 2rem; text-align: center; }
          header h1 { font-size: 2.5rem; }
          header p { font-size: 1.2rem; margin-top: 0.5rem; }
          .container { max-width: 1000px; margin: 2rem auto; padding: 0 1rem; }
          .menu-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 1.5rem; }
          .card { background: white; border-radius: 10px; padding: 1.5rem; box-shadow: 0 4px 6px rgba(0,0,0,0.1); transition: transform 0.2s; }
          .card:hover { transform: translateY(-5px); }
          .card h3 { color: #2c3e50; margin-bottom: 0.5rem; }
          .price { font-size: 1.5rem; font-weight: bold; color: #e67e22; margin-bottom: 0.5rem; }
          .category { display: inline-block; background-color: #ecf0f1; color: #7f8c8d; padding: 0.3rem 0.8rem; border-radius: 20px; font-size: 0.9rem; }
          footer { text-align: center; padding: 2rem; color: #7f8c8d; margin-top: 2rem; }
        </style>
      </head>
      <body>
        <header>
          <h1>Warung Kopi</h1>
          <p>Menu Pilihan Terbaik</p>
        </header>
        <div class="container">
          <div class="menu-grid">
            ${menuCards}
          </div>
        </div>
        <footer>
          &copy; 2026 Warung Kopi. Semua hak dilindungi.
        </footer>
      </body>
      </html>
    `;
    res.send(html);
  } catch (err) {
    res.status(500).send('Error: ' + err.message);
  }
});

app.listen(3000, '0.0.0.0', () => {
  console.log('Running on 3000');
});
