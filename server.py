"""RasaRute shared API and HTTPS-proxy friendly PWA server."""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import time
from contextlib import contextmanager
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Iterator
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent
WEB_ROOT = ROOT / "ios-pwa"
DATA_DIR = Path(os.environ.get("DATA_DIR", ROOT / "server-data"))
DB_PATH = DATA_DIR / "rasarute.sqlite3"
PORT = int(os.environ.get("PORT", "8000"))
HOST = os.environ.get("HOST", "0.0.0.0")
SESSION_SECONDS = 90 * 24 * 60 * 60
PBKDF2_ROUNDS = 260_000
DELIVERY_FEE = 7000
ORDER_STEPS = [
    "Pesanan diterima",
    "Sedang disiapkan",
    "Kurir menuju restoran",
    "Kurir tiba di restoran",
    "Pesanan diambil kurir",
    "Dalam perjalanan mengantar",
    "Kurir tiba di lokasi pengantaran",
    "Selesai diantarkan",
]

RESTAURANTS = [
    (1, "Dago Kitchen", "Nusantara", "Jl. Ir. H. Juanda, Dago", -6.8848, 107.6134, 4.8),
    (2, "Kopi & Nasi Cikapayang", "Kopi, Rice Bowl", "Jl. Cikapayang, Dago", -6.8918, 107.6122, 4.7),
    (3, "Warung Sari Sunda", "Sunda", "Jl. Tubagus Ismail, Coblong", -6.8857, 107.6170, 4.6),
    (4, "Mie Kocok Ciumbuleuit", "Mi, Sup", "Jl. Ciumbuleuit, Hegarmanah", -6.8729, 107.6068, 4.7),
    (5, "Ayam Bakar Taman Sari", "Ayam, Nusantara", "Jl. Tamansari, Bandung Wetan", -6.8990, 107.6087, 4.5),
    (6, "Bowl Sehat Setiabudi", "Sehat, Rice Bowl", "Jl. Setiabudi, Hegarmanah", -6.8739, 107.5968, 4.8),
    (7, "Roti Bakar Ganesha", "Roti, Camilan", "Jl. Ganesha, Coblong", -6.8910, 107.6100, 4.6),
    (8, "Bakso Merapi Dago", "Bakso, Mi", "Jl. Hasanudin, Lebak Gede", -6.8951, 107.6151, 4.5),
    (9, "Sate Maranggi Pahlawan", "Sate, Sunda", "Jl. Pahlawan, Cibeunying Kaler", -6.9002, 107.6303, 4.7),
    (10, "Nasi Goreng Dipatiukur", "Nasi, Chinese", "Jl. Dipatiukur, Lebak Gede", -6.8892, 107.6154, 4.4),
]
FOOD_NAMES = [
    "Nasi Ayam Lengkuas", "Soto Bandung", "Rice Bowl Sambal Matah", "Es Kopi Susu Gula Aren",
    "Nasi Liwet Komplit", "Karedok Segar", "Mie Kocok Spesial", "Batagor Kuah",
    "Ayam Bakar Madu", "Tahu Gejrot", "Bowl Ayam Teriyaki", "Smoothie Pisang",
    "Roti Bakar Cokelat Keju", "Pisang Keju", "Bakso Urat", "Yamin Manis",
    "Sate Maranggi", "Nasi Tutug Oncom", "Nasi Goreng Kampung", "Kwetiau Goreng",
    "Lotek Bandung", "Cuanki Bandung", "Surabi Oncom Pedas", "Seblak Ceker",
    "Kupat Tahu Bandung", "Cireng Bumbu Rujak", "Colenak Peuyeum", "Batagor Bandung",
    "Nasi Timbel Komplit", "Es Goyobod Bandung",
]
FOOD_PRICES = [28000, 30000, 27000, 19000, 32000, 22000, 30000, 24000, 31000, 16000,
               33000, 21000, 23000, 20000, 27000, 26000, 35000, 29000, 25000, 28000,
               24000, 22000, 18000, 25000, 22000, 16000, 20000, 28000, 32000, 18000]
