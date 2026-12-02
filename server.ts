import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import './logic.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const IS_PROD = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

const DATA_DIR = path.resolve(__dirname, '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'warung-store.json');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const L = (globalThis as unknown as { WarungLogic: any }).WarungLogic;
const S = L.ORDER_STATUSES;

/* --------------------------------------------------------------------------
 * UTILITAS KEAMANAN (HASHING SCRYPT, TOKEN HMAC, VALIDASI URL/GAMBAR)
 * -------------------------------------------------------------------------- */
function hashSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecret(plain: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(plain, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function safeEqualText(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function signOwnerToken(username: string): string {
  const payload = {
    role: 'owner',
    username,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyOwnerToken(token: string): { username: string } | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || parsed.role !== 'owner' || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return { username: String(parsed.username || 'owner') };
  } catch {
    return null;
  }
}

function sanitizeImageSource(src: unknown): string {
  const raw = String(src || '').trim();
  if (!raw) return '';
  if (raw.startsWith('./src/assets/images/') || raw.startsWith('/src/assets/images/')) {
    return raw;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(raw)) {
    return raw;
  }
  return '';
}

/* --------------------------------------------------------------------------
 * DATA AWAL & PENYIMPANAN SERVER (.data/warung-store.json)
 * -------------------------------------------------------------------------- */
function buildInitialStore() {
  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600 * 1000).toISOString();
  const daysAgo = (d: number, hour: number) => {
    const dt = new Date(now.getTime() - d * 86400 * 1000);
    dt.setHours(hour || 13, 20, 0, 0);
    return dt.toISOString();
  };
  const prevMonthDay = (day: number) => {
    const dt = new Date(now.getFullYear(), now.getMonth() - 1, day, 14, 10, 0);
    return dt.toISOString();
  };
  const thisMonth = L.toMonthKey(now);
  const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 15);
  const prevMonth = L.toMonthKey(prevDate);

  return {
    version: 1,
    settings: {
      restaurantName: 'Warung Nusantara',
      tagline: 'Cita Rasa Asli Nusantara Sejak 1998',
      address: 'Jl. Melati Raya No. 28, Menteng, Jakarta Pusat',
      phone: '0812-8890-4455',
      operatingHours: '09:00 - 22:00 WIB',
      tableCount: 10,
      paymentBank: 'BCA',
      paymentAccountNumber: '5420-8812-9901',
      paymentAccountHolder: 'Warung Nusantara Kuliner',
      qrisImageDataUrl: '',
    },
    ownerAuth: null as null | {
      username: string;
      passwordHash: string;
      pinHash: string;
    },
    menus: [
      {
        id: 'menu-nasgor',
        name: 'Nasi Goreng Kampung Spesial',
        category: 'Makanan',
        isBestSeller: true,
        cost: 14500,
        price: 32000,
        available: true,
        description: 'Nasi goreng rempah terasi, telur mata sapi, dua tusuk sate ayam, dan kerupuk udang.',
        image: './src/assets/images/menu_nasi_goreng_1796216816964.jpg',
      },
      {
        id: 'menu-rendang',
        name: 'Rendang Daging Sapi Minang',
        category: 'Makanan',
        isBestSeller: true,
        cost: 24000,
        price: 48000,
        available: true,
        description: 'Daging sapi pilihan dimasak perlahan dengan santan kental dan bumbu rempah Sumatra.',
        image: './src/assets/images/menu_rendang_sapi_1796216817173.jpg',
      },
      {
        id: 'menu-soto',
        name: 'Soto Ayam Lamongan Koya',
        category: 'Makanan',
        isBestSeller: true,
        cost: 12000,
        price: 28000,
        available: true,
        description: 'Kuah kuning kunyit segar dengan suwiran ayam kampung, soun, telur rebus, dan bubuk koya.',
        image: './src/assets/images/menu_soto_ayam_1796216817438.jpg',
      },
      {
        id: 'menu-ayam-bakar',
        name: 'Ayam Bakar Taliwang',
        category: 'Makanan',
        isBestSeller: false,
        cost: 17000,
        price: 36000,
        available: true,
        description: 'Ayam panggang bumbu pedas manis khas Lombok lengkap dengan sambal terasi dan lalapan.',
        image: '',
      },
      {
        id: 'menu-rawon',
        name: 'Rawon Iga Sapi Surabaya',
        category: 'Makanan',
        isBestSeller: false,
        cost: 29000,
        price: 42000,
        available: false,
        description: 'Sup daging hitam kluwek khas Jawa Timur disajikan dengan tauge pendek dan telur asin.',
        image: '',
      },
      {
        id: 'menu-es-jeruk',
        name: 'Es Jeruk Peras Murni',
        category: 'Minuman',
        isBestSeller: true,
        cost: 4500,
        price: 14000,
        available: true,
        description: 'Perasan jeruk manis segar dengan es batu kristal dan irisan jeruk nipis.',
        image: './src/assets/images/menu_es_jeruk_1796216818177.jpg',
      },
      {
        id: 'menu-es-teh',
        name: 'Es Teh Melati Nusantara',
        category: 'Minuman',
        isBestSeller: false,
        cost: 2000,
        price: 9000,
        available: true,
        description: 'Seduhan daun teh wangi melati disajikan dingin dengan gula tebu asli.',
        image: './src/assets/images/menu_es_jeruk_1796216818177.jpg',
      },
      {
        id: 'menu-kopi-tubruk',
        name: 'Kopi Tubruk Gula Aren',
        category: 'Minuman',
        isBestSeller: false,
        cost: 5000,
        price: 16000,
        available: true,
        description: 'Biji kopi robusta Lampung diseduh panas dengan manisnya gula aren organik.',
        image: '',
      },
      {
        id: 'menu-pisang',
        name: 'Pisang Goreng Wijen Gula Aren',
        category: 'Camilan',
        isBestSeller: true,
        cost: 6500,
        price: 18000,
        available: true,
        description: 'Pisang kepok manis digoreng renyah bertabur wijen sangrai dan saus karamel aren.',
        image: './src/assets/images/menu_pisang_goreng_1796216819071.jpg',
      },
      {
        id: 'menu-tahu-isi',
        name: 'Tahu Gejrot & Tempe Mendoan',
        category: 'Camilan',
        isBestSeller: false,
        cost: 6000,
        price: 15000,
        available: true,
        description: 'Paket camilan hangat tahu goreng dan mendoan renyah dengan sambal kecap rawit.',
        image: '',
      },
    ],
    orders: [
      {
        id: 'ORD-1041',
        tableNumber: 2,
        customerName: 'Meja 2',
        status: S.MENUNGGU_PEMBAYARAN,
        paymentMethod: 'QRIS',
        paymentRef: 'QRIS-ORD1041-108',
        paymentVerified: false,
        kitchenNote: 'Sambal dipisah untuk nasi goreng',
        createdAt: hoursAgo(0.3),
        items: [
          { menuId: 'menu-nasgor', name: 'Nasi Goreng Kampung Spesial', category: 'Makanan', price: 32000, cost: 14500, qty: 2, note: 'Sedang pedasnya' },
          { menuId: 'menu-es-jeruk', name: 'Es Jeruk Peras Murni', category: 'Minuman', price: 14000, cost: 4500, qty: 2, note: '' },
        ],
      },
      {
        id: 'ORD-1040',
        tableNumber: 5,
        customerName: 'Meja 5',
        status: S.MENUNGGU_DAPUR,
        paymentMethod: 'QRIS',
        paymentVerified: true,
        kitchenNote: 'Mohon disajikan bersamaan',
        createdAt: hoursAgo(0.6),
        items: [
          { menuId: 'menu-rendang', name: 'Rendang Daging Sapi Minang', category: 'Makanan', price: 48000, cost: 24000, qty: 1, note: 'Kuah agak banyak' },
          { menuId: 'menu-soto', name: 'Soto Ayam Lamongan Koya', category: 'Makanan', price: 28000, cost: 12000, qty: 1, note: 'Tanpa seledri' },
          { menuId: 'menu-es-teh', name: 'Es Teh Melati Nusantara', category: 'Minuman', price: 9000, cost: 2000, qty: 2, note: 'Es sedikit' },
        ],
      },
      {
        id: 'ORD-1039',
        tableNumber: 4,
        customerName: 'Meja 4',
        status: S.SEDANG_DIBUAT,
        paymentMethod: 'QRIS',
        paymentVerified: true,
        kitchenNote: '',
        createdAt: hoursAgo(1.2),
        items: [
          { menuId: 'menu-ayam-bakar', name: 'Ayam Bakar Taliwang', category: 'Makanan', price: 36000, cost: 17000, qty: 2, note: '' },
          { menuId: 'menu-pisang', name: 'Pisang Goreng Wijen Gula Aren', category: 'Camilan', price: 18000, cost: 6500, qty: 1, note: 'Keluar belakangan' },
        ],
      },
      {
        id: 'ORD-1038',
        tableNumber: 1,
        customerName: 'Meja 1',
        status: S.SELESAI,
        paymentMethod: 'QRIS',
        paymentVerified: true,
        kitchenNote: '',
        createdAt: hoursAgo(3),
        items: [
          { menuId: 'menu-nasgor', name: 'Nasi Goreng Kampung Spesial', category: 'Makanan', price: 32000, cost: 14500, qty: 3, note: '' },
          { menuId: 'menu-es-jeruk', name: 'Es Jeruk Peras Murni', category: 'Minuman', price: 14000, cost: 4500, qty: 3, note: '' },
        ],
      },
      {
        id: 'ORD-1035',
        tableNumber: 7,
        customerName: 'Meja 7',
        status: S.SELESAI,
        paymentMethod: 'QRIS',
        paymentVerified: true,
        kitchenNote: '',
        createdAt: daysAgo(1, 12),
        items: [
          { menuId: 'menu-rendang', name: 'Rendang Daging Sapi Minang', category: 'Makanan', price: 48000, cost: 24000, qty: 4, note: '' },
          { menuId: 'menu-pisang', name: 'Pisang Goreng Wijen Gula Aren', category: 'Camilan', price: 18000, cost: 6500, qty: 2, note: '' },
        ],
      },
      {
        id: 'ORD-1031',
        tableNumber: 3,
        customerName: 'Meja 3',
        status: S.SELESAI,
        paymentMethod: 'QRIS',
        paymentVerified: true,
        kitchenNote: '',
        createdAt: daysAgo(2, 19),
        items: [
          { menuId: 'menu-soto', name: 'Soto Ayam Lamongan Koya', category: 'Makanan', price: 28000, cost: 12000, qty: 4, note: '' },
          { menuId: 'menu-es-teh', name: 'Es Teh Melati Nusantara', category: 'Minuman', price: 9000, cost: 2000, qty: 4, note: '' },
        ],
      },
      {
        id: 'ORD-1028',
        tableNumber: 6,
        customerName: 'Meja 6',
        status: S.SELESAI,
        paymentMethod: 'QRIS',
        paymentVerified: true,
        kitchenNote: '',
        createdAt: daysAgo(4, 14),
        items: [
          { menuId: 'menu-nasgor', name: 'Nasi Goreng Kampung Spesial', category: 'Makanan', price: 32000, cost: 14500, qty: 5, note: '' },
          { menuId: 'menu-kopi-tubruk', name: 'Kopi Tubruk Gula Aren', category: 'Minuman', price: 16000, cost: 5000, qty: 2, note: '' },
        ],
      },
      {
        id: 'ORD-1012',
        tableNumber: 2,
        customerName: 'Meja 2',
        status: S.SELESAI,
        paymentMethod: 'QRIS',
        paymentVerified: true,
        kitchenNote: '',
        createdAt: prevMonthDay(12),
        items: [
          { menuId: 'menu-rendang', name: 'Rendang Daging Sapi Minang', category: 'Makanan', price: 48000, cost: 24000, qty: 6, note: '' },
          { menuId: 'menu-nasgor', name: 'Nasi Goreng Kampung Spesial', category: 'Makanan', price: 32000, cost: 14500, qty: 6, note: '' },
          { menuId: 'menu-es-jeruk', name: 'Es Jeruk Peras Murni', category: 'Minuman', price: 14000, cost: 4500, qty: 8, note: '' },
        ],
      },
      {
        id: 'ORD-1009',
        tableNumber: 8,
        customerName: 'Meja 8',
        status: S.SELESAI,
        paymentMethod: 'QRIS',
        paymentVerified: true,
        kitchenNote: '',
        createdAt: prevMonthDay(21),
        items: [
          { menuId: 'menu-soto', name: 'Soto Ayam Lamongan Koya', category: 'Makanan', price: 28000, cost: 12000, qty: 5, note: '' },
          { menuId: 'menu-pisang', name: 'Pisang Goreng Wijen Gula Aren', category: 'Camilan', price: 18000, cost: 6500, qty: 4, note: '' },
        ],
      },
    ],
    expenses: [
      {
        id: 'EXP-1',
        title: 'Tagihan Listrik & Air Restoran',
        category: 'Utilitas',
        amount: 95000,
        date: `${thisMonth}-01`,
        note: 'Pembayaran listrik & air PDAM awal bulan',
      },
      {
        id: 'EXP-2',
        title: 'Gas LPG Dapur 12kg',
        category: 'Operasional Dapur',
        amount: 65000,
        date: L.toDateKey(now),
        note: 'Pengisian tabung dapur utama',
      },
      {
        id: 'EXP-3',
        title: 'Gaji & Uang Makan Harian Staf',
        category: 'Gaji Karyawan',
        amount: 140000,
        date: `${prevMonth}-25`,
        note: 'Operasional tenaga dapur bulan lalu',
      },
    ],
  };
}

function loadStore() {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.menus) && Array.isArray(parsed.orders)) {
        return parsed;
      }
    }
  } catch {
    // Gunakan data awal jika file belum ada atau rusak
  }
  const initial = buildInitialStore();
  persistStore(initial);
  return initial;
}

