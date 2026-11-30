-- Jalankan file ini sekali pada database PostgreSQL kamu.
CREATE TABLE IF NOT EXISTS menu (
    id SERIAL PRIMARY KEY,
    nama VARCHAR(120) NOT NULL,
    harga INTEGER NOT NULL CHECK (harga >= 0),
    kategori VARCHAR(60) NOT NULL,
    deskripsi TEXT,
    gambar_url TEXT
);

CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    nama_pemesan VARCHAR(120) NOT NULL,
    no_meja VARCHAR(20) NOT NULL,
    total_harga BIGINT NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL DEFAULT 'baru',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    menu_id INTEGER NOT NULL REFERENCES menu(id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    harga_satuan INTEGER NOT NULL CHECK (harga_satuan >= 0),
    subtotal BIGINT NOT NULL CHECK (subtotal >= 0)
);

-- Contoh data awal (hanya ditambahkan jika tabel menu masih kosong).
INSERT INTO menu (nama, harga, kategori, deskripsi, gambar_url)
SELECT v.nama, v.harga, v.kategori, v.deskripsi, v.gambar_url
FROM (VALUES
 ('Kopi Susu Aren', 18000, 'Kopi', 'Espresso, susu segar, dan manis legit gula aren.', '/images/kopi-susu-aren.svg'),
 ('Americano', 15000, 'Kopi', 'Espresso dengan air, ringan dan tetap berkarakter.', '/images/americano.svg'),
 ('Cafe Latte', 22000, 'Kopi', 'Perpaduan espresso dan steamed milk yang lembut.', '/images/cafe-latte.svg'),
 ('Cokelat Hangat', 20000, 'Non Kopi', 'Minuman cokelat creamy untuk teman santai.', '/images/cokelat.svg'),
 ('Croissant', 17000, ' makanan', 'Pastry renyah berlapis dengan aroma butter.', '/images/croissant.svg'),
 ('Pisang Goreng', 16000, ' makanan', 'Pisang goreng hangat dengan taburan gula halus.', '/images/pisang-goreng.svg')
) AS v(nama, harga, kategori, deskripsi, gambar_url)
WHERE NOT EXISTS (SELECT 1 FROM menu);
