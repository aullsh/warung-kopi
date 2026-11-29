const express = require('express');
const { Pool } = require('pg');
const app = express();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

app.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM menu');
    const menuHtml = result.rows.map(item => `<li>${item.nama} - Rp${item.harga}</li>`).join('');
    res.send(`<h1>Warung Kopi</h1><ul>${menuHtml}</ul>`);
  } catch (err) {
    res.status(500).send('Error: ' + err.message);
  }
});

app.listen(3000, '0.0.0.0', () => {
  console.log('Running on 3000');
});
