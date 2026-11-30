require("dotenv").config();

const express = require("express");
const path = require("path");
const { Pool } = require("pg");

const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL belum diatur. Buat file .env dan isi DATABASE_URL.");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Aktifkan PGSSL=true untuk layanan PostgreSQL cloud yang membutuhkan SSL.
  ssl: process.env.PGSSL === "true" ? { rejectUnauthorized: false } : undefined
});

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

// Mengambil seluruh menu.
app.get("/api/menu", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, nama, harga, kategori, deskripsi, gambar_url
       FROM menu
       ORDER BY kategori, nama`
    );
    res.json(result.rows);
  } catch (error) {
    console.error("GET /api/menu:", error);
    res.status(500).json({ message: "Gagal mengambil data menu." });
  }
});

// Membuat pesanan dan detailnya dalam satu transaksi.
app.post("/api/order", async (req, res) => {
  const { nama_pemesan, no_meja, items } = req.body || {};

  if (typeof nama_pemesan !== "string" || !nama_pemesan.trim()) {
    return res.status(400).json({ message: "Nama pemesan wajib diisi." });
  }
  if (typeof no_meja !== "string" && typeof no_meja !== "number") {
    return res.status(400).json({ message: "Nomor meja wajib diisi." });
  }
  if (!String(no_meja).trim()) {
    return res.status(400).json({ message: "Nomor meja wajib diisi." });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: "Keranjang masih kosong." });
  }
  if (nama_pemesan.trim().length > 120 || String(no_meja).trim().length > 20) {
    return res.status(400).json({ message: "Nama atau nomor meja terlalu panjang." });
  }

  // Validasi ID dan quantity di server; harga selalu diambil dari database.
  const normalizedItems = [];
  for (const item of items) {
    const id = Number(item?.id);
    const quantity = Number(item?.quantity);
    if (!Number.isInteger(id) || id <= 0 ||
        !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      return res.status(400).json({
        message: "Data item tidak valid. Quantity harus antara 1 sampai 99."
      });
    }
    normalizedItems.push({ id, quantity });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const ids = [...new Set(normalizedItems.map((item) => item.id))];
    const menuResult = await client.query(
      "SELECT id, nama, harga FROM menu WHERE id = ANY($1::int[])",
      [ids]
    );

    if (menuResult.rows.length !== ids.length) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "Ada menu yang sudah tidak tersedia." });
    }

    const menuById = new Map(menuResult.rows.map((row) => [row.id, row]));
    let totalHarga = 0;

    const orderResult = await client.query(
      `INSERT INTO orders (nama_pemesan, no_meja, total_harga)
       VALUES ($1, $2, 0)
       RETURNING id`,
      [nama_pemesan.trim(), String(no_meja).trim()]
    );
    const orderId = orderResult.rows[0].id;

    for (const item of normalizedItems) {
      const menu = menuById.get(item.id);
      const hargaSatuan = Number(menu.harga);
      const subtotal = hargaSatuan * item.quantity;
      totalHarga += subtotal;

      await client.query(
        `INSERT INTO order_items
         (order_id, menu_id, quantity, harga_satuan, subtotal)
         VALUES ($1, $2, $3, $4, $5)`,
        [orderId, item.id, item.quantity, hargaSatuan, subtotal]
      );
    }

    await client.query(
      "UPDATE orders SET total_harga = $1 WHERE id = $2",
      [totalHarga, orderId]
    );

    await client.query("COMMIT");
    return res.status(201).json({
      message: "Pesanan berhasil dibuat.",
      order_id: orderId,
      total_harga: totalHarga
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("POST /api/order:", error);
    return res.status(500).json({ message: "Pesanan gagal disimpan. Coba lagi." });
  } finally {
    client.release();
  }
});

app.get("/api/health", (req, res) => res.json({ status: "ok" }));

app.listen(PORT, () => {
  console.log(`Warung Kopi berjalan di http://localhost:${PORT}`);
});

process.on("SIGINT", async () => {
  await pool.end();
  process.exit(0);
});