function persistStore(nextStore: ReturnType<typeof buildInitialStore>) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(nextStore, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

const store = loadStore();
const sseClients = new Set<Response>();

function broadcastStateUpdate(eventType = 'STATE_UPDATED') {
  const payload = `data: ${JSON.stringify({ type: eventType, version: store.version })}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
}

function commitMutation(eventType = 'STATE_UPDATED') {
  store.version = Number(store.version || 0) + 1;
  persistStore(store);
  broadcastStateUpdate(eventType);
}

function isOwnerEnvConfigured(): boolean {
  return Boolean(process.env.OWNER_PASSWORD && process.env.OWNER_PASSWORD.trim().length > 0);
}

function isOwnerConfigured(): boolean {
  return isOwnerEnvConfigured() || Boolean(store.ownerAuth && store.ownerAuth.passwordHash);
}

function getSanitizedPublicState() {
  const { restaurantName, tagline, address, phone, operatingHours, tableCount, paymentBank, paymentAccountNumber, paymentAccountHolder, qrisImageDataUrl } =
    store.settings;
  return {
    version: store.version,
    ownerConfigured: isOwnerConfigured(),
    ownerEnvControlled: isOwnerEnvConfigured(),
    ownerUsernameHint: isOwnerEnvConfigured()
      ? process.env.OWNER_USERNAME || 'owner'
      : store.ownerAuth?.username || '',
    settings: {
      restaurantName,
      tagline,
      address,
      phone,
      operatingHours,
      tableCount,
      paymentBank,
      paymentAccountNumber,
      paymentAccountHolder,
      qrisImageDataUrl,
    },
    menus: store.menus,
    orders: store.orders,
    expenses: store.expenses,
  };
}

function requireOwnerAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = String(req.headers.authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const verified = verifyOwnerToken(token);
  if (!verified) {
    res.status(401).json({ ok: false, error: 'Autentikasi Owner diperlukan.' });
    return;
  }
  (req as Request & { ownerUser?: string }).ownerUser = verified.username;
  next();
}

/* --------------------------------------------------------------------------
 * INISIALISASI SERVER EXPRESS + API + MULTI-PORTAL ROUTES
 * -------------------------------------------------------------------------- */
async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Tolak akses langsung ke file sensitif/internal
  app.use((req, res, next) => {
    const clean = req.path.toLowerCase();
    if (clean.startsWith('/.data') || clean.startsWith('/.env') || clean === '/server.ts') {
      res.status(404).send('Not found');
      return;
    }
    next();
  });

  // SSE Realtime Connection untuk Pelanggan, Kasir, Dapur, Owner
  app.get('/api/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`data: ${JSON.stringify({ type: 'CONNECTED', version: store.version })}\n\n`);
    sseClients.add(res);

    const pingTimer = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(pingTimer);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(pingTimer);
      sseClients.delete(res);
    });
  });

  // State Publik / Operasional (Password Owner tidak pernah dikirim)
  app.get('/api/state', (_req, res) => {
    res.json(getSanitizedPublicState());
  });

  // Buat Pesanan Pelanggan (Harga & Ketersediaan divalidasi di server)
  app.post('/api/orders', (req, res) => {
    const body = req.body || {};
    const tableNum = Math.max(1, Math.min(Number(store.settings.tableCount || 10), Math.floor(Number(body.tableNumber) || 1)));
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0) {
      res.status(400).json({ ok: false, error: 'Keranjang pesanan tidak boleh kosong.' });
      return;
    }

    const validatedItems = [];
    for (const reqItem of rawItems) {
      const qty = Math.floor(Number(reqItem?.qty) || 0);
      if (qty <= 0) continue;
      const menu = store.menus.find((m: any) => m.id === String(reqItem?.menuId || ''));
      if (!menu || !menu.available) {
        res.status(400).json({ ok: false, error: 'Terdapat menu yang tidak tersedia atau sudah habis.' });
        return;
      }
      validatedItems.push({
        menuId: menu.id,
        name: menu.name,
        category: menu.category,
        price: Number(menu.price),
        cost: Number(menu.cost),
        qty,
        note: String(reqItem?.note || '').slice(0, 200),
      });
    }

    if (validatedItems.length === 0) {
      res.status(400).json({ ok: false, error: 'Minimal pilih 1 item menu.' });
      return;
    }

    const nextNum = 1042 + store.orders.length;
    const orderId = `ORD-${nextNum}`;
    const newOrder = {
      id: orderId,
      tableNumber: tableNum,
      customerName: `Meja ${tableNum}`,
      status: S.MENUNGGU_PEMBAYARAN,
      paymentMethod: 'QRIS',
      paymentRef: L.createPaymentReference(orderId),
      paymentVerified: false,
      kitchenNote: String(body.kitchenNote || '').slice(0, 300),
      createdAt: new Date().toISOString(),
      items: validatedItems,
    };

    store.orders.unshift(newOrder);
    commitMutation('ORDER_CREATED');
    res.status(201).json({ ok: true, order: newOrder, version: store.version });
  });

  // Verifikasi Pembayaran QRIS (Kasir / Gateway Callback)
  app.post('/api/orders/:id/verify-payment', (req, res) => {
    const orderId = String(req.params.id || '');
    const idx = store.orders.findIndex((o: any) => o.id === orderId);
    if (idx === -1) {
      res.status(404).json({ ok: false, reason: 'Pesanan tidak ditemukan.' });
      return;
    }

    const proof = req.body || {};
    const result = L.verifyOrderPayment(store.orders[idx], {
      paidAmount: proof.paidAmount !== undefined ? Number(proof.paidAmount) : undefined,
      paymentRef: proof.paymentRef ? String(proof.paymentRef) : undefined,
      source: String(proof.source || 'Verifikasi Kasir (Mutasi QRIS)'),
    });

    if (!result.ok) {
      res.status(400).json(result);
      return;
    }

    store.orders[idx] = result.order;
    commitMutation('PAYMENT_VERIFIED');
    res.json({ ok: true, order: result.order, version: store.version });
  });

  // Update Status Pesanan (Dapur & Kasir Batalkan)
  app.post('/api/orders/:id/status', (req, res) => {
    const orderId = String(req.params.id || '');
    const nextStatus = String(req.body?.status || '');
    const validStatuses = new Set(Object.values(S));
    if (!validStatuses.has(nextStatus)) {
      res.status(400).json({ ok: false, error: 'Status pesanan tidak valid.' });
      return;
    }

    const target = store.orders.find((o: any) => o.id === orderId);
    if (!target) {
      res.status(404).json({ ok: false, error: 'Pesanan tidak ditemukan.' });
      return;
    }

    if (nextStatus === S.MENUNGGU_DAPUR && !L.isOrderPaid(target)) {
      res.status(400).json({ ok: false, error: 'Pesanan harus diverifikasi bayar sebelum masuk dapur.' });
      return;
    }

    target.status = nextStatus;
    commitMutation('ORDER_STATUS_UPDATED');
    res.json({ ok: true, order: target, version: store.version });
  });

  // Bootstrap Akun Owner Pertama Kali (Jika belum dikonfigurasi lewat ENV maupun store)
  app.post('/api/owner/bootstrap', (req, res) => {
    if (isOwnerConfigured()) {
      res.status(409).json({ ok: false, error: 'Akun Owner sudah diaktifkan sebelumnya.' });
      return;
    }
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '');
    const recoveryPin = String(req.body?.recoveryPin || '').trim();

    if (username.length < 3 || password.length < 4 || recoveryPin.length < 4) {
      res.status(400).json({
        ok: false,
        error: 'Username min. 3 karakter, password & PIN pemulihan min. 4 karakter.',
      });
      return;
    }

    store.ownerAuth = {
      username,
      passwordHash: hashSecret(password),
      pinHash: hashSecret(recoveryPin),
    };
    commitMutation('OWNER_CONFIGURED');
    const token = signOwnerToken(username);
    res.status(201).json({ ok: true, token, username });
  });

  // Login Owner
  app.post('/api/owner/login', (req, res) => {
    if (!isOwnerConfigured()) {
      res.status(400).json({ ok: false, error: 'Akun Owner belum dibuat. Silakan lakukan aktivasi awal.' });
      return;
    }

    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '');

    if (isOwnerEnvConfigured()) {
      const expectedUser = process.env.OWNER_USERNAME || 'owner';
      const expectedPass = process.env.OWNER_PASSWORD || '';
      if (!safeEqualText(username, expectedUser) || !safeEqualText(password, expectedPass)) {
        res.status(401).json({ ok: false, error: 'Username atau password Owner salah.' });
        return;
      }
      res.json({ ok: true, token: signOwnerToken(expectedUser), username: expectedUser });
      return;
    }

    if (
      !store.ownerAuth ||
      !safeEqualText(username, store.ownerAuth.username) ||
      !verifySecret(password, store.ownerAuth.passwordHash)
    ) {
      res.status(401).json({ ok: false, error: 'Username atau password Owner salah.' });
      return;
    }

    res.json({ ok: true, token: signOwnerToken(store.ownerAuth.username), username: store.ownerAuth.username });
  });

  // Verifikasi sesi Bearer Owner
  app.get('/api/owner/me', requireOwnerAuth, (req, res) => {
    res.json({ ok: true, username: (req as Request & { ownerUser?: string }).ownerUser });
  });

  // Reset Password Owner dengan PIN Pemulihan
  app.post('/api/owner/reset-password', (req, res) => {
    if (isOwnerEnvConfigured()) {
      res.status(400).json({
        ok: false,
        error: 'Password dikontrol lewat variabel lingkungan OWNER_PASSWORD.',
      });
      return;
    }
    if (!store.ownerAuth) {
      res.status(400).json({ ok: false, error: 'Akun Owner belum diaktifkan.' });
      return;
    }
    const pin = String(req.body?.pin || '').trim();
    const newPassword = String(req.body?.newPassword || '');
    if (newPassword.length < 4) {
      res.status(400).json({ ok: false, error: 'Password baru minimal 4 karakter.' });
      return;
    }
    if (!verifySecret(pin, store.ownerAuth.pinHash)) {
      res.status(401).json({ ok: false, error: 'PIN Pemulihan tidak sesuai.' });
      return;
    }

    store.ownerAuth.passwordHash = hashSecret(newPassword);
    commitMutation('OWNER_PASSWORD_RESET');
    res.json({ ok: true });
  });

  // Route Khusus Owner (Dilindungi Bearer Token)
  app.post('/api/owner/menus', requireOwnerAuth, (req, res) => {
    const body = req.body || {};
    const editId = String(body.id || '').trim();
    const menuItem = {
      id: editId || `menu-${Date.now()}`,
      name: String(body.name || '').trim(),
      category: ['Makanan', 'Minuman', 'Camilan'].includes(body.category) ? body.category : 'Makanan',
      cost: Math.max(0, Number(body.cost) || 0),
      price: Math.max(0, Number(body.price) || 0),
      available: Boolean(body.available),
      isBestSeller: Boolean(body.isBestSeller),
      description: String(body.description || '').trim(),
      image: sanitizeImageSource(body.image),
    };

    if (!menuItem.name) {
      res.status(400).json({ ok: false, error: 'Nama menu wajib diisi.' });
      return;
    }

    const idx = store.menus.findIndex((m: any) => m.id === menuItem.id);
    if (idx !== -1) {
      store.menus[idx] = menuItem;
    } else {
      store.menus.unshift(menuItem);
    }

    commitMutation('MENUS_UPDATED');
    res.json({ ok: true, menus: store.menus, version: store.version });
  });

  app.post('/api/owner/menus/:id/toggle-stock', requireOwnerAuth, (req, res) => {
    const id = String(req.params.id || '');
    const menu = store.menus.find((m: any) => m.id === id);
    if (!menu) {
      res.status(404).json({ ok: false, error: 'Menu tidak ditemukan.' });
      return;
    }
    menu.available = !menu.available;
    commitMutation('MENUS_UPDATED');
    res.json({ ok: true, menus: store.menus, version: store.version });
  });

  app.delete('/api/owner/menus/:id', requireOwnerAuth, (req, res) => {
    const id = String(req.params.id || '');
    store.menus = store.menus.filter((m: any) => m.id !== id);
    commitMutation('MENUS_UPDATED');
    res.json({ ok: true, menus: store.menus, version: store.version });
  });

  app.put('/api/owner/settings', requireOwnerAuth, (req, res) => {
    const body = req.body || {};
    const cur = store.settings;
    store.settings = {
      restaurantName: String(body.restaurantName ?? cur.restaurantName).trim() || cur.restaurantName,
      tagline: String(body.tagline ?? cur.tagline).trim(),
      address: String(body.address ?? cur.address).trim() || cur.address,
      phone: String(body.phone ?? cur.phone).trim() || cur.phone,
      operatingHours: String(body.operatingHours ?? cur.operatingHours).trim() || cur.operatingHours,
      tableCount: Math.max(1, Math.min(60, Number(body.tableCount ?? cur.tableCount) || 10)),
      paymentBank: String(body.paymentBank ?? cur.paymentBank).trim() || cur.paymentBank,
      paymentAccountNumber:
        String(body.paymentAccountNumber ?? cur.paymentAccountNumber).trim() || cur.paymentAccountNumber,
      paymentAccountHolder:
        String(body.paymentAccountHolder ?? cur.paymentAccountHolder).trim() || cur.paymentAccountHolder,
      qrisImageDataUrl:
        body.qrisImageDataUrl !== undefined ? sanitizeImageSource(body.qrisImageDataUrl) : cur.qrisImageDataUrl,
    };
    commitMutation('SETTINGS_UPDATED');
    res.json({ ok: true, settings: store.settings, version: store.version });
  });

  app.post('/api/owner/expenses', requireOwnerAuth, (req, res) => {
    const body = req.body || {};
    const title = String(body.title || '').trim();
    const amount = Math.max(1, Number(body.amount) || 0);
    if (!title) {
      res.status(400).json({ ok: false, error: 'Nama pengeluaran wajib diisi.' });
      return;
    }
    const exp = {
      id: `EXP-${Date.now()}`,
      title,
      category: String(body.category || 'Operasional Dapur').trim(),
      amount,
      date: String(body.date || L.toDateKey(new Date())),
      note: String(body.note || '').trim(),
    };
    store.expenses.unshift(exp);
    commitMutation('EXPENSES_UPDATED');
    res.status(201).json({ ok: true, expenses: store.expenses, version: store.version });
  });

  app.delete('/api/owner/expenses/:id', requireOwnerAuth, (req, res) => {
    const id = String(req.params.id || '');
    store.expenses = store.expenses.filter((e: any) => e.id !== id);
    commitMutation('EXPENSES_UPDATED');
    res.json({ ok: true, expenses: store.expenses, version: store.version });
  });

  app.put('/api/owner/security', requireOwnerAuth, (req, res) => {
    if (isOwnerEnvConfigured()) {
      res.status(400).json({
        ok: false,
        error: 'Kredensial Owner dikelola melalui Secrets (OWNER_PASSWORD).',
      });
      return;
    }
    if (!store.ownerAuth) {
      res.status(400).json({ ok: false, error: 'Akun Owner belum aktif.' });
      return;
    }
    const username = String(req.body?.ownerUsername || '').trim();
    const newPassword = String(req.body?.ownerPassword || '').trim();
    const newPin = String(req.body?.recoveryPin || '').trim();

    if (username.length >= 3) {
      store.ownerAuth.username = username;
    }
    if (newPassword.length >= 4) {
      store.ownerAuth.passwordHash = hashSecret(newPassword);
    }
    if (newPin.length >= 4) {
      store.ownerAuth.pinHash = hashSecret(newPin);
    }

    commitMutation('OWNER_SECURITY_UPDATED');
    res.json({ ok: true, username: store.ownerAuth.username });
  });

  /* ------------------------------------------------------------------------
   * SERVING HALAMAN TERPISAH (/, /pelanggan, /kasir, /dapur, /owner)
   * ------------------------------------------------------------------------ */
  const portalMap: Record<string, string> = {
    '/': 'index.html',
    '/pelanggan': 'index.html',
    '/index.html': 'index.html',
    '/kasir': 'kasir.html',
    '/kasir.html': 'kasir.html',
    '/dapur': 'dapur.html',
    '/dapur.html': 'dapur.html',
    '/owner': 'owner.html',
    '/owner.html': 'owner.html',
  };

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });

    app.get(['/', '/pelanggan', '/index.html', '/kasir', '/kasir.html', '/dapur', '/dapur.html', '/owner', '/owner.html'], async (req, res, next) => {
      try {
        const cleanPath = req.path.toLowerCase().replace(/\/+$/, '') || '/';
        const htmlFile = portalMap[cleanPath] || 'index.html';
        const filePath = path.resolve(__dirname, htmlFile);
        if (!filePath.startsWith(__dirname + path.sep)) {
          res.status(403).end();
          return;
        }
        const rawHtml = fs.readFileSync(filePath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(transformed);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.get(['/', '/pelanggan', '/index.html', '/kasir', '/kasir.html', '/dapur', '/dapur.html', '/owner', '/owner.html'], (req, res) => {
      const cleanPath = req.path.toLowerCase().replace(/\/+$/, '') || '/';
      const htmlFile = portalMap[cleanPath] || 'index.html';
      const targetPath = path.resolve(distDir, htmlFile);
      if (!targetPath.startsWith(distDir + path.sep)) {
        res.status(403).end();
        return;
      }
      res.sendFile(targetPath);
    });
    app.use(express.static(distDir));
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Warung Nusantara server berjalan di http://0.0.0.0:${PORT}`);
  });
}

startServer();