FOOD_EMOJIS = ["🍗", "🍲", "🍚", "🧋", "🍛", "🥗", "🍜", "🥣", "🍗", "🥢", "🥙", "🍌", "🍞", "🍌", "🍲", "🍜", "🍢", "🍱", "🍳", "🍝", "🥗", "🍲", "🥞", "🌶️", "🥜", "🍘", "🍠", "🥟", "🍱", "🥤"]
LOCAL_DESCRIPTIONS = [
    "Sayuran, tahu, dan bumbu kacang khas Sunda.",
    "Bakso, tahu, siomai, dan pangsit dengan kuah kaldu.",
    "Surabi tepung beras dengan topping oncom.",
    "Kerupuk, telur, ceker, dan kuah kencur pedas.",
    "Ketupat, tahu, tauge, dan saus kacang.",
    "Aci goreng kenyal dengan sambal rujak.",
    "Peuyeum bakar dengan kelapa dan gula.",
    "Bakso tahu goreng dengan saus kacang.",
    "Nasi daun pisang, ayam, tahu, tempe, dan lalapan.",
    "Minuman dingin berbahan santan, alpukat, dan hunkwe.",
]


class ApiError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


@contextmanager
def connect() -> Iterator[sqlite3.Connection]:
    db = sqlite3.connect(DB_PATH, timeout=20)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    try:
        with db:
            yield db
    finally:
        db.close()


def initialize() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with connect() as db:
        db.execute("PRAGMA journal_mode=WAL")
        db.executescript("""
        CREATE TABLE IF NOT EXISTS users(
          user_id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          password_salt BLOB NOT NULL,
          password_hash BLOB NOT NULL,
          role TEXT NOT NULL CHECK(role IN ('customer','courier')),
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sessions(
          token_hash TEXT PRIMARY KEY,
          user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
          expires_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS restaurants(
          restaurant_id INTEGER PRIMARY KEY,
          name TEXT NOT NULL,
          category TEXT NOT NULL,
          address TEXT NOT NULL,
          latitude REAL NOT NULL,
          longitude REAL NOT NULL,
          rating REAL NOT NULL,
          open_now INTEGER NOT NULL DEFAULT 1
        );
        CREATE TABLE IF NOT EXISTS foods(
          food_id INTEGER PRIMARY KEY,
          restaurant_id INTEGER NOT NULL REFERENCES restaurants(restaurant_id),
          name TEXT NOT NULL,
          description TEXT NOT NULL,
          price INTEGER NOT NULL,
          emoji TEXT NOT NULL,
          photo TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS orders(
          order_id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL REFERENCES users(user_id),
          restaurant_id INTEGER NOT NULL REFERENCES restaurants(restaurant_id),
          created_at TEXT NOT NULL,
          total INTEGER NOT NULL,
          address TEXT NOT NULL,
          latitude REAL,
          longitude REAL,
          status TEXT NOT NULL,
          courier_id INTEGER REFERENCES users(user_id),
          items_summary TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS order_details(
          detail_id INTEGER PRIMARY KEY AUTOINCREMENT,
          order_id INTEGER NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,
          food_id INTEGER NOT NULL REFERENCES foods(food_id),
          quantity INTEGER NOT NULL,
          price INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS delivery_locations(
          delivery_id INTEGER PRIMARY KEY AUTOINCREMENT,
          order_id INTEGER NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,
          user_id INTEGER NOT NULL REFERENCES users(user_id),
          latitude REAL NOT NULL,
          longitude REAL NOT NULL,
          timestamp TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id, order_id DESC);
        CREATE INDEX IF NOT EXISTS idx_orders_courier ON orders(courier_id, order_id DESC);
        CREATE INDEX IF NOT EXISTS idx_locations_order ON delivery_locations(order_id, delivery_id DESC);
        """)
        db.executemany("INSERT OR IGNORE INTO restaurants VALUES(?,?,?,?,?,?,?,1)", RESTAURANTS)
        foods = []
        for index, name in enumerate(FOOD_NAMES):
            restaurant_id = index // 2 + 1 if index < 20 else index - 19
            description = "Menu pilihan dengan bahan segar." if index < 20 else LOCAL_DESCRIPTIONS[index - 20]
            foods.append((index + 1, restaurant_id, name, description, FOOD_PRICES[index], FOOD_EMOJIS[index], f"./images/food/food-{restaurant_id:02d}.jpg"))
        db.executemany("INSERT OR IGNORE INTO foods VALUES(?,?,?,?,?,?,?)", foods)


def user_from_token(db: sqlite3.Connection, handler: "RasaRuteHandler") -> sqlite3.Row:
    header = handler.headers.get("Authorization", "")
    token = header[7:].strip() if header.lower().startswith("bearer ") else ""
    if not token:
        raise ApiError(401, "Sesi online tidak ditemukan. Masuk kembali.")
    digest = hashlib.sha256(token.encode("utf-8")).hexdigest()
    row = db.execute("SELECT u.*,s.token_hash FROM sessions s JOIN users u ON u.user_id=s.user_id WHERE s.token_hash=? AND s.expires_at>?", (digest, int(time.time()))).fetchone()
    if not row:
        raise ApiError(401, "Sesi online berakhir. Masuk kembali.")
    db.execute("UPDATE sessions SET expires_at=? WHERE token_hash=?", (int(time.time()) + SESSION_SECONDS, digest))
    return row


def issue_session(db: sqlite3.Connection, user_id: int) -> str:
    token = secrets.token_urlsafe(36)
    digest = hashlib.sha256(token.encode("utf-8")).hexdigest()
    db.execute("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)", (digest, user_id, int(time.time()) + SESSION_SECONDS))
    return token


def user_payload(row: sqlite3.Row, token: str) -> dict:
    return {"ok": True, "userId": row["user_id"], "name": row["name"], "email": row["email"], "role": row["role"], "token": token}


def data_payload(db: sqlite3.Connection, user: sqlite3.Row) -> dict:
    restaurants = [dict(row) for row in db.execute("SELECT * FROM restaurants ORDER BY restaurant_id")]
    foods = [dict(row) for row in db.execute("SELECT * FROM foods ORDER BY food_id")]
    if user["role"] == "courier":
        orders_sql = """SELECT o.*,r.name AS restaurant_name,c.name AS courier_name,u.name AS customer_name
          FROM orders o JOIN restaurants r ON r.restaurant_id=o.restaurant_id
          JOIN users u ON u.user_id=o.user_id LEFT JOIN users c ON c.user_id=o.courier_id
          WHERE o.courier_id IS NULL OR o.courier_id=? ORDER BY o.order_id DESC"""
        order_rows = db.execute(orders_sql, (user["user_id"],)).fetchall()
        location_sql = """SELECT * FROM delivery_locations WHERE order_id IN
          (SELECT order_id FROM orders WHERE courier_id=?) ORDER BY delivery_id DESC"""
        locations = [dict(row) for row in db.execute(location_sql, (user["user_id"],))]
    else:
        orders_sql = """SELECT o.*,r.name AS restaurant_name,c.name AS courier_name,u.name AS customer_name
          FROM orders o JOIN restaurants r ON r.restaurant_id=o.restaurant_id
          JOIN users u ON u.user_id=o.user_id LEFT JOIN users c ON c.user_id=o.courier_id
          WHERE o.user_id=? ORDER BY o.order_id DESC"""
        order_rows = db.execute(orders_sql, (user["user_id"],)).fetchall()
        locations = [dict(row) for row in db.execute("""SELECT * FROM delivery_locations WHERE order_id IN
          (SELECT order_id FROM orders WHERE user_id=?) ORDER BY delivery_id DESC""", (user["user_id"],))]
    orders = [dict(row) for row in order_rows]
    couriers = [dict(row) for row in db.execute("SELECT user_id AS courier_id,name FROM users WHERE role='courier' ORDER BY user_id")]
    return {"restaurants": restaurants, "foods": foods, "orders": orders, "couriers": couriers, "deliveryLocations": locations}


class RasaRuteHandler(SimpleHTTPRequestHandler):
    server_version = "RasaRute/1.0"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB_ROOT), **kwargs)

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        super().end_headers()

    def send_json(self, status: int, payload: dict):
        raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(raw)

    def read_json(self) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        if length < 2 or length > 64 * 1024:
            raise ApiError(400, "Isi permintaan tidak valid.")
        try:
            value = json.loads(self.rfile.read(length).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            raise ApiError(400, "Format data tidak valid.")
        if not isinstance(value, dict):
            raise ApiError(400, "Format data tidak valid.")
        return value

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Max-Age", "600")
        self.end_headers()

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/api/health":
            return self.send_json(200, {"service": "RasaRute", "ok": True})
        if path == "/api/data":
            with connect() as db:
                user = user_from_token(db, self)
                result = data_payload(db, user)
            self.send_json(200, result)
            return
        super().do_GET()

    def do_POST(self):
        path = unquote(urlsplit(self.path).path)
        try:
            payload = self.read_json()
            if path == "/api/register":
                return self.register(payload)
            if path == "/api/login":
                return self.login(payload)
            with connect() as db:
                user = user_from_token(db, self)
                if path == "/api/logout":
                    digest = user["token_hash"]
                    db.execute("DELETE FROM sessions WHERE token_hash=?", (digest,))
                    return self.send_json(200, {"ok": True})
                if path == "/api/orders":
                    return self.create_order(db, user, payload)
                match = re.fullmatch(r"/api/orders/(\d+)/(claim|status|location)", path)
                if match:
                    order_id, action = int(match.group(1)), match.group(2)
                    if action == "claim":
                        return self.claim_order(db, user, order_id)
                    if action == "status":
                        return self.advance_order(db, user, order_id, payload)
                    return self.save_location(db, user, order_id, payload)
            self.send_json(404, {"error": "Alamat API tidak ditemukan."})
        except ApiError as error:
            self.send_json(error.status, {"error": str(error)})
        except sqlite3.IntegrityError:
            self.send_json(409, {"error": "Data bertentangan dengan pesanan atau akun yang ada."})
        except Exception:
            self.send_json(500, {"error": "Server belum dapat memproses permintaan."})

    def register(self, payload: dict):
        name = str(payload.get("name", "")).strip()
        email = str(payload.get("email", "")).strip().lower()
        password = str(payload.get("password", ""))
        role = str(payload.get("role", ""))
        if len(name) < 2 or len(name) > 80 or len(password) < 6 or len(password) > 200 or role not in ("customer", "courier") or not re.fullmatch(r"[^\s@]{1,120}@[^\s@]{1,120}\.[^\s@]{2,40}", email):
            raise ApiError(400, "Nama, email, peran, atau kata sandi belum sesuai.")
        if role == "courier":
            invite = os.environ.get("COURIER_SIGNUP_CODE", "")
            supplied = str(payload.get("courierCode", ""))
            if not invite or not hmac.compare_digest(supplied, invite):
                raise ApiError(403, "Kode undangan kurir dari pengelola server diperlukan.")
        salt = secrets.token_bytes(16)
        digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ROUNDS)
        with connect() as db:
            try:
                cursor = db.execute("INSERT INTO users(name,email,password_salt,password_hash,role,created_at) VALUES(?,?,?,?,?,?)", (name, email, salt, digest, role, now_iso()))
            except sqlite3.IntegrityError:
                raise ApiError(409, "Email sudah terdaftar. Masuk memakai akun itu.")
            user = db.execute("SELECT * FROM users WHERE user_id=?", (cursor.lastrowid,)).fetchone()
            token = issue_session(db, user["user_id"])
            result = user_payload(user, token)
        self.send_json(201, result)

    def login(self, payload: dict):
        email = str(payload.get("email", "")).strip().lower()
        password = str(payload.get("password", ""))
        with connect() as db:
            user = db.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
            if not user:
                raise ApiError(401, "Email atau kata sandi tidak cocok.")
            actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), user["password_salt"], PBKDF2_ROUNDS)
            if not hmac.compare_digest(actual, user["password_hash"]):
                raise ApiError(401, "Email atau kata sandi tidak cocok.")
            token = issue_session(db, user["user_id"])
            result = user_payload(user, token)
        self.send_json(200, result)

    def create_order(self, db: sqlite3.Connection, user: sqlite3.Row, payload: dict):
        if user["role"] != "customer":
            raise ApiError(403, "Akun kurir tidak dapat membuat pesanan pelanggan.")
        try:
            restaurant_id = int(payload.get("restaurantId"))
            items = payload.get("items")
            address = str(payload.get("address", "")).strip()
            latitude = float(payload["latitude"]) if payload.get("latitude") is not None else None
            longitude = float(payload["longitude"]) if payload.get("longitude") is not None else None
        except (TypeError, ValueError):
            raise ApiError(400, "Restoran, alamat, atau koordinat tidak valid.")
        if not address or len(address) > 300 or not isinstance(items, list) or not items or len(items) > 40:
            raise ApiError(400, "Keranjang dan alamat pengantaran harus diisi.")
        if (latitude is None) != (longitude is None) or (latitude is not None and not (-90 <= latitude <= 90 and -180 <= longitude <= 180)):
            raise ApiError(400, "Koordinat tujuan tidak valid.")
        verified = []
        total = DELIVERY_FEE
        for item in items:
            try:
                food_id, quantity = int(item.get("foodId")), int(item.get("quantity"))
            except (AttributeError, TypeError, ValueError):
                raise ApiError(400, "Isi keranjang tidak valid.")
            if quantity < 1 or quantity > 99:
                raise ApiError(400, "Jumlah menu harus antara 1 dan 99.")
            food = db.execute("SELECT food_id,name,price FROM foods WHERE food_id=? AND restaurant_id=?", (food_id, restaurant_id)).fetchone()
            if not food:
                raise ApiError(400, "Menu tidak tersedia di restoran tersebut.")
            total += food["price"] * quantity
            verified.append((food["food_id"], food["name"], food["price"], quantity))
        restaurant = db.execute("SELECT name FROM restaurants WHERE restaurant_id=?", (restaurant_id,)).fetchone()
        if not restaurant:
            raise ApiError(404, "Restoran tidak ditemukan.")
        summary = ", ".join(f"{name} ×{quantity}" for _, name, _, quantity in verified)
        with db:
            cursor = db.execute("""INSERT INTO orders(user_id,restaurant_id,created_at,total,address,latitude,longitude,status,items_summary)
              VALUES(?,?,?,?,?,?,?,?,?)""", (user["user_id"], restaurant_id, now_iso(), total, address, latitude, longitude, ORDER_STEPS[0], summary))
            order_id = cursor.lastrowid
            db.executemany("INSERT INTO order_details(order_id,food_id,quantity,price) VALUES(?,?,?,?)", [(order_id, food_id, quantity, price) for food_id, _, price, quantity in verified])
        self.send_json(201, {"ok": True, "orderId": order_id, "total": total})

    def claim_order(self, db: sqlite3.Connection, user: sqlite3.Row, order_id: int):
        if user["role"] != "courier":
            raise ApiError(403, "Hanya akun kurir yang dapat mengambil pesanan.")
        with db:
            changed = db.execute("UPDATE orders SET courier_id=? WHERE order_id=? AND courier_id IS NULL AND status<>?", (user["user_id"], order_id, ORDER_STEPS[-1])).rowcount
            if not changed:
                order = db.execute("SELECT courier_id,status FROM orders WHERE order_id=?", (order_id,)).fetchone()
                if not order:
                    raise ApiError(404, "Pesanan tidak ditemukan.")
                if order["status"] == ORDER_STEPS[-1]:
                    raise ApiError(409, "Pengantaran pesanan ini sudah selesai.")
                if order["courier_id"] != user["user_id"]:
                    raise ApiError(409, "Pesanan sudah diambil kurir lain.")
        self.send_json(200, {"ok": True, "orderId": order_id, "courierId": user["user_id"]})

    def advance_order(self, db: sqlite3.Connection, user: sqlite3.Row, order_id: int, payload: dict):
        if user["role"] != "courier":
            raise ApiError(403, "Hanya akun kurir yang dapat memperbarui tahap pesanan.")
        next_status = str(payload.get("status", ""))
        with db:
            order = db.execute("SELECT status,courier_id FROM orders WHERE order_id=?", (order_id,)).fetchone()
            if not order:
                raise ApiError(404, "Pesanan tidak ditemukan.")
            if order["courier_id"] != user["user_id"]:
                raise ApiError(403, "Ambil pesanan ini terlebih dahulu.")
            current_index = ORDER_STEPS.index(order["status"]) if order["status"] in ORDER_STEPS else -1
            if current_index < 0 or current_index + 1 >= len(ORDER_STEPS) or next_status != ORDER_STEPS[current_index + 1]:
                raise ApiError(409, "Tahap harus diperbarui satu per satu sesuai alur pengantaran.")
            changed = db.execute("UPDATE orders SET status=? WHERE order_id=? AND courier_id=? AND status=?", (next_status, order_id, user["user_id"], order["status"])).rowcount
        if not changed:
            raise ApiError(409, "Status baru saja berubah. Muat ulang pesanan.")
        self.send_json(200, {"ok": True, "orderId": order_id, "status": next_status})

    def save_location(self, db: sqlite3.Connection, user: sqlite3.Row, order_id: int, payload: dict):
        if user["role"] != "courier":
            raise ApiError(403, "Hanya akun kurir yang dapat membagikan posisi.")
        try:
            latitude, longitude = float(payload.get("latitude")), float(payload.get("longitude"))
        except (TypeError, ValueError):
            raise ApiError(400, "Posisi GPS tidak valid.")
        if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
            raise ApiError(400, "Posisi GPS tidak valid.")
        with db:
            order = db.execute("SELECT courier_id,status FROM orders WHERE order_id=?", (order_id,)).fetchone()
            if not order:
                raise ApiError(404, "Pesanan tidak ditemukan.")
            if order["courier_id"] != user["user_id"]:
                raise ApiError(403, "Ambil pesanan ini sebelum membagikan posisi.")
            if order["status"] == ORDER_STEPS[-1]:
                raise ApiError(409, "Pengantaran sudah selesai.")
            cursor = db.execute("INSERT INTO delivery_locations(order_id,user_id,latitude,longitude,timestamp) VALUES(?,?,?,?,?)", (order_id, user["user_id"], latitude, longitude, now_iso()))
        self.send_json(201, {"ok": True, "deliveryId": cursor.lastrowid})

    def log_message(self, fmt: str, *args):
        # Avoid writing user email, delivery address, or GPS into access logs.
        super().log_message(fmt, *args)


def main() -> None:
    if not WEB_ROOT.is_dir():
        raise SystemExit(f"PWA folder not found: {WEB_ROOT}")
    initialize()
    server = ThreadingHTTPServer((HOST, PORT), RasaRuteHandler)
    print(f"RasaRute shared app listening on port {PORT}; SQLite data: {DB_PATH}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("Stopping RasaRute server.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
