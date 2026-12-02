/**
 * ============================================================================
 * WARUNG NUSANTARA — APLIKASI PEMESANAN RESTORAN (JavaScript Murni)
 * ============================================================================
 * Arsitektur tanpa framework eksternal. Seluruh data tersimpan di LocalStorage:
 * - wn_settings  : Profil restoran, daftar meja, rekening QRIS, akun owner
 * - wn_menus     : Daftar menu (nama, harga modal, harga jual, kategori, foto, status)
 * - wn_orders    : Riwayat & antrian pesanan pelanggan
 * - wn_expenses  : Catatan pengeluaran operasional tambahan
 * - wn_cart      : Keranjang belanja sesi pelanggan saat ini
 * - wn_active_order_id : ID pesanan aktif pelanggan untuk pelacakan realtime
 * - wn_owner_session   : Status login panel owner
 * ============================================================================
 */

(function () {
  'use strict';

  const L = window.WarungLogic;
  const S = L.ORDER_STATUSES;

  const STORAGE_KEYS = {
    SETTINGS: 'wn_settings_v1',
    MENUS: 'wn_menus_v1',
    ORDERS: 'wn_orders_v1',
    EXPENSES: 'wn_expenses_v1',
    CART: 'wn_cart_v1',
    TABLE: 'wn_selected_table_v1',
    KITCHEN_NOTE: 'wn_kitchen_note_v1',
    ACTIVE_ORDER: 'wn_active_order_id_v1',
    OWNER_LOCAL_CREDS: 'wn_owner_local_creds_v1',
  };

  /* --------------------------------------------------------------------------
   * 1. DATA BAWAAN (SEED DATA) UNTUK PENGGUNAAN LANGSUNG
   * -------------------------------------------------------------------------- */
  const HERO_IMAGE = './src/assets/images/hero_warung_nusantara_1796216817099.jpg';

  const DEFAULT_SETTINGS = {
    restaurantName: 'Warung Nusantara',
    tagline: 'Cita Rasa Asli Nusantara Sejak 1998',
    address: 'Jl. Melati Raya No. 28, Menteng, Jakarta Pusat',
    phone: '0812-8890-4455',
    operatingHours: '09:00 - 22:00 WIB',
    tableCount: 10,
    paymentBank: 'BCA',
    paymentAccountNumber: '5420-8812-9901',
    paymentAccountHolder: 'Warung Nusantara Kuliner',
    qrisImageDataUrl: '', // Kosong = gunakan QRIS SVG bawaan yang valid secara visual
  };

  const DEFAULT_MENUS = [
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
      available: false, // Contoh menu habis untuk simulasi pelanggan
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
  ];

  /**
   * Membuat data pesanan & pengeluaran awal agar dashboard dan laporan keuangan
   * langsung menampilkan angka harian, mingguan, dan bulanan yang realistis.
   */
  function buildSeedOrders() {
    const now = new Date();
    const hoursAgo = (h) => new Date(now.getTime() - h * 3600 * 1000).toISOString();
    const daysAgo = (d, hour) => {
      const dt = new Date(now.getTime() - d * 86400 * 1000);
      dt.setHours(hour || 13, 20, 0, 0);
      return dt.toISOString();
    };
    const prevMonthDay = (day) => {
      const dt = new Date(now.getFullYear(), now.getMonth() - 1, day, 14, 10, 0);
      return dt.toISOString();
    };

    return [
      {
        id: 'ORD-1041',
        tableNumber: 2,
        customerName: 'Meja 2',
        status: S.MENUNGGU_KONFIRMASI,
        paymentMethod: 'QRIS',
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
        kitchenNote: '',
        createdAt: prevMonthDay(21),
        items: [
          { menuId: 'menu-soto', name: 'Soto Ayam Lamongan Koya', category: 'Makanan', price: 28000, cost: 12000, qty: 5, note: '' },
          { menuId: 'menu-pisang', name: 'Pisang Goreng Wijen Gula Aren', category: 'Camilan', price: 18000, cost: 6500, qty: 4, note: '' },
        ],
      },
    ];
  }

  function buildSeedExpenses() {
    const now = new Date();
    const thisMonth = L.toMonthKey(now);
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 15);
    const prevMonth = L.toMonthKey(prevDate);

    return [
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
    ];
  }

  /* --------------------------------------------------------------------------
   * 2. MANAJEMEN STATE & LOCALSTORAGE
   * -------------------------------------------------------------------------- */
  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (_e) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function ensureSeededStorage() {
    if (!localStorage.getItem(STORAGE_KEYS.SETTINGS)) {
      writeJson(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
    }
    if (!localStorage.getItem(STORAGE_KEYS.MENUS)) {
      writeJson(STORAGE_KEYS.MENUS, DEFAULT_MENUS);
    }
    if (!localStorage.getItem(STORAGE_KEYS.ORDERS)) {
      writeJson(STORAGE_KEYS.ORDERS, buildSeedOrders());
    }
    if (!localStorage.getItem(STORAGE_KEYS.EXPENSES)) {
      writeJson(STORAGE_KEYS.EXPENSES, buildSeedExpenses());
    }
  }

  const initialPortalMode = L.detectPortalFromLocation(
    window.location.pathname,
    window.location.search,
    document.body ? document.body.dataset.portal : ''
  );

  const appState = {
    portalMode: initialPortalMode, // 'pelanggan' | 'kasir' | 'dapur' | 'owner'
    route: initialPortalMode, // Rute aktif dalam portal yang diizinkan
    customerStep: 'home', // 'home' | 'menu' | 'payment' | 'status'
    customerCategory: 'Semua',
    customerSearch: '',
    selectedTable: Number(readJson(STORAGE_KEYS.TABLE, 0)) || 0,
    cart: readJson(STORAGE_KEYS.CART, []),
    kitchenNote: readJson(STORAGE_KEYS.KITCHEN_NOTE, ''),
    activeOrderId: readJson(STORAGE_KEYS.ACTIVE_ORDER, ''),
    ownerLoggedIn: false,
    ownerToken: '', // Disimpan hanya di memori JS (bukan localStorage)
    ownerUsername: '',
    ownerConfigured: Boolean(readJson(STORAGE_KEYS.OWNER_LOCAL_CREDS, null)),
    ownerEnvControlled: false,
    ownerUsernameHint: '',
    serverConnected: false,
    serverVersion: 0,
    ownerTab: 'dashboard', // 'dashboard' | 'menu' | 'rekening' | 'laporan' | 'pengaturan'
    ownerReportSubTab: 'penjualan', // 'penjualan' | 'modal_laba' | 'analisis_menu' | 'pengeluaran'
    ownerAuthView: 'login', // 'login' | 'forgot'
    editingMenuId: '',
    reportPeriod: 'semua', // 'harian' | 'mingguan' | 'bulanan' | 'tahunan' | 'tanggal' | 'semua'
    reportCustomDate: L.toDateKey(new Date()),
    kasirFilter: 'semua',
    kitchenFilter: 'aktif',
    kitchenSoundEnabled: true,
    lastKnownPaidCount: 0,
  };

  function setRoute(nextRoute) {
    if (!L.canAccessRoute(appState.portalMode, nextRoute)) {
      return false;
    }
    if (appState.portalMode === 'owner' && !appState.ownerLoggedIn && nextRoute !== 'owner') {
      return false;
    }
    appState.route = nextRoute;
    return true;
  }

  async function apiRequest(url, options) {
    if (window.location.protocol === 'file:') {
      return { offline: true, ok: false };
    }
    const headers = Object.assign({ 'Content-Type': 'application/json' }, (options && options.headers) || {});
    if (appState.ownerToken) {
      headers.Authorization = `Bearer ${appState.ownerToken}`;
    }
    try {
      const res = await fetch(url, Object.assign({}, options, { headers }));
      const data = await res.json().catch(() => ({}));
      if (res.status === 401 && appState.ownerToken) {
        appState.ownerLoggedIn = false;
        appState.ownerToken = '';
        renderApp();
      }
      return { offline: false, status: res.status, ok: res.ok, data };
    } catch (_err) {
      return { offline: true, ok: false };
    }
  }

  function applyServerStateSnapshot(payload) {
    if (!payload || typeof payload !== 'object') return false;
    const prevVersion = appState.serverVersion;
    appState.serverConnected = true;
    appState.serverVersion = Number(payload.version || 0);
    appState.ownerConfigured = Boolean(payload.ownerConfigured);
    appState.ownerEnvControlled = Boolean(payload.ownerEnvControlled);
    appState.ownerUsernameHint = String(payload.ownerUsernameHint || '');

    if (payload.settings) writeJson(STORAGE_KEYS.SETTINGS, payload.settings);
    if (Array.isArray(payload.menus)) writeJson(STORAGE_KEYS.MENUS, payload.menus);
    if (Array.isArray(payload.orders)) writeJson(STORAGE_KEYS.ORDERS, payload.orders);
    if (Array.isArray(payload.expenses)) writeJson(STORAGE_KEYS.EXPENSES, payload.expenses);
    return prevVersion !== appState.serverVersion;
  }

  async function syncFromServer(forceRender, renderOnChange) {
    if (window.location.protocol === 'file:') return false;
    try {
      const res = await fetch('/api/state', { cache: 'no-store' });
      if (!res.ok) return false;
      const data = await res.json();
      const changed = applyServerStateSnapshot(data);
      if (forceRender || (renderOnChange && changed)) {
        renderApp();
      }
      return changed;
    } catch (_e) {
      return false;
    }
  }

  function getSettings() {
    return Object.assign({}, DEFAULT_SETTINGS, readJson(STORAGE_KEYS.SETTINGS, {}));
  }

  function saveSettings(next) {
    writeJson(STORAGE_KEYS.SETTINGS, next);
  }

  function getMenus() {
    return readJson(STORAGE_KEYS.MENUS, DEFAULT_MENUS);
  }

  function saveMenus(next) {
    writeJson(STORAGE_KEYS.MENUS, next);
  }

  function getOrders() {
    return readJson(STORAGE_KEYS.ORDERS, []);
  }

  function saveOrders(next) {
    writeJson(STORAGE_KEYS.ORDERS, next);
  }

  function getExpenses() {
    return readJson(STORAGE_KEYS.EXPENSES, []);
  }

  function saveExpenses(next) {
    writeJson(STORAGE_KEYS.EXPENSES, next);
  }

  function persistCart() {
    writeJson(STORAGE_KEYS.CART, appState.cart);
    writeJson(STORAGE_KEYS.KITCHEN_NOTE, appState.kitchenNote);
    writeJson(STORAGE_KEYS.TABLE, appState.selectedTable);
  }

  /* --------------------------------------------------------------------------
   * 3. UTILITAS TAMPILAN, KEAMANAN HTML & BUNYI NOTIFIKASI
   * -------------------------------------------------------------------------- */
  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatTimeShort(isoStr) {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '-';
    return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  }

  function formatDateTimeID(isoStr) {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '-';
    return d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function formatMonthLabel(monthKey) {
    if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey || '-';
    const [y, m] = monthKey.split('-').map(Number);
    const dt = new Date(y, m - 1, 1);
    return dt.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  }

  function showToast(message, type) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const item = document.createElement('div');
    item.className = `toast-item ${type === 'success' ? 'is-success' : type === 'error' ? 'is-error' : ''}`;
    item.textContent = message;
    container.appendChild(item);
    setTimeout(() => {
      if (item.parentNode) item.parentNode.removeChild(item);
    }, 3400);
  }

  /**
   * Bunyi notifikasi dapur memakai Web Audio API (tanpa file audio eksternal)
   */
  function playKitchenChime() {
    if (!appState.kitchenSoundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      [587.33, 880].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);
        gain.gain.setValueAtTime(0.001, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.16, now + idx * 0.14 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.32);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.34);
      });
    } catch (_e) {
      // Abaikan jika browser memblokir audio sebelum interaksi user
    }
  }

  /**
   * Gambar fallback SVG kuliner Nusantara jika foto belum diunggah atau gagal dimuat
   */
  function renderDishMedia(menu) {
    const safeName = escapeHtml(menu.name);
    const safeCat = escapeHtml(menu.category);
    if (menu.image) {
      return `
        <img
          src="${escapeHtml(menu.image)}"
          alt="${safeName}"
          loading="lazy"
          onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
        />
        <div class="menu-fallback-art" style="display:none;">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
            <path d="M3 12h18M5 12a7 7 0 0 0 14 0M8 7c0-1.5 1-2.5 1-4M12 7c0-1.5 1-2.5 1-4M16 7c0-1.5 1-2.5 1-4"/>
          </svg>
          <strong>${safeName}</strong>
          <span>${safeCat}</span>
        </div>
      `;
    }

    return `
      <div class="menu-fallback-art">
        <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
          <path d="M3 13h18M5 13a7 7 0 0 0 14 0M9 8c0-1.5 1-2.5 1-4M15 8c0-1.5 1-2.5 1-4"/>
        </svg>
        <strong>${safeName}</strong>
        <span>${safeCat}</span>
      </div>
    `;
  }

  /**
   * Menghasilkan tampilan QRIS (foto unggahan owner jika ada, atau SVG QRIS standar)
   */
  function renderQrisGraphic(settings) {
    if (settings.qrisImageDataUrl) {
      return `<img src="${escapeHtml(settings.qrisImageDataUrl)}" alt="Kode QRIS ${escapeHtml(settings.restaurantName)}" />`;
    }
    // SVG QRIS deterministik yang rapi dan jelas
    return `
      <svg viewBox="0 0 120 120" width="210" height="210" role="img" aria-label="Kode QRIS Pembayaran ${escapeHtml(settings.restaurantName)}">
        <rect width="120" height="120" fill="#ffffff" />
        <rect x="8" y="8" width="28" height="28" fill="none" stroke="#1f1712" stroke-width="4" />
        <rect x="15" y="15" width="14" height="14" fill="#1f1712" />
        <rect x="84" y="8" width="28" height="28" fill="none" stroke="#1f1712" stroke-width="4" />
        <rect x="91" y="15" width="14" height="14" fill="#1f1712" />
        <rect x="8" y="84" width="28" height="28" fill="none" stroke="#1f1712" stroke-width="4" />
        <rect x="15" y="91" width="14" height="14" fill="#1f1712" />
        <path fill="#1f1712" d="M44 10h8v8h-8zM56 10h6v14h-6zM68 10h8v6h-8zM44 24h10v6H44zM66 22h10v8H66zM10 44h10v6H10zM26 44h8v12h-8zM42 42h12v10H42zM60 40h10v8H60zM76 44h14v6H76zM96 42h16v8H96zM10 56h12v8H10zM38 58h8v14h-8zM52 54h16v12H52zM74 56h10v14H74zM92 56h12v8H92zM10 70h16v8H10zM48 72h14v8H48zM68 74h12v10H68zM88 72h22v10H88zM44 86h10v10H44zM60 88h14v8H60zM80 86h12v14H80zM98 88h14v12H98zM44 102h18v10H44zM68 102h10v10H68zM86 104h26v8H86z"/>
        <rect x="47" y="47" width="26" height="26" rx="4" fill="#ffffff" stroke="#c85a17" stroke-width="2" />
        <text x="60" y="63" text-anchor="middle" font-family="sans-serif" font-size="8.5" font-weight="700" fill="#c85a17">QRIS</text>
      </svg>
    `;
  }

  /* --------------------------------------------------------------------------
   * 4. RENDER HEADER, FOOTER & DRAWER KERANJANG
   * -------------------------------------------------------------------------- */
  function updateChrome() {
    const settings = getSettings();
    const brandLink = document.getElementById('brand-title-link');
    if (brandLink) brandLink.textContent = settings.restaurantName;

    const footerInfo = document.getElementById('footer-resto-info');
    if (footerInfo) {
      footerInfo.textContent = `${settings.restaurantName} · ${settings.address} · ${settings.phone}`;
    }
    const footerHours = document.getElementById('footer-hours-info');
    if (footerHours) {
      footerHours.textContent = `Jam Operasional: ${settings.operatingHours}`;
    }

    const navSlot = document.getElementById('topbar-nav');
    if (navSlot) {
      let navButtons = [];
      if (appState.portalMode === 'kasir') {
        navButtons = [
          { route: 'kasir', label: 'Kasir' },
          { route: 'dapur', label: 'Dapur' },
        ];
      } else if (appState.portalMode === 'dapur') {
        navButtons = [{ route: 'dapur', label: 'Dapur' }];
      } else if (appState.portalMode === 'owner' && appState.ownerLoggedIn) {
        navButtons = [
          { route: 'owner', label: 'Panel Owner' },
          { route: 'kasir', label: 'Kasir' },
          { route: 'dapur', label: 'Dapur' },
        ];
      }

      navSlot.innerHTML = navButtons
        .map(
          (item) => `
            <button type="button" class="nav-link ${appState.route === item.route ? 'is-active' : ''}" data-nav="${item.route}">
              ${item.label}
            </button>
          `
        )
        .join('');
    }

    if (brandLink) {
      brandLink.setAttribute('data-nav', appState.portalMode);
      brandLink.setAttribute('href', `#${appState.portalMode}`);
    }

    const actionSlot = document.getElementById('topbar-action-slot');
    if (!actionSlot) return;

    const cartSummary = L.calculateCartSummary(appState.cart);

    if (appState.portalMode === 'pelanggan') {
      actionSlot.innerHTML = `
        <button type="button" class="btn-primary" id="btn-open-cart">
          Keranjang (${cartSummary.totalItems}) · ${L.formatRupiah(cartSummary.subtotal)}
        </button>
      `;
    } else if (appState.route === 'owner' && appState.ownerLoggedIn) {
      actionSlot.innerHTML = `
        <button type="button" class="btn-secondary" id="btn-owner-logout">Keluar Owner</button>
      `;
    } else if (appState.route === 'dapur') {
      actionSlot.innerHTML = `
        <button type="button" class="btn-secondary" id="btn-toggle-kitchen-sound">
          Bunyi Dapur: ${appState.kitchenSoundEnabled ? 'Aktif' : 'Nonaktif'}
        </button>
      `;
    } else {
      actionSlot.innerHTML = '';
    }
  }

  function renderCartDrawer() {
    const drawer = document.getElementById('cart-drawer');
    const body = document.getElementById('cart-drawer-body');
    const footer = document.getElementById('cart-drawer-footer');
    const tableInfo = document.getElementById('cart-drawer-table-info');
    if (!drawer || !body || !footer || !tableInfo) return;

    tableInfo.textContent = appState.selectedTable
      ? `Pesanan untuk Meja ${appState.selectedTable}`
      : 'Silakan pilih nomor meja terlebih dahulu';

    const summary = L.calculateCartSummary(appState.cart);

    if (appState.cart.length === 0) {
      body.innerHTML = `
        <div style="padding: 36px 8px; text-align: center; color: var(--ink-muted);">
          <p style="font-weight: 600; color: var(--ink-primary); margin-bottom: 6px;">Keranjang masih kosong</p>
          <p style="margin: 0; font-size: 0.9rem;">Pilih makanan atau minuman dari daftar menu untuk mulai memesan.</p>
        </div>
      `;
      footer.innerHTML = `
        <button type="button" class="btn-secondary" style="width: 100%;" id="btn-cart-browse">Lihat Daftar Menu</button>
      `;
      return;
    }

    body.innerHTML = `
      ${appState.cart
        .map(
          (item) => `
          <div class="cart-item-row">
            <div class="cart-item-top">
              <div>
                <h3 class="cart-item-name">${escapeHtml(item.name)}</h3>
                <p class="cart-item-sub tabular-nums">${L.formatRupiah(item.price)} × ${item.qty} = <strong>${L.formatRupiah(item.price * item.qty)}</strong></p>
              </div>
              <div class="qty-stepper">
                <button type="button" class="stepper-btn" data-cart-dec="${escapeHtml(item.menuId)}" aria-label="Kurangi ${escapeHtml(item.name)}">-</button>
                <span class="stepper-val">${item.qty}</span>
                <button type="button" class="stepper-btn is-add" data-cart-inc="${escapeHtml(item.menuId)}" aria-label="Tambah ${escapeHtml(item.name)}">+</button>
                <button type="button" class="btn-danger-outline btn-sm" data-cart-del="${escapeHtml(item.menuId)}" aria-label="Hapus ${escapeHtml(item.name)}">Hapus</button>
              </div>
            </div>
            <label class="form-label" for="cart-note-${escapeHtml(item.menuId)}" style="font-size:0.78rem; color: var(--ink-muted); margin-bottom:4px;">Catatan Khusus (${escapeHtml(item.name)})</label>
            <input
              id="cart-note-${escapeHtml(item.menuId)}"
              type="text"
              class="cart-note-input"
              placeholder="Contoh: tidak pedas, tanpa bawang"
              value="${escapeHtml(item.note || '')}"
              data-cart-note="${escapeHtml(item.menuId)}"
            />
          </div>
        `
        )
        .join('')}
      <div class="form-group" style="margin-top: 16px;">
        <label class="form-label" for="cart-general-note">Catatan Umum untuk Dapur</label>
        <textarea
          id="cart-general-note"
          class="textarea-field"
          placeholder="Contoh: Sajikan minuman lebih dulu, kerupuk dipisah..."
        >${escapeHtml(appState.kitchenNote)}</textarea>
      </div>
    `;

    footer.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <span style="color:var(--ink-secondary); font-weight:600;">Total (${summary.totalItems} item)</span>
        <span class="mono-num" style="font-size:1.2rem; font-weight:700;">${L.formatRupiah(summary.subtotal)}</span>
      </div>
      <button type="button" class="btn-primary" style="width:100%;" id="btn-proceed-payment">
        Lanjut ke Pembayaran
      </button>
    `;
  }

  function openCartDrawer() {
    renderCartDrawer();
    const drawer = document.getElementById('cart-drawer');
    if (drawer) drawer.classList.remove('hidden');
  }

  function closeCartDrawer() {
    const drawer = document.getElementById('cart-drawer');
    if (drawer) drawer.classList.add('hidden');
  }

  /* --------------------------------------------------------------------------
   * 5. BAGIAN 1: HALAMAN PELANGGAN (Tanpa Login)
   * -------------------------------------------------------------------------- */
  function renderCustomerView() {
    const settings = getSettings();
    const menus = getMenus();
    const orders = getOrders();
    const activeOrder = orders.find((o) => o.id === appState.activeOrderId);

    // Step: Halaman Utama Pelanggan (Pilih Nomor Meja + Mulai Pesan)
    if (appState.customerStep === 'home') {
      const tableButtons = [];
      for (let i = 1; i <= settings.tableCount; i++) {
        const isSel = appState.selectedTable === i;
        tableButtons.push(`
          <button
            type="button"
            class="table-btn ${isSel ? 'is-selected' : ''}"
            data-select-table="${i}"
            aria-pressed="${isSel ? 'true' : 'false'}"
          >
            Meja ${i}
          </button>
        `);
      }

      return `
        <section class="customer-hero">
          <div class="hero-copy">
            <div>
              <p class="hero-kicker">${escapeHtml(settings.tagline)}</p>
              <h1 class="hero-headline">${escapeHtml(settings.restaurantName)}</h1>
              <p class="hero-desc">
                Pesan hidangan Nusantara favorit Anda langsung dari meja tanpa perlu login atau antre. Pilih nomor meja Anda di bawah ini, lalu tekan Mulai Pesan.
              </p>
              <div class="hero-meta-strip" style="margin-top: 14px;">
                <span>${escapeHtml(settings.address)}</span>
                <span aria-hidden="true">·</span>
                <span>Buka ${escapeHtml(settings.operatingHours)}</span>
                <span aria-hidden="true">·</span>
                <span>Pembayaran QRIS</span>
              </div>
            </div>

            <div class="table-selector-box">
              <p class="table-selector-title">1. Pilih Nomor Meja Anda</p>
              <div class="table-grid">${tableButtons.join('')}</div>
              <div class="hero-cta-row">
                <button
                  type="button"
                  class="btn-primary"
                  id="btn-start-ordering"
                  ${appState.selectedTable ? '' : 'disabled'}
                >
                  ${appState.selectedTable ? `Mulai Pesan (Meja ${appState.selectedTable})` : 'Pilih Meja Terlebih Dahulu'}
                </button>
                ${
                  activeOrder
                    ? `<button type="button" class="btn-secondary" id="btn-view-active-order">Lihat Status Pesanan #${escapeHtml(activeOrder.id)}</button>`
                    : ''
                }
              </div>
            </div>
          </div>

          <div class="hero-media">
            <img
              src="${HERO_IMAGE}"
              alt="Hidangan khas ${escapeHtml(settings.restaurantName)}"
              onerror="this.style.display='none'"
            />
          </div>
        </section>
      `;
    }

    // Step: Halaman Pembayaran QRIS (Verifikasi Otomatis Sistem — Tanpa Klaim Manual Pelanggan)
    if (appState.customerStep === 'payment') {
      const targetOrder = activeOrder;
      if (!targetOrder) {
        appState.customerStep = 'menu';
        return renderCustomerView();
      }
      const totalAmount = L.calculateOrderTotal(targetOrder);
      const isPaid = L.isOrderPaid(targetOrder);
      const payRef = targetOrder.paymentRef || `QRIS-${targetOrder.id}`;

      return `
        <div class="section-header">
          <div>
            <h1 class="page-title">Pembayaran QRIS</h1>
            <p class="page-subtitle">No. Pesanan ${escapeHtml(targetOrder.id)} · Meja ${targetOrder.tableNumber} · Ref ${escapeHtml(payRef)}</p>
          </div>
          <button type="button" class="btn-secondary" id="btn-back-to-menu">Kembali ke Menu</button>
        </div>

        <div class="checkout-grid">
          <div class="surface-card">
            <h2 style="margin:0 0 14px; font-size:1.1rem;">Ringkasan Pesanan</h2>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Menu</th>
                    <th class="text-right">Jml</th>
                    <th class="text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  ${targetOrder.items
                    .map(
                      (it) => `
                    <tr>
                      <td>
                        <strong>${escapeHtml(it.name)}</strong>
                        ${it.note ? `<div style="font-size:0.8rem; color:var(--ink-muted);">Catatan: ${escapeHtml(it.note)}</div>` : ''}
                      </td>
                      <td class="text-right tabular-nums">${it.qty}</td>
                      <td class="text-right tabular-nums">${L.formatRupiah(it.price * it.qty)}</td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
            ${
              targetOrder.kitchenNote
                ? `<div class="kitchen-note-box" style="margin-top:14px;"><strong>Catatan Dapur:</strong> ${escapeHtml(targetOrder.kitchenNote)}</div>`
                : ''
            }
            <hr class="divider-line" />
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span style="font-weight:700; font-size:1.05rem;">Total Tagihan QRIS</span>
              <span class="mono-num" style="font-size:1.45rem; font-weight:700; color:${isPaid ? 'var(--status-green)' : 'var(--accent-orange)'};">${L.formatRupiah(totalAmount)}</span>
            </div>
          </div>

          <div class="qris-frame" data-payment-state="${isPaid ? 'verified' : 'waiting'}">
            <h2 style="margin:0; font-family:var(--font-display); font-size:1.3rem;">
              ${isPaid ? 'Pembayaran Lunas' : 'Scan Kode QRIS'}
            </h2>
            <p style="margin:4px 0 0; font-size:0.88rem; color:var(--ink-secondary);">
              ${
                isPaid
                  ? 'Kode QRIS telah dinonaktifkan otomatis karena tagihan sudah dibayar.'
                  : 'Gunakan GoPay, OVO, DANA, ShopeePay, atau Mobile Banking sesuai nominal tagihan.'
              }
            </p>

            <div class="qris-image-box" id="customer-qris-box">
              <div class="qris-code-graphic ${isPaid ? 'is-blurred' : ''}" id="qris-graphic-wrap">
                ${renderQrisGraphic(settings)}
              </div>
              ${
                isPaid
                  ? `
                    <div class="qris-verified-overlay" id="qris-verified-badge" role="status">
                      <div class="qris-check-circle" aria-hidden="true">
                        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                          <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                      </div>
                      <div class="qris-verified-text">Sudah Dibayar</div>
                      <div class="mono-num" style="font-size:0.76rem; color:var(--ink-secondary);">
                        ${targetOrder.paidAt ? formatTimeShort(targetOrder.paidAt) : 'Terverifikasi'}
                      </div>
                    </div>
                  `
                  : ''
              }
            </div>

            <div class="bank-info-list">
              <div class="bank-info-row">
                <span style="color:var(--ink-muted);">Bank / Penyedia</span>
                <strong>${escapeHtml(settings.paymentBank)}</strong>
              </div>
              <div class="bank-info-row">
                <span style="color:var(--ink-muted);">No. Rekening</span>
                <strong class="mono-num">${escapeHtml(settings.paymentAccountNumber)}</strong>
              </div>
              <div class="bank-info-row">
                <span style="color:var(--ink-muted);">Atas Nama</span>
                <strong>${escapeHtml(settings.paymentAccountHolder)}</strong>
              </div>
              <div class="bank-info-row">
                <span style="color:var(--ink-muted);">Ref. Transaksi</span>
                <strong class="mono-num">${escapeHtml(payRef)}</strong>
              </div>
            </div>

            ${
              isPaid
                ? `
                  <div class="payment-verify-box is-verified">
                    <div style="font-weight:700; color:var(--status-green); margin-bottom:4px;">Pembayaran Terverifikasi Otomatis</div>
                    <p style="margin:0; font-size:0.85rem; color:var(--ink-secondary);">
                      Dana masuk terkonfirmasi (${escapeHtml(targetOrder.verifiedBy || 'Sistem QRIS')}). Pesanan Anda sudah otomatis diteruskan ke Dapur.
                    </p>
                    <button type="button" class="btn-primary" style="width:100%; margin-top:12px;" id="btn-view-active-order">
                      Pantau Status Dapur
                    </button>
                  </div>
                `
                : `
                  <div class="payment-verify-box is-waiting">
                    <div style="font-weight:700; color:var(--status-amber); margin-bottom:4px;">Menunggu Verifikasi Pembayaran Sistem</div>
                    <p style="margin:0; font-size:0.85rem; color:var(--ink-secondary);">
                      Sistem memantau pembayaran masuk secara otomatis setiap detik. Setelah kasir atau gateway QRIS memverifikasi dana masuk, kode QRIS ini akan otomatis ngeblur dan tercentang hijau.
                    </p>
                  </div>
                `
            }
          </div>
        </div>
      `;
    }

    // Step: Pelacak Status Pesanan Realtime
    if (appState.customerStep === 'status') {
      if (!activeOrder) {
        appState.customerStep = 'home';
        return renderCustomerView();
      }
      const meta = L.getStatusMeta(activeOrder.status);
      const totalAmount = activeOrder.items.reduce((sum, it) => sum + it.price * it.qty, 0);

      const steps = [
        { num: '01', title: 'Menunggu Pembayaran', activeAt: 0 },
        { num: '02', title: 'Menunggu Dapur', activeAt: 1 },
        { num: '03', title: 'Sedang Dibuat', activeAt: 3 },
        { num: '04', title: 'Siap Diambil / Sajikan', activeAt: 4 },
      ];

      return `
        <div class="section-header">
          <div>
            <h1 class="page-title">Status Pesanan ${escapeHtml(activeOrder.id)}</h1>
            <p class="page-subtitle">Meja ${activeOrder.tableNumber} · Dipesan pukul ${formatTimeShort(activeOrder.createdAt)} · Status diperbarui otomatis</p>
          </div>
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <button type="button" class="btn-secondary" id="btn-order-again">Pesan Menu Tambahan</button>
            <button type="button" class="btn-primary" id="btn-goto-qris-again">
              ${activeOrder.status === S.MENUNGGU_PEMBAYARAN ? 'Buka Halaman QRIS' : 'Lihat Bukti QRIS Lunas'}
            </button>
          </div>
        </div>

        <div class="surface-card">
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px;">
            <div>
              <span style="font-size:0.85rem; color:var(--ink-muted);">Status Saat Ini</span>
              <h2 style="margin:4px 0 0; font-family:var(--font-display); font-size:1.5rem;">${escapeHtml(meta.label)}</h2>
            </div>
            <span class="status-label tone-${meta.tone}">${escapeHtml(meta.label)}</span>
          </div>

          ${
            activeOrder.status === S.DIBATALKAN
              ? `<p style="margin:16px 0; color:var(--status-red); font-weight:600;">Pesanan ini telah dibatalkan oleh kasir. Silakan hubungi kasir atau buat pesanan baru.</p>`
              : `
                <div class="tracker-steps">
                  ${steps
                    .map((st, idx) => {
                      let cls = '';
                      if (activeOrder.status === S.SELESAI) {
                        cls = 'is-done';
                      } else if (idx === 0) {
                        cls = meta.stepIndex >= 1 ? 'is-done' : 'is-current';
                      } else if (idx === 1) {
                        cls = meta.stepIndex >= 3 ? 'is-done' : meta.stepIndex >= 1 ? 'is-current' : '';
                      } else if (idx === 2) {
                        cls = meta.stepIndex >= 4 ? 'is-done' : meta.stepIndex === 3 ? 'is-current' : '';
                      } else if (idx === 3) {
                        cls = meta.stepIndex >= 4 ? 'is-current' : '';
                      }
                      return `
                        <div class="tracker-step ${cls}">
                          <div class="tracker-step-num">${st.num}</div>
                          <div class="tracker-step-label">${st.title}</div>
                        </div>
                      `;
                    })
                    .join('')}
                </div>
              `
          }

          <hr class="divider-line" />
          <h3 style="margin:0 0 10px; font-size:1rem;">Detail Pesanan</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th class="text-right">Jumlah</th>
                  <th class="text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                ${activeOrder.items
                  .map(
                    (it) => `
                  <tr>
                    <td>
                      <strong>${escapeHtml(it.name)}</strong>
                      ${it.note ? `<div style="font-size:0.8rem; color:var(--ink-muted);">Catatan: ${escapeHtml(it.note)}</div>` : ''}
                    </td>
                    <td class="text-right tabular-nums">${it.qty}</td>
                    <td class="text-right tabular-nums">${L.formatRupiah(it.price * it.qty)}</td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <div style="display:flex; justify-content:space-between; margin-top:16px; font-weight:700;">
            <span>Total Dibayar (QRIS)</span>
            <span class="mono-num">${L.formatRupiah(totalAmount)}</span>
          </div>
        </div>
      `;
    }

    // Step: Daftar Menu Pelanggan
    const categories = ['Semua', 'Terlaris', 'Makanan', 'Minuman', 'Camilan'];
    const filteredMenus = menus.filter((m) => {
      const catMatch =
        appState.customerCategory === 'Semua' ||
        (appState.customerCategory === 'Terlaris' ? m.isBestSeller : m.category === appState.customerCategory);
      const q = appState.customerSearch.trim().toLowerCase();
      const searchMatch = !q || m.name.toLowerCase().includes(q) || (m.description || '').toLowerCase().includes(q);
      return catMatch && searchMatch;
    });

    const qtyByMenuId = {};
    appState.cart.forEach((c) => {
      qtyByMenuId[c.menuId] = c.qty;
    });

    return `
      <div class="section-header">
        <div>
          <h1 class="page-title">Daftar Menu ${escapeHtml(settings.restaurantName)}</h1>
          <p class="page-subtitle">
            Meja aktif: <strong>Meja ${appState.selectedTable || 1}</strong> ·
            <button type="button" id="btn-change-table" style="background:none; border:none; padding:0; color:var(--accent-orange); font-weight:600; text-decoration:underline;">Ganti Meja</button>
            ${
              activeOrder
                ? ` · <button type="button" id="btn-view-active-order" style="background:none; border:none; padding:0; color:var(--accent-brown); font-weight:600; text-decoration:underline;">Status Pesanan #${escapeHtml(activeOrder.id)}</button>`
                : ''
            }
          </p>
        </div>
      </div>

      <div class="menu-toolbar">
        <div class="segmented-tabs" role="tablist" aria-label="Kategori Menu">
          ${categories
            .map(
              (cat) => `
              <button
                type="button"
                role="tab"
                aria-selected="${appState.customerCategory === cat ? 'true' : 'false'}"
                class="tab-btn ${appState.customerCategory === cat ? 'is-active' : ''}"
                data-filter-category="${cat}"
              >
                ${cat}
              </button>
            `
            )
            .join('')}
        </div>

        <div class="search-box">
          <label for="customer-menu-search" class="hidden">Cari menu</label>
          <input
            id="customer-menu-search"
            type="search"
            class="input-field"
            style="min-width: 240px;"
            placeholder="Cari nasi goreng, rendang, es..."
            value="${escapeHtml(appState.customerSearch)}"
          />
        </div>
      </div>

      ${
        filteredMenus.length === 0
          ? `<div class="surface-card" style="text-align:center; padding:42px;">
              <p style="margin:0 0 8px; font-weight:700;">Menu tidak ditemukan</p>
              <p style="margin:0; color:var(--ink-muted);">Coba pilih kategori lain atau hapus kata kunci pencarian.</p>
            </div>`
          : `
          <div class="menu-grid">
            ${filteredMenus
              .map((m) => {
                const qty = qtyByMenuId[m.id] || 0;
                const soldOut = !m.available;
                return `
                  <article class="menu-card ${soldOut ? 'is-sold-out' : ''}">
                    <div class="menu-card-media">
                      ${renderDishMedia(m)}
                    </div>
                    <div class="menu-card-body">
                      <div class="meta-line">
                        <span>${escapeHtml(m.category)}</span>
                        ${m.isBestSeller ? `<span aria-hidden="true">·</span><span>Terlaris</span>` : ''}
                        <span aria-hidden="true">·</span>
                        <span class="${soldOut ? 'status-text-habis' : 'status-text-tersedia'}">${soldOut ? 'Habis' : 'Tersedia'}</span>
                      </div>
                      <h2 class="menu-card-title">${escapeHtml(m.name)}</h2>
                      <p class="menu-card-desc">${escapeHtml(m.description || '')}</p>
                      <div class="menu-card-footer">
                        <span class="menu-price">${L.formatRupiah(m.price)}</span>
                        <div class="qty-stepper">
                          <button
                            type="button"
                            class="stepper-btn"
                            data-menu-dec="${escapeHtml(m.id)}"
                            ${soldOut || qty === 0 ? 'disabled' : ''}
                            aria-label="Kurangi ${escapeHtml(m.name)}"
                          >-</button>
                          <span class="stepper-val">${qty}</span>
                          <button
                            type="button"
                            class="stepper-btn is-add"
                            data-menu-inc="${escapeHtml(m.id)}"
                            ${soldOut ? 'disabled' : ''}
                            aria-label="Tambah ${escapeHtml(m.name)}"
                          >+</button>
                        </div>
                      </div>
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>
        `
      }
    `;
  }

  /* --------------------------------------------------------------------------
   * 6. BAGIAN 3: PANEL DAPUR (Tanpa Login Terpisah)
   * -------------------------------------------------------------------------- */
  function renderKitchenView() {
    const orders = getOrders();
    const queue = L.getKitchenQueue(orders);
    const filtered = queue.filter((o) => {
      if (appState.kitchenFilter === 'aktif') {
        return o.status !== S.SELESAI;
      }
      if (appState.kitchenFilter === 'selesai') {
        return o.status === S.SELESAI;
      }
      return true;
    });

    const newCount = queue.filter((o) => o.status === S.MENUNGGU_DAPUR).length;
    const cookingCount = queue.filter(
      (o) => o.status === S.SEDANG_DIBUAT || o.status === S.SIAP_DISAJIKAN
    ).length;

    return `
      <div class="section-header">
        <div>
          <h1 class="page-title">Panel Dapur</h1>
          <p class="page-subtitle">
            Menampilkan pesanan yang sudah dikonfirmasi bayar ·
            <strong>${newCount} Baru</strong> · <strong>${cookingCount} Diproses</strong>
          </p>
        </div>
        <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
          <div class="segmented-tabs">
            <button type="button" class="tab-btn ${appState.kitchenFilter === 'aktif' ? 'is-active' : ''}" data-kitchen-filter="aktif">Aktif</button>
            <button type="button" class="tab-btn ${appState.kitchenFilter === 'selesai' ? 'is-active' : ''}" data-kitchen-filter="selesai">Selesai</button>
            <button type="button" class="tab-btn ${appState.kitchenFilter === 'semua' ? 'is-active' : ''}" data-kitchen-filter="semua">Semua</button>
          </div>
          <button type="button" class="btn-secondary btn-sm" id="btn-test-kitchen-sound">Tes Bunyi</button>
        </div>
      </div>

      ${
        filtered.length === 0
          ? `<div class="surface-card" style="text-align:center; padding:42px;">
              <p style="margin:0 0 6px; font-weight:700;">Belum ada antrian dapur pada filter ini</p>
              <p style="margin:0; color:var(--ink-muted);">Pesanan otomatis muncul di sini setelah Kasir mengonfirmasi pembayaran.</p>
            </div>`
          : `
          <div class="kitchen-grid">
            ${filtered
              .map((order) => {
                const meta = L.getStatusMeta(order.status);
                const badgeLabel =
                  order.status === S.MENUNGGU_DAPUR
                    ? 'Baru'
                    : order.status === S.SEDANG_DIBUAT
                    ? 'Sedang Dibuat'
                    : order.status === S.SIAP_DISAJIKAN
                    ? 'Siap Disajikan'
                    : 'Selesai';

                return `
                  <article class="kitchen-card tone-${meta.tone}">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
                      <div>
                        <strong class="mono-num" style="font-size:1.05rem;">${escapeHtml(order.id)}</strong>
                        <div class="meta-line">
                          <span>Meja ${order.tableNumber}</span>
                          <span aria-hidden="true">·</span>
                          <span>${formatTimeShort(order.createdAt)}</span>
                        </div>
                      </div>
                      <span class="status-label tone-${meta.tone}">${badgeLabel}</span>
                    </div>

                    <ul class="kitchen-item-list">
                      ${order.items
                        .map(
                          (it) => `
                        <li>
                          <div style="display:flex; justify-content:space-between; gap:8px;">
                            <strong>${escapeHtml(it.name)}</strong>
                            <span class="mono-num" style="font-weight:700;">×${it.qty}</span>
                          </div>
                          ${it.note ? `<div style="font-size:0.82rem; color:var(--accent-orange);">Catatan: ${escapeHtml(it.note)}</div>` : ''}
                        </li>
                      `
                        )
                        .join('')}
                    </ul>

                    ${
                      order.kitchenNote
                        ? `<div class="kitchen-note-box"><strong>Catatan Umum:</strong> ${escapeHtml(order.kitchenNote)}</div>`
                        : ''
                    }

                    <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:auto; padding-top:8px;">
                      ${
                        order.status === S.MENUNGGU_DAPUR
                          ? `<button type="button" class="btn-primary btn-sm" style="flex:1;" data-kitchen-status="${escapeHtml(order.id)}|${S.SEDANG_DIBUAT}">Mulai Buat</button>`
                          : ''
                      }
                      ${
                        order.status === S.SEDANG_DIBUAT
                          ? `<button type="button" class="btn-brown btn-sm" style="flex:1;" data-kitchen-status="${escapeHtml(order.id)}|${S.SIAP_DISAJIKAN}">Siap Disajikan</button>`
                          : ''
                      }
                      ${
                        order.status === S.SIAP_DISAJIKAN
                          ? `<button type="button" class="btn-primary btn-sm" style="flex:1; background:var(--status-green); border-color:var(--status-green);" data-kitchen-status="${escapeHtml(order.id)}|${S.SELESAI}">Tandai Selesai</button>`
                          : ''
                      }
                      ${
                        order.status === S.SELESAI
                          ? `<span style="font-size:0.84rem; color:var(--status-green); font-weight:600;">Pesanan telah selesai disajikan</span>`
                          : ''
                      }
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>
        `
      }
    `;
  }

  /* --------------------------------------------------------------------------
   * 7. BAGIAN 4: PANEL KASIR
   * -------------------------------------------------------------------------- */
  function renderCashierView() {
    const orders = getOrders().slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const todayKey = L.toDateKey(new Date());

    const todayPaidOrders = orders.filter(
      (o) => L.toDateKey(o.createdAt) === todayKey && L.PAID_STATUSES.has(o.status)
    );
    const todayTotal = todayPaidOrders.reduce(
      (s, o) => s + o.items.reduce((is, it) => is + it.price * it.qty, 0),
      0
    );
    const waitingConfirm = orders.filter(
      (o) => o.status === S.MENUNGGU_KONFIRMASI || o.status === S.MENUNGGU_PEMBAYARAN
    ).length;

    const filtered = orders.filter((o) => {
      if (appState.kasirFilter === 'belum') {
        return o.status === S.MENUNGGU_KONFIRMASI || o.status === S.MENUNGGU_PEMBAYARAN;
      }
      if (appState.kasirFilter === 'lunas') {
        return L.PAID_STATUSES.has(o.status);
      }
      if (appState.kasirFilter === 'batal') {
        return o.status === S.DIBATALKAN;
      }
      return true;
    });

    return `
      <div class="section-header">
        <div>
          <h1 class="page-title">Panel Kasir</h1>
          <p class="page-subtitle">Konfirmasi pembayaran QRIS agar pesanan masuk ke Dapur, cetak struk, dan pantau transaksi hari ini.</p>
        </div>
        <div class="segmented-tabs">
          <button type="button" class="tab-btn ${appState.kasirFilter === 'semua' ? 'is-active' : ''}" data-kasir-filter="semua">Semua</button>
          <button type="button" class="tab-btn ${appState.kasirFilter === 'belum' ? 'is-active' : ''}" data-kasir-filter="belum">Perlu Konfirmasi (${waitingConfirm})</button>
          <button type="button" class="tab-btn ${appState.kasirFilter === 'lunas' ? 'is-active' : ''}" data-kasir-filter="lunas">Sudah Dibayar</button>
          <button type="button" class="tab-btn ${appState.kasirFilter === 'batal' ? 'is-active' : ''}" data-kasir-filter="batal">Dibatalkan</button>
        </div>
      </div>

      <div class="kpi-grid" style="grid-template-columns: repeat(3, minmax(0, 1fr));">
        <div class="kpi-card">
          <div class="kpi-label">Menunggu Konfirmasi Bayar</div>
          <div class="kpi-value">${waitingConfirm}</div>
          <div class="kpi-sub">Periksa mutasi QRIS sebelum konfirmasi</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Transaksi Lunas Hari Ini</div>
          <div class="kpi-value">${todayPaidOrders.length}</div>
          <div class="kpi-sub">Masuk antrian dapur &amp; laporan</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total Penerimaan Hari Ini</div>
          <div class="kpi-value">${L.formatRupiah(todayTotal)}</div>
          <div class="kpi-sub">Metode pembayaran QRIS</div>
        </div>
      </div>

      <h2 style="font-size:1.1rem; margin: 0 0 12px;">Daftar Semua Pesanan</h2>
      <div class="table-wrap" style="margin-bottom:28px;">
        <table class="data-table">
          <thead>
            <tr>
              <th>No. Pesanan</th>
              <th>Meja &amp; Waktu</th>
              <th>Item Pesanan</th>
              <th class="text-right">Total</th>
              <th>Status</th>
              <th class="text-right">Aksi Kasir</th>
            </tr>
          </thead>
          <tbody>
            ${
              filtered.length === 0
                ? `<tr><td colspan="6" style="text-align:center; padding:28px; color:var(--ink-muted);">Tidak ada pesanan pada filter ini.</td></tr>`
                : filtered
                    .map((order) => {
                      const meta = L.getStatusMeta(order.status);
                      const total = order.items.reduce((s, it) => s + it.price * it.qty, 0);
                      const canConfirm =
                        order.status === S.MENUNGGU_PEMBAYARAN || order.status === S.MENUNGGU_KONFIRMASI;
                      const canCancel =
                        order.status !== S.SELESAI && order.status !== S.DIBATALKAN;
                      return `
                        <tr>
                          <td class="mono-num">
                            <strong>${escapeHtml(order.id)}</strong>
                            ${order.paymentRef ? `<div style="font-size:0.75rem; color:var(--ink-muted);">${escapeHtml(order.paymentRef)}</div>` : ''}
                          </td>
                          <td>
                            <div>Meja ${order.tableNumber}</div>
                            <div style="font-size:0.78rem; color:var(--ink-muted);">${formatDateTimeID(order.createdAt)}</div>
                          </td>
                          <td>
                            ${order.items.map((it) => `${escapeHtml(it.name)} ×${it.qty}`).join(', ')}
                          </td>
                          <td class="text-right tabular-nums"><strong>${L.formatRupiah(total)}</strong></td>
                          <td>
                            <span class="status-label tone-${meta.tone}">${escapeHtml(meta.label)}</span>
                            ${order.verifiedBy ? `<div style="font-size:0.74rem; color:var(--status-green); margin-top:3px;">${escapeHtml(order.verifiedBy)}</div>` : ''}
                          </td>
                          <td class="text-right">
                            <div style="display:inline-flex; gap:6px; flex-wrap:wrap; justify-content:flex-end;">
                              ${
                                canConfirm
                                  ? `<button type="button" class="btn-primary btn-sm" data-kasir-confirm="${escapeHtml(order.id)}">Verifikasi Bayar Masuk</button>`
                                  : ''
                              }
                              <button type="button" class="btn-secondary btn-sm" data-print-receipt="${escapeHtml(order.id)}">Cetak Struk</button>
                              ${
                                canCancel
                                  ? `<button type="button" class="btn-danger-outline btn-sm" data-kasir-cancel="${escapeHtml(order.id)}">Batalkan</button>`
                                  : ''
                              }
                            </div>
                          </td>
                        </tr>
                      `;
                    })
                    .join('')
            }
          </tbody>
        </table>
      </div>

      <h2 style="font-size:1.1rem; margin: 0 0 12px;">Riwayat Transaksi Lunas Hari Ini</h2>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>No. Pesanan</th>
              <th>Meja</th>
              <th>Metode</th>
              <th>Status Dapur</th>
              <th class="text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            ${
              todayPaidOrders.length === 0
                ? `<tr><td colspan="6" style="text-align:center; padding:24px; color:var(--ink-muted);">Belum ada transaksi lunas hari ini.</td></tr>`
                : todayPaidOrders
                    .map((o) => {
                      const total = o.items.reduce((s, it) => s + it.price * it.qty, 0);
                      const meta = L.getStatusMeta(o.status);
                      return `
                        <tr>
                          <td class="mono-num">${formatTimeShort(o.createdAt)}</td>
                          <td class="mono-num">${escapeHtml(o.id)}</td>
                          <td>Meja ${o.tableNumber}</td>
                          <td>${escapeHtml(o.paymentMethod || 'QRIS')}</td>
                          <td><span class="status-label tone-${meta.tone}">${escapeHtml(meta.label)}</span></td>
                          <td class="text-right tabular-nums">${L.formatRupiah(total)}</td>
                        </tr>
                      `;
                    })
                    .join('')
            }
          </tbody>
        </table>
      </div>
    `;
  }

  /* --------------------------------------------------------------------------
   * 8. BAGIAN 2: PANEL OWNER (Harus Login + Dashboard + Menu + Rekening + Laporan + Pengaturan)
   * -------------------------------------------------------------------------- */
  function renderOwnerLoginView() {
    const settings = getSettings();

    if (!appState.ownerConfigured) {
      return `
        <section class="login-shell">
          <h1 class="page-title" style="font-size:1.65rem;">Aktivasi Akun Owner Pertama Kali</h1>
          <p class="page-subtitle" style="margin-bottom:20px;">
            Buat kredensial Owner untuk melindungi dashboard keuangan, pengaturan menu, dan rekening QRIS ${escapeHtml(settings.restaurantName)}.
          </p>
          <form id="form-owner-bootstrap">
            <div class="form-group">
              <label class="form-label" for="boot-username">Username Owner</label>
              <input id="boot-username" name="username" type="text" class="input-field" required minlength="3" value="owner" placeholder="Contoh: owner" autocomplete="username" />
            </div>
            <div class="form-group">
              <label class="form-label" for="boot-password">Password Owner Baru</label>
              <input id="boot-password" name="password" type="password" class="input-field" required minlength="4" placeholder="Minimal 4 karakter" autocomplete="new-password" />
            </div>
            <div class="form-group">
              <label class="form-label" for="boot-pin">PIN Pemulihan (Lupa Password)</label>
              <input id="boot-pin" name="recoveryPin" type="password" class="input-field mono-num" required minlength="4" placeholder="Minimal 4 angka/karakter" />
            </div>
            <button type="submit" class="btn-primary" style="width:100%; margin-top:8px;">Aktifkan &amp; Masuk Panel Owner</button>
          </form>
        </section>
      `;
    }

    if (appState.ownerAuthView === 'forgot' && !appState.ownerEnvControlled) {
      return `
        <section class="login-shell">
          <h1 class="page-title" style="font-size:1.65rem;">Reset Password Owner</h1>
          <p class="page-subtitle" style="margin-bottom:20px;">
            Masukkan PIN Pemulihan untuk mengatur ulang kata sandi Panel Owner.
          </p>
          <form id="form-owner-forgot">
            <div class="form-group">
              <label class="form-label" for="forgot-pin">PIN Pemulihan Owner</label>
              <input id="forgot-pin" name="pin" type="password" class="input-field" required placeholder="Masukkan PIN pemulihan Anda" />
            </div>
            <div class="form-group">
              <label class="form-label" for="forgot-new-pass">Password Baru</label>
              <input id="forgot-new-pass" name="newPassword" type="password" class="input-field" required minlength="4" placeholder="Minimal 4 karakter" />
            </div>
            <div style="display:flex; gap:10px; margin-top:20px;">
              <button type="submit" class="btn-primary" style="flex:1;">Simpan Password Baru</button>
              <button type="button" class="btn-secondary" id="btn-back-login">Batal</button>
            </div>
          </form>
        </section>
      `;
    }

    return `
      <section class="login-shell">
        <h1 class="page-title" style="font-size:1.75rem;">Login Panel Owner</h1>
        <p class="page-subtitle" style="margin-bottom:20px;">
          Masuk untuk mengelola menu, rekening QRIS, laporan modal &amp; laba, serta pengaturan ${escapeHtml(settings.restaurantName)}.
        </p>

        <form id="form-owner-login">
          <div class="form-group">
            <label class="form-label" for="owner-username">Username</label>
            <input id="owner-username" name="username" type="text" class="input-field" required value="${escapeHtml(appState.ownerUsernameHint || '')}" placeholder="Masukkan username" autocomplete="username" />
          </div>
          <div class="form-group">
            <label class="form-label" for="owner-password">Password</label>
            <input id="owner-password" name="password" type="password" class="input-field" required placeholder="Masukkan password" autocomplete="current-password" />
          </div>

          ${
            !appState.ownerEnvControlled
              ? `
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:18px;">
                  <button type="button" id="btn-show-forgot" style="background:none; border:none; padding:0; color:var(--accent-orange); font-weight:600; font-size:0.86rem;">
                    Lupa Password?
                  </button>
                  <span style="font-size:0.8rem; color:var(--ink-muted);">Portal Khusus Pemilik</span>
                </div>
              `
              : `<p class="form-hint" style="margin-bottom:16px;">Akses Owner dikontrol oleh konfigurasi server.</p>`
          }

          <button type="submit" class="btn-primary" style="width:100%;">Masuk ke Panel Owner</button>
        </form>
      </section>
    `;
  }

  function renderOwnerDashboardTab() {
    const orders = getOrders();
    const menus = getMenus();
    const todayKey = L.toDateKey(new Date());

    const todayOrders = orders.filter((o) => L.toDateKey(o.createdAt) === todayKey);
    const todayPaidOrders = todayOrders.filter((o) => L.PAID_STATUSES.has(o.status));
    const todayRevenue = todayPaidOrders.reduce(
      (s, o) => s + o.items.reduce((is, it) => is + it.price * it.qty, 0),
      0
    );
    const unpaidCount = orders.filter(
      (o) => o.status === S.MENUNGGU_PEMBAYARAN || o.status === S.MENUNGGU_KONFIRMASI
    ).length;
    const processingCount = orders.filter(
      (o) =>
        o.status === S.MENUNGGU_DAPUR ||
        o.status === S.SEDANG_DIBUAT ||
        o.status === S.SIAP_DISAJIKAN
    ).length;

    // Grafik 7 hari terakhir
    const dailySeries = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(Date.now() - i * 86400 * 1000);
      const key = L.toDateKey(dt);
      const label = dt.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric' });
      const dayRev = orders
        .filter((o) => L.toDateKey(o.createdAt) === key && L.PAID_STATUSES.has(o.status))
        .reduce((s, o) => s + o.items.reduce((is, it) => is + it.price * it.qty, 0), 0);
      dailySeries.push({ label, value: dayRev });
    }
    const maxDaily = Math.max(1, ...dailySeries.map((d) => d.value));

    const menuPerf = L.analyzeMenuPerformance(menus, orders).rankedMenus.slice(0, 5);
    const maxQty = Math.max(1, ...menuPerf.map((m) => m.qtySold));

    return `
      <div class="section-header">
        <div>
          <h1 class="page-title">Dashboard Utama Owner</h1>
          <p class="page-subtitle">Ringkasan operasional hari ini dan performa penjualan terkini.</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button type="button" class="btn-secondary btn-sm" data-nav="kasir">Buka Kasir</button>
          <button type="button" class="btn-secondary btn-sm" data-nav="dapur">Buka Dapur</button>
        </div>
      </div>

      ${
        unpaidCount > 0
          ? `
          <div class="notice-bar">
            <div>
              <strong>Notifikasi Pesanan Baru:</strong> Terdapat <strong>${unpaidCount} pesanan</strong> menunggu pembayaran / konfirmasi kasir.
            </div>
            <button type="button" class="btn-primary btn-sm" data-nav="kasir">Konfirmasi di Kasir</button>
          </div>
        `
          : ''
      }

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Total Pesanan Hari Ini</div>
          <div class="kpi-value">${todayOrders.length}</div>
          <div class="kpi-sub">${todayPaidOrders.length} pesanan sudah lunas</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Pendapatan Hari Ini</div>
          <div class="kpi-value">${L.formatRupiah(todayRevenue)}</div>
          <div class="kpi-sub">Dari pesanan terkonfirmasi QRIS</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Belum Dibayar / Konfirmasi</div>
          <div class="kpi-value">${unpaidCount}</div>
          <div class="kpi-sub">Menunggu verifikasi kasir</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Sedang Diproses Dapur</div>
          <div class="kpi-value">${processingCount}</div>
          <div class="kpi-sub">Antrian masak hingga siap saji</div>
        </div>
      </div>

      <div class="charts-2col">
        <div class="chart-card">
          <h2 class="chart-title">Grafik Penjualan Harian (7 Hari Terakhir)</h2>
          ${dailySeries
            .map((d) => {
              const pct = Math.round((d.value / maxDaily) * 100);
              return `
                <div class="bar-chart-row">
                  <span>${escapeHtml(d.label)}</span>
                  <div class="bar-track"><div class="bar-fill" style="width:${pct}%;"></div></div>
                  <span class="mono-num text-right">${L.formatRupiah(d.value)}</span>
                </div>
              `;
            })
            .join('')}
        </div>

        <div class="chart-card">
          <h2 class="chart-title">Grafik Menu Terlaris (Top 5)</h2>
          ${
            menuPerf.length === 0
              ? `<p style="color:var(--ink-muted);">Belum ada data penjualan menu.</p>`
              : menuPerf
                  .map((m) => {
                    const pct = Math.round((m.qtySold / maxQty) * 100);
                    return `
                      <div class="bar-chart-row">
                        <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHtml(m.name)}">${escapeHtml(m.name)}</span>
                        <div class="bar-track"><div class="bar-fill is-brown" style="width:${pct}%;"></div></div>
                        <span class="mono-num text-right">${m.qtySold} porsi</span>
                      </div>
                    `;
                  })
                  .join('')
          }
        </div>
      </div>
    `;
  }

  function renderOwnerMenuTab() {
    const menus = getMenus();
    const editing = menus.find((m) => m.id === appState.editingMenuId);
    const formCost = editing ? editing.cost : 12000;
    const formPrice = editing ? editing.price : 25000;
    const previewProfit = formPrice - formCost;

    return `
      <div class="section-header">
        <div>
          <h1 class="page-title">Kelola Daftar Menu</h1>
          <p class="page-subtitle">Tambah, ubah, atau atur ketersediaan menu serta pantau keuntungan bersih per porsi.</p>
        </div>
      </div>

      <div class="surface-card" style="margin-bottom:24px;">
        <h2 style="margin:0 0 16px; font-size:1.1rem;">${editing ? `Edit Menu: ${escapeHtml(editing.name)}` : 'Tambah Menu Baru'}</h2>
        <form id="form-owner-menu">
          <input type="hidden" name="menuId" value="${editing ? escapeHtml(editing.id) : ''}" />
          <div class="form-row-3">
            <div class="form-group">
              <label class="form-label" for="menu-name">Nama Menu</label>
              <input id="menu-name" name="name" type="text" class="input-field" required value="${editing ? escapeHtml(editing.name) : ''}" placeholder="Contoh: Bebek Goreng Madura" />
            </div>
            <div class="form-group">
              <label class="form-label" for="menu-category">Kategori</label>
              <select id="menu-category" name="category" class="select-field">
                ${['Makanan', 'Minuman', 'Camilan']
                  .map(
                    (c) => `<option value="${c}" ${editing && editing.category === c ? 'selected' : ''}>${c}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="menu-available">Status Stok</label>
              <select id="menu-available" name="available" class="select-field">
                <option value="true" ${!editing || editing.available ? 'selected' : ''}>Tersedia</option>
                <option value="false" ${editing && !editing.available ? 'selected' : ''}>Habis</option>
              </select>
            </div>
          </div>

          <div class="form-row-3">
            <div class="form-group">
              <label class="form-label" for="menu-cost">Harga Modal (Rp)</label>
              <input id="menu-cost" name="cost" type="number" min="0" step="500" class="input-field mono-num" required value="${formCost}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="menu-price">Harga Jual (Rp)</label>
              <input id="menu-price" name="price" type="number" min="0" step="500" class="input-field mono-num" required value="${formPrice}" />
            </div>
            <div class="form-group">
              <label class="form-label">Keuntungan per Item (Otomatis)</label>
              <div id="menu-profit-preview" class="input-field mono-num" style="background:var(--bg-canvas); font-weight:700; color:var(--status-green); display:flex; align-items:center;">
                ${L.formatRupiah(previewProfit)}
              </div>
            </div>
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label" for="menu-image-file">Upload Foto Menu (Opsional)</label>
              <input id="menu-image-file" type="file" accept="image/*" class="input-field" style="padding:7px;" />
              <input type="hidden" id="menu-image-data" name="image" value="${editing ? escapeHtml(editing.image || '') : ''}" />
              <p class="form-hint">Foto disimpan langsung di LocalStorage browser.</p>
            </div>
            <div class="form-group">
              <label class="form-label" for="menu-desc">Deskripsi Singkat</label>
              <input id="menu-desc" name="description" type="text" class="input-field" value="${editing ? escapeHtml(editing.description || '') : ''}" placeholder="Penjelasan singkat bahan & rasa" />
            </div>
          </div>

          <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px;">
            <label style="display:inline-flex; align-items:center; gap:8px; font-weight:600; font-size:0.9rem;">
              <input type="checkbox" name="isBestSeller" ${editing && editing.isBestSeller ? 'checked' : ''} />
              Tampilkan di Kategori Terlaris
            </label>
            <div style="display:flex; gap:10px;">
              ${editing ? `<button type="button" class="btn-secondary" id="btn-cancel-edit-menu">Batal Edit</button>` : ''}
              <button type="submit" class="btn-primary">${editing ? 'Simpan Perubahan Menu' : 'Tambah Menu'}</button>
            </div>
          </div>
        </form>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Menu</th>
              <th>Kategori</th>
              <th class="text-right">Harga Modal</th>
              <th class="text-right">Harga Jual</th>
              <th class="text-right">Keuntungan / Item</th>
              <th>Status</th>
              <th class="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${menus
              .map((m) => {
                const profit = m.price - m.cost;
                return `
                  <tr>
                    <td>
                      <strong>${escapeHtml(m.name)}</strong>
                      ${m.isBestSeller ? `<span style="font-size:0.78rem; color:var(--accent-orange);"> · Terlaris</span>` : ''}
                    </td>
                    <td>${escapeHtml(m.category)}</td>
                    <td class="text-right tabular-nums">${L.formatRupiah(m.cost)}</td>
                    <td class="text-right tabular-nums">${L.formatRupiah(m.price)}</td>
                    <td class="text-right tabular-nums" style="color:${profit >= 0 ? 'var(--status-green)' : 'var(--status-red)'}; font-weight:700;">
                      ${L.formatRupiah(profit)}
                    </td>
                    <td>
                      <button type="button" class="status-label ${m.available ? 'tone-green' : 'tone-red'}" style="border:none;" data-toggle-menu-stock="${escapeHtml(m.id)}">
                        ${m.available ? 'Tersedia' : 'Habis'}
                      </button>
                    </td>
                    <td class="text-right">
                      <div style="display:inline-flex; gap:6px;">
                        <button type="button" class="btn-secondary btn-sm" data-edit-menu="${escapeHtml(m.id)}">Edit</button>
                        <button type="button" class="btn-danger-outline btn-sm" data-delete-menu="${escapeHtml(m.id)}">Hapus</button>
                      </div>
                    </td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderOwnerPaymentTab() {
    const settings = getSettings();
    return `
      <div class="section-header">
        <div>
          <h1 class="page-title">Pengaturan Rekening &amp; QRIS</h1>
          <p class="page-subtitle">Informasi ini ditampilkan langsung pada halaman pembayaran QRIS pelanggan.</p>
        </div>
      </div>

      <div class="checkout-grid">
        <form id="form-owner-payment" class="surface-card">
          <div class="form-group">
            <label class="form-label" for="pay-bank">Nama Bank / Penyedia QRIS</label>
            <input id="pay-bank" name="paymentBank" type="text" class="input-field" required value="${escapeHtml(settings.paymentBank)}" placeholder="BCA / BRI / Mandiri / GoPay Merchant" />
          </div>
          <div class="form-group">
            <label class="form-label" for="pay-acc-num">Nomor Rekening</label>
            <input id="pay-acc-num" name="paymentAccountNumber" type="text" class="input-field mono-num" required value="${escapeHtml(settings.paymentAccountNumber)}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="pay-acc-holder">Nama Pemilik Rekening</label>
            <input id="pay-acc-holder" name="paymentAccountHolder" type="text" class="input-field" required value="${escapeHtml(settings.paymentAccountHolder)}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="pay-qris-file">Upload / Ganti Gambar Kode QRIS</label>
            <input id="pay-qris-file" type="file" accept="image/*" class="input-field" style="padding:7px;" />
            <p class="form-hint">Unggah file gambar QRIS resmi restoran Anda (PNG/JPG).</p>
          </div>

          <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:20px;">
            <button type="submit" class="btn-primary">Simpan Rekening &amp; QRIS</button>
            ${
              settings.qrisImageDataUrl
                ? `<button type="button" class="btn-secondary" id="btn-reset-qris-img">Pakai QRIS Bawaan</button>`
                : ''
            }
          </div>
        </form>

        <div class="qris-frame">
          <h2 style="margin:0; font-size:1.05rem;">Pratinjau Tampilan Pelanggan</h2>
          <div class="qris-image-box" id="qris-preview-box">${renderQrisGraphic(settings)}</div>
          <div class="bank-info-list">
            <div class="bank-info-row"><span>Bank</span><strong>${escapeHtml(settings.paymentBank)}</strong></div>
            <div class="bank-info-row"><span>Rekening</span><strong class="mono-num">${escapeHtml(settings.paymentAccountNumber)}</strong></div>
            <div class="bank-info-row"><span>Pemilik</span><strong>${escapeHtml(settings.paymentAccountHolder)}</strong></div>
          </div>
        </div>
      </div>
    `;
  }

  function renderOwnerReportsTab() {
    const orders = getOrders();
    const menus = getMenus();
    const expenses = getExpenses();

    const filteredOrders = L.filterRecordsByPeriod(orders, appState.reportPeriod, appState.reportCustomDate);
    const filteredExpenses = L.filterRecordsByPeriod(expenses, appState.reportPeriod, appState.reportCustomDate);

    const finance = L.calculateFinancialAnalysis(filteredOrders, filteredExpenses);
    const monthlySummaries = L.calculateMonthlySummaries(orders, expenses);
    const menuAnalysis = L.analyzeMenuPerformance(menus, filteredOrders);

    const subTabs = [
      { id: 'penjualan', label: 'Laporan Penjualan' },
      { id: 'modal_laba', label: 'AI Penghitung Modal & Laba' },
      { id: 'analisis_menu', label: 'Analisis Menu' },
      { id: 'pengeluaran', label: 'Pengeluaran Tambahan' },
    ];

    const periodControls = `
      <div class="surface-card" style="padding:16px 20px; margin-bottom:22px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:14px;">
        <div class="segmented-tabs">
          ${[
            { id: 'semua', label: 'Semua' },
            { id: 'harian', label: 'Harian' },
            { id: 'mingguan', label: 'Mingguan' },
            { id: 'bulanan', label: 'Bulanan' },
            { id: 'tahunan', label: 'Tahunan' },
          ]
            .map(
              (p) =>
                `<button type="button" class="tab-btn ${appState.reportPeriod === p.id ? 'is-active' : ''}" data-report-period="${p.id}">${p.label}</button>`
            )
            .join('')}
        </div>
        <div style="display:flex; align-items:center; gap:10px;">
          <label for="report-custom-date" style="font-size:0.84rem; font-weight:600; color:var(--ink-secondary); white-space:nowrap;">Filter Tanggal:</label>
          <input id="report-custom-date" type="date" class="input-field mono-num" style="width:auto;" value="${escapeHtml(appState.reportCustomDate)}" />
          <button type="button" class="btn-secondary btn-sm" id="btn-apply-custom-date">Terapkan Tanggal</button>
        </div>
      </div>
    `;

    let innerContent = '';

    // SUB-TAB 1: LAPORAN PENJUALAN
    if (appState.ownerReportSubTab === 'penjualan') {
      const sortedOrders = filteredOrders.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      innerContent = `
        <div class="kpi-grid" style="grid-template-columns: repeat(3, minmax(0, 1fr));">
          <div class="kpi-card">
            <div class="kpi-label">Transaksi Terfilter</div>
            <div class="kpi-value">${sortedOrders.length}</div>
            <div class="kpi-sub">${finance.paidOrderCount} transaksi sudah dibayar</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Total Pendapatan Kotor</div>
            <div class="kpi-value">${L.formatRupiah(finance.totalRevenue)}</div>
            <div class="kpi-sub">Hanya menghitung pesanan lunas</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Rata-rata per Transaksi</div>
            <div class="kpi-value">${L.formatRupiah(finance.paidOrderCount ? finance.totalRevenue / finance.paidOrderCount : 0)}</div>
            <div class="kpi-sub">Metode pembayaran QRIS</div>
          </div>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>No. Pesanan</th>
                <th>Pelanggan / Meja</th>
                <th>Detail Pesanan</th>
                <th class="text-right">Total</th>
                <th>Metode</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${
                sortedOrders.length === 0
                  ? `<tr><td colspan="7" style="text-align:center; padding:28px; color:var(--ink-muted);">Tidak ada data penjualan pada periode ini.</td></tr>`
                  : sortedOrders
                      .map((o) => {
                        const total = o.items.reduce((s, it) => s + it.price * it.qty, 0);
                        const meta = L.getStatusMeta(o.status);
                        return `
                          <tr>
                            <td class="mono-num">${formatDateTimeID(o.createdAt)}</td>
                            <td class="mono-num"><strong>${escapeHtml(o.id)}</strong></td>
                            <td>Meja ${o.tableNumber}</td>
                            <td>${o.items.map((it) => `${escapeHtml(it.name)} (×${it.qty})`).join(', ')}</td>
                            <td class="text-right tabular-nums"><strong>${L.formatRupiah(total)}</strong></td>
                            <td>${escapeHtml(o.paymentMethod || 'QRIS')}</td>
                            <td><span class="status-label tone-${meta.tone}">${escapeHtml(meta.label)}</span></td>
                          </tr>
                        `;
                      })
                      .join('')
              }
            </tbody>
          </table>
        </div>
      `;
    }

    // SUB-TAB 2: AI PENGHITUNG MODAL & LABA
    if (appState.ownerReportSubTab === 'modal_laba') {
      const maxBarVal = Math.max(1, finance.totalRevenue, finance.totalCost);
      const revWidth = Math.round((finance.totalRevenue / maxBarVal) * 100);
      const costWidth = Math.round((finance.totalCost / maxBarVal) * 100);
      const maxMonthVal = Math.max(1, ...monthlySummaries.map((m) => Math.max(m.revenue, m.cost)));

      innerContent = `
        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-label">Total Modal Bahan</div>
            <div class="kpi-value">${L.formatRupiah(finance.totalCost)}</div>
            <div class="kpi-sub">Σ (Harga Modal × Terjual)</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Total Pendapatan Kotor</div>
            <div class="kpi-value">${L.formatRupiah(finance.totalRevenue)}</div>
            <div class="kpi-sub">Dari ${finance.paidOrderCount} transaksi lunas</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Laba Bersih (Sebelum Beban)</div>
            <div class="kpi-value" style="color:var(--status-green);">${L.formatRupiah(finance.grossProfit)}</div>
            <div class="kpi-sub">Pendapatan Kotor − Total Modal</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Persentase Margin Laba</div>
            <div class="kpi-value">${finance.profitMarginPct.toFixed(1)}%</div>
            <div class="kpi-sub">Laba Akhir setelah beban: ${L.formatRupiah(finance.finalNetProfit)}</div>
          </div>
        </div>

        <div class="charts-2col">
          <div class="chart-card">
            <h2 class="chart-title">Grafik Perbandingan Modal vs Pendapatan</h2>
            <div class="bar-chart-row">
              <span>Pendapatan</span>
              <div class="bar-track"><div class="bar-fill is-green" style="width:${revWidth}%;"></div></div>
              <span class="mono-num text-right">${L.formatRupiah(finance.totalRevenue)}</span>
            </div>
            <div class="bar-chart-row">
              <span>Total Modal</span>
              <div class="bar-track"><div class="bar-fill is-brown" style="width:${costWidth}%;"></div></div>
              <span class="mono-num text-right">${L.formatRupiah(finance.totalCost)}</span>
            </div>
            <hr class="divider-line" />
            <h3 style="font-size:0.92rem; margin:0 0 10px;">Perbandingan per Bulan</h3>
            ${monthlySummaries
              .map((m) => {
                const rw = Math.round((m.revenue / maxMonthVal) * 100);
                const cw = Math.round((m.cost / maxMonthVal) * 100);
                return `
                  <div style="margin-bottom:10px;">
                    <div style="display:flex; justify-content:space-between; font-size:0.82rem; margin-bottom:4px;">
                      <strong>${formatMonthLabel(m.monthKey)}</strong>
                      <span class="mono-num">Pendapatan ${L.formatRupiah(m.revenue)} · Modal ${L.formatRupiah(m.cost)}</span>
                    </div>
                    <div class="paired-bars">
                      <div class="bar-track"><div class="bar-fill is-green" style="width:${rw}%;"></div></div>
                      <div class="bar-track"><div class="bar-fill is-brown" style="width:${cw}%;"></div></div>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>

          <div class="chart-card">
            <h2 class="chart-title">Peringkat Keuntungan Produk</h2>
            <p style="font-size:0.84rem; font-weight:700; color:var(--status-green); margin:0 0 8px;">Produk Paling Untung</p>
            ${
              finance.mostProfitable.length === 0
                ? `<p style="color:var(--ink-muted);">Belum ada data produk terjual.</p>`
                : `
                <div class="table-wrap" style="margin-bottom:16px;">
                  <table class="data-table">
                    <thead><tr><th>Menu</th><th class="text-right">Terjual</th><th class="text-right">Total Laba</th></tr></thead>
                    <tbody>
                      ${finance.mostProfitable
                        .slice(0, 4)
                        .map(
                          (p) => `
                        <tr>
                          <td>${escapeHtml(p.name)}</td>
                          <td class="text-right tabular-nums">${p.qtySold}</td>
                          <td class="text-right tabular-nums" style="color:var(--status-green); font-weight:700;">${L.formatRupiah(p.profit)}</td>
                        </tr>
                      `
                        )
                        .join('')}
                    </tbody>
                  </table>
                </div>

                <p style="font-size:0.84rem; font-weight:700; color:var(--status-amber); margin:0 0 8px;">Produk Paling Sedikit Untung</p>
                <div class="table-wrap">
                  <table class="data-table">
                    <thead><tr><th>Menu</th><th class="text-right">Terjual</th><th class="text-right">Total Laba</th></tr></thead>
                    <tbody>
                      ${finance.leastProfitable
                        .slice(0, 4)
                        .map(
                          (p) => `
                        <tr>
                          <td>${escapeHtml(p.name)}</td>
                          <td class="text-right tabular-nums">${p.qtySold}</td>
                          <td class="text-right tabular-nums">${L.formatRupiah(p.profit)}</td>
                        </tr>
                      `
                        )
                        .join('')}
                    </tbody>
                  </table>
                </div>
              `
            }
          </div>
        </div>

        <h2 style="font-size:1.1rem; margin:0 0 12px;">Ringkasan Laba per Bulan</h2>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Bulan</th>
                <th class="text-right">Pesanan</th>
                <th class="text-right">Total Penjualan</th>
                <th class="text-right">Total Modal</th>
                <th class="text-right">Laba Bersih</th>
                <th class="text-right">Margin Keuntungan</th>
              </tr>
            </thead>
            <tbody>
              ${
                monthlySummaries.length === 0
                  ? `<tr><td colspan="6" style="text-align:center; padding:24px; color:var(--ink-muted);">Belum ada data bulanan.</td></tr>`
                  : monthlySummaries
                      .map(
                        (m) => `
                    <tr>
                      <td><strong>${formatMonthLabel(m.monthKey)}</strong></td>
                      <td class="text-right tabular-nums">${m.orderCount}</td>
                      <td class="text-right tabular-nums">${L.formatRupiah(m.revenue)}</td>
                      <td class="text-right tabular-nums">${L.formatRupiah(m.cost)}</td>
                      <td class="text-right tabular-nums" style="color:var(--status-green); font-weight:700;">${L.formatRupiah(m.grossProfit)}</td>
                      <td class="text-right tabular-nums">${m.marginPct.toFixed(1)}%</td>
                    </tr>
                  `
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      `;
    }

    // SUB-TAB 3: ANALISIS MENU
    if (appState.ownerReportSubTab === 'analisis_menu') {
      const top5 = menuAnalysis.rankedMenus.slice(0, 5);
      const bottom5 = menuAnalysis.leastOrdered.slice(0, 5);

      innerContent = `
        <div class="charts-2col">
          <div class="chart-card">
            <h2 class="chart-title">Menu Terlaris (Terbanyak Terjual)</h2>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Menu</th><th class="text-right">Terjual</th><th class="text-right">Omzet</th></tr></thead>
                <tbody>
                  ${top5
                    .map(
                      (m) => `
                    <tr>
                      <td><strong>${escapeHtml(m.name)}</strong><div style="font-size:0.78rem; color:var(--ink-muted);">${escapeHtml(m.category)}</div></td>
                      <td class="text-right tabular-nums">${m.qtySold} porsi</td>
                      <td class="text-right tabular-nums">${L.formatRupiah(m.revenue)}</td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="chart-card">
            <h2 class="chart-title">Menu Paling Sedikit Dipesan</h2>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Menu</th><th class="text-right">Terjual</th><th class="text-right">Margin/Item</th></tr></thead>
                <tbody>
                  ${bottom5
                    .map(
                      (m) => `
                    <tr>
                      <td><strong>${escapeHtml(m.name)}</strong><div style="font-size:0.78rem; color:var(--ink-muted);">${escapeHtml(m.category)}</div></td>
                      <td class="text-right tabular-nums">${m.qtySold} porsi</td>
                      <td class="text-right tabular-nums">${m.unitMarginPct.toFixed(0)}%</td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="charts-2col">
          <div class="chart-card">
            <h2 class="chart-title">Kontribusi Pendapatan per Kategori</h2>
            ${
              finance.categoryBreakdown.length === 0
                ? `<p style="color:var(--ink-muted);">Belum ada transaksi pada periode ini.</p>`
                : finance.categoryBreakdown
                    .map(
                      (cat) => `
                    <div class="bar-chart-row">
                      <span>${escapeHtml(cat.category)}</span>
                      <div class="bar-track"><div class="bar-fill" style="width:${Math.round(cat.sharePct)}%;"></div></div>
                      <span class="mono-num text-right">${cat.sharePct.toFixed(1)}% · ${L.formatRupiah(cat.revenue)}</span>
                    </div>
                  `
                    )
                    .join('')
            }
          </div>

          <div class="chart-card">
            <h2 class="chart-title">Saran Perbaikan &amp; Evaluasi Menu</h2>
            ${
              menuAnalysis.recommendations.length === 0
                ? `<p style="color:var(--status-green); font-weight:600;">Semua menu menunjukkan performa penjualan dan margin yang sehat.</p>`
                : menuAnalysis.recommendations
                    .map(
                      (rec) => `
                    <div style="padding:12px 0; border-bottom:1px solid var(--border-hairline);">
                      <div style="display:flex; justify-content:space-between; gap:8px;">
                        <strong>${escapeHtml(rec.name)}</strong>
                        <span class="status-label tone-amber">${rec.severity === 'evaluasi' ? 'Perlu Promosi/Hapus' : rec.severity === 'margin_rendah' ? 'Margin Rendah' : 'Sepi Peminat'}</span>
                      </div>
                      <p style="margin:4px 0; font-size:0.86rem; color:var(--ink-secondary);">${escapeHtml(rec.reason)}</p>
                      <p style="margin:0; font-size:0.84rem; color:var(--accent-brown);"><strong>Saran:</strong> ${escapeHtml(rec.suggestion)}</p>
                    </div>
                  `
                    )
                    .join('')
            }
          </div>
        </div>
      `;
    }

    // SUB-TAB 4: LAPORAN PENGELUARAN TAMBAHAN
    if (appState.ownerReportSubTab === 'pengeluaran') {
      innerContent = `
        <div class="kpi-grid" style="grid-template-columns: repeat(3, minmax(0, 1fr));">
          <div class="kpi-card">
            <div class="kpi-label">Laba Bersih (Penjualan − Modal)</div>
            <div class="kpi-value">${L.formatRupiah(finance.grossProfit)}</div>
            <div class="kpi-sub">Pada filter periode aktif</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Total Pengeluaran Tambahan</div>
            <div class="kpi-value" style="color:var(--status-red);">${L.formatRupiah(finance.totalExpenses)}</div>
            <div class="kpi-sub">Listrik, air, gaji, gas, dll</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Laba Bersih Akhir</div>
            <div class="kpi-value" style="color:${finance.finalNetProfit >= 0 ? 'var(--status-green)' : 'var(--status-red)'};">${L.formatRupiah(finance.finalNetProfit)}</div>
            <div class="kpi-sub">Laba Bersih − Pengeluaran Tambahan</div>
          </div>
        </div>

        <div class="surface-card" style="margin-bottom:24px;">
          <h2 style="margin:0 0 14px; font-size:1.05rem;">Catat Pengeluaran Operasional Baru</h2>
          <form id="form-add-expense">
            <div class="form-row-3">
              <div class="form-group">
                <label class="form-label" for="exp-title">Nama Pengeluaran</label>
                <input id="exp-title" name="title" type="text" class="input-field" required placeholder="Contoh: Listrik Bulanan" />
              </div>
              <div class="form-group">
                <label class="form-label" for="exp-category">Kategori</label>
                <select id="exp-category" name="category" class="select-field">
                  <option value="Utilitas">Listrik &amp; Air</option>
                  <option value="Gaji Karyawan">Gaji Karyawan</option>
                  <option value="Operasional Dapur">Gas &amp; Perlengkapan Dapur</option>
                  <option value="Perawatan">Perawatan &amp; Lainnya</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="exp-amount">Nominal (Rp)</label>
                <input id="exp-amount" name="amount" type="number" min="1" step="500" class="input-field mono-num" required placeholder="150000" />
              </div>
            </div>
            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label" for="exp-date">Tanggal Pengeluaran</label>
                <input id="exp-date" name="date" type="date" class="input-field mono-num" required value="${L.toDateKey(new Date())}" />
              </div>
              <div class="form-group">
                <label class="form-label" for="exp-note">Catatan</label>
                <input id="exp-note" name="note" type="text" class="input-field" placeholder="Keterangan tambahan" />
              </div>
            </div>
            <button type="submit" class="btn-primary">Simpan Pengeluaran</button>
          </form>
        </div>

        <h2 style="font-size:1.05rem; margin:0 0 10px;">Daftar Pengeluaran Tercatat</h2>
        <div class="table-wrap" style="margin-bottom:24px;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Pengeluaran</th>
                <th>Kategori</th>
                <th>Catatan</th>
                <th class="text-right">Nominal</th>
                <th class="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${
                filteredExpenses.length === 0
                  ? `<tr><td colspan="6" style="text-align:center; padding:24px; color:var(--ink-muted);">Belum ada pengeluaran pada periode ini.</td></tr>`
                  : filteredExpenses
                      .slice()
                      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
                      .map(
                        (e) => `
                    <tr>
                      <td class="mono-num">${escapeHtml(e.date)}</td>
                      <td><strong>${escapeHtml(e.title)}</strong></td>
                      <td>${escapeHtml(e.category)}</td>
                      <td>${escapeHtml(e.note || '-')}</td>
                      <td class="text-right tabular-nums">${L.formatRupiah(e.amount)}</td>
                      <td class="text-right">
                        <button type="button" class="btn-danger-outline btn-sm" data-delete-expense="${escapeHtml(e.id)}">Hapus</button>
                      </td>
                    </tr>
                  `
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>

        <h2 style="font-size:1.05rem; margin:0 0 10px;">Ringkasan Laba Bersih Akhir per Bulan</h2>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Bulan</th>
                <th class="text-right">Penjualan</th>
                <th class="text-right">Modal Bahan</th>
                <th class="text-right">Laba Bersih</th>
                <th class="text-right">Pengeluaran Lain</th>
                <th class="text-right">Laba Bersih Akhir</th>
              </tr>
            </thead>
            <tbody>
              ${monthlySummaries
                .map(
                  (m) => `
                <tr>
                  <td><strong>${formatMonthLabel(m.monthKey)}</strong></td>
                  <td class="text-right tabular-nums">${L.formatRupiah(m.revenue)}</td>
                  <td class="text-right tabular-nums">${L.formatRupiah(m.cost)}</td>
                  <td class="text-right tabular-nums">${L.formatRupiah(m.grossProfit)}</td>
                  <td class="text-right tabular-nums" style="color:var(--status-red);">${L.formatRupiah(m.expenses)}</td>
                  <td class="text-right tabular-nums" style="color:${m.finalNetProfit >= 0 ? 'var(--status-green)' : 'var(--status-red)'}; font-weight:700;">${L.formatRupiah(m.finalNetProfit)}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    return `
      <div class="section-header">
        <div>
          <h1 class="page-title">Laporan &amp; Analisis Keuangan</h1>
          <p class="page-subtitle">Penjualan, perhitungan modal &amp; laba otomatis, performa menu, dan pengeluaran operasional.</p>
        </div>
      </div>

      <div class="segmented-tabs" style="margin-bottom:18px;">
        ${subTabs
          .map(
            (st) =>
              `<button type="button" class="tab-btn ${appState.ownerReportSubTab === st.id ? 'is-active' : ''}" data-report-subtab="${st.id}">${st.label}</button>`
          )
          .join('')}
      </div>

      ${periodControls}
      ${innerContent}
    `;
  }

  function renderOwnerSettingsTab() {
    const settings = getSettings();
    const origin = window.location.origin && window.location.origin !== 'null' ? window.location.origin : '';
    const portalLinks = [
      { label: 'Portal Pelanggan (QR Meja)', url: `${origin}/`, desc: 'Hanya menu, keranjang, dan pembayaran QRIS. Tanpa tab kasir, dapur, atau owner.' },
      { label: 'Portal Kasir & Dapur', url: `${origin}/kasir`, desc: 'Khusus kasir verifikasi bayar, cetak struk, dan pantau dapur. Tanpa tab owner.' },
      { label: 'Portal Dapur Khusus', url: `${origin}/dapur`, desc: 'Tampilan khusus layar dapur untuk antrian masak.' },
      { label: 'Portal Owner', url: `${origin}/owner`, desc: 'Dashboard penuh pemilik (dilindungi login Owner).' },
    ];
    const tableLinks = [];
    for (let i = 1; i <= settings.tableCount; i++) {
      tableLinks.push(
        `<button type="button" class="btn-secondary btn-sm" data-preview-qr-table="${i}">Salin QR Meja ${i} (?meja=${i})</button>`
      );
    }

    return `
      <div class="section-header">
        <div>
          <h1 class="page-title">Pengaturan Restoran &amp; Akun</h1>
          <p class="page-subtitle">Atur identitas restoran, daftar meja QR, tautan portal terpisah, dan keamanan akun Owner.</p>
        </div>
      </div>

      <div class="surface-card" style="margin-bottom:20px;">
        <h2 style="margin:0 0 8px; font-size:1.05rem;">Alamat Portal Terpisah (Terhubung Otomatis)</h2>
        <p style="margin:0 0 14px; font-size:0.86rem; color:var(--ink-secondary);">
          Bagikan tautan di bawah ini sesuai peran masing-masing. Semua portal tetap terhubung secara realtime ke pesanan dan pembayaran yang sama.
        </p>
        <div class="charts-2col" style="margin-bottom:0;">
          ${portalLinks
            .map(
              (p) => `
              <div style="border:1px solid var(--border-subtle); border-radius:var(--radius-sm); padding:12px 14px; background:var(--bg-canvas); display:flex; flex-direction:column; gap:6px;">
                <strong style="font-size:0.92rem;">${escapeHtml(p.label)}</strong>
                <span style="font-size:0.8rem; color:var(--ink-secondary);">${escapeHtml(p.desc)}</span>
                <div style="display:flex; gap:8px; align-items:center; margin-top:4px;">
                  <input type="text" readonly class="input-field mono-num" style="font-size:0.8rem; padding:6px 10px;" value="${escapeHtml(p.url)}" aria-label="${escapeHtml(p.label)}" />
                  <button type="button" class="btn-secondary btn-sm" data-copy-url="${escapeHtml(p.url)}">Salin</button>
                </div>
              </div>
            `
            )
            .join('')}
        </div>
      </div>

      <div class="charts-2col">
        <form id="form-owner-settings" class="surface-card">
          <h2 style="margin:0 0 14px; font-size:1.05rem;">Profil Restoran &amp; Daftar Meja</h2>
          <div class="form-group">
            <label class="form-label" for="set-name">Nama Restoran</label>
            <input id="set-name" name="restaurantName" type="text" class="input-field" required value="${escapeHtml(settings.restaurantName)}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="set-tagline">Slogan / Tagline</label>
            <input id="set-tagline" name="tagline" type="text" class="input-field" value="${escapeHtml(settings.tagline)}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="set-address">Alamat Restoran</label>
            <input id="set-address" name="address" type="text" class="input-field" required value="${escapeHtml(settings.address)}" />
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label" for="set-phone">Nomor Telepon</label>
              <input id="set-phone" name="phone" type="text" class="input-field" required value="${escapeHtml(settings.phone)}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="set-hours">Jam Operasional</label>
              <input id="set-hours" name="operatingHours" type="text" class="input-field" required value="${escapeHtml(settings.operatingHours)}" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="set-tables">Jumlah Meja Tersedia (Meja 1 s.d. X)</label>
            <input id="set-tables" name="tableCount" type="number" min="1" max="60" class="input-field mono-num" required value="${settings.tableCount}" />
          </div>
          <button type="submit" class="btn-primary">Simpan Pengaturan Restoran</button>
        </form>

        <div style="display:flex; flex-direction:column; gap:20px;">
          <form id="form-owner-security" class="surface-card">
            <h2 style="margin:0 0 14px; font-size:1.05rem;">Ubah Password &amp; Akun Owner</h2>
            ${
              appState.ownerEnvControlled
                ? `<p style="margin:0; font-size:0.88rem; color:var(--ink-secondary);">Username dan password Owner sedang dikontrol melalui Secrets server (<code>OWNER_PASSWORD</code>).</p>`
                : `
                  <div class="form-group">
                    <label class="form-label" for="sec-user">Username Owner</label>
                    <input id="sec-user" name="ownerUsername" type="text" class="input-field" required minlength="3" value="${escapeHtml(appState.ownerUsername || appState.ownerUsernameHint || 'owner')}" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="sec-pass">Password Baru</label>
                    <input id="sec-pass" name="ownerPassword" type="password" class="input-field" minlength="4" placeholder="Kosongkan jika tidak ingin mengubah" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="sec-pin">PIN Pemulihan Baru (Opsional)</label>
                    <input id="sec-pin" name="recoveryPin" type="password" class="input-field mono-num" minlength="4" placeholder="Kosongkan jika tidak ingin mengubah" />
                  </div>
                  <button type="submit" class="btn-brown">Perbarui Akun Owner</button>
                `
            }
          </form>

          <div class="surface-card">
            <h2 style="margin:0 0 8px; font-size:1.05rem;">Tautan QR Meja Pelanggan</h2>
            <p style="margin:0 0 12px; font-size:0.86rem; color:var(--ink-secondary);">
              Salin tautan di bawah untuk dicetak menjadi QR Code di masing-masing meja:
            </p>
            <div style="display:flex; flex-wrap:wrap; gap:8px;">
              ${tableLinks.join('')}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderOwnerView() {
    if (!appState.ownerLoggedIn) {
      return renderOwnerLoginView();
    }

    const tabs = [
      { id: 'dashboard', label: 'Dashboard Utama' },
      { id: 'menu', label: 'Kelola Menu' },
      { id: 'rekening', label: 'Rekening & QRIS' },
      { id: 'laporan', label: 'Laporan & Analisis' },
      { id: 'pengaturan', label: 'Pengaturan Lainnya' },
    ];

    let tabBody = '';
    if (appState.ownerTab === 'dashboard') tabBody = renderOwnerDashboardTab();
    else if (appState.ownerTab === 'menu') tabBody = renderOwnerMenuTab();
    else if (appState.ownerTab === 'rekening') tabBody = renderOwnerPaymentTab();
    else if (appState.ownerTab === 'laporan') tabBody = renderOwnerReportsTab();
    else if (appState.ownerTab === 'pengaturan') tabBody = renderOwnerSettingsTab();

    return `
      <div class="owner-layout">
        <aside class="owner-sidebar" aria-label="Menu Owner">
          <div class="owner-sidebar-title">Panel Manajemen Owner</div>
          ${tabs
            .map(
              (t) => `
              <button
                type="button"
                class="sidebar-btn ${appState.ownerTab === t.id ? 'is-active' : ''}"
                data-owner-tab="${t.id}"
              >
                <span>${t.label}</span>
              </button>
            `
            )
            .join('')}
          <hr class="divider-line" style="margin:12px 0;" />
          <div class="owner-sidebar-title">Akses Operasional</div>
          <button type="button" class="sidebar-btn" data-nav="dapur">Panel Dapur</button>
          <button type="button" class="sidebar-btn" data-nav="kasir">Panel Kasir</button>
        </aside>
        <div>${tabBody}</div>
      </div>
    `;
  }

  /* --------------------------------------------------------------------------
   * 9. MODAL CETAK STRUK & KONFIRMASI IN-APP
   * -------------------------------------------------------------------------- */
  function openReceiptModal(orderId) {
    const order = getOrders().find((o) => o.id === orderId);
    if (!order) return;
    const settings = getSettings();
    const total = order.items.reduce((s, it) => s + it.price * it.qty, 0);
    const meta = L.getStatusMeta(order.status);

    const modalBackdrop = document.getElementById('modal-backdrop');
    const modalTitle = document.getElementById('modal-title');
    const modalBody = document.getElementById('modal-body');
    if (!modalBackdrop || !modalTitle || !modalBody) return;

    modalTitle.textContent = `Struk Pesanan ${order.id}`;
    modalBody.innerHTML = `
      <div class="receipt-paper">
        <div class="receipt-center">
          <strong style="font-size:1.05rem;">${escapeHtml(settings.restaurantName)}</strong>
          <div>${escapeHtml(settings.address)}</div>
          <div>Telp: ${escapeHtml(settings.phone)}</div>
        </div>
        <hr class="receipt-divider" />
        <div class="receipt-row"><span>No. Pesanan</span><strong>${escapeHtml(order.id)}</strong></div>
        <div class="receipt-row"><span>Meja</span><span>Meja ${order.tableNumber}</span></div>
        <div class="receipt-row"><span>Waktu</span><span>${formatDateTimeID(order.createdAt)}</span></div>
        <div class="receipt-row"><span>Metode</span><span>${escapeHtml(order.paymentMethod || 'QRIS')}</span></div>
        <div class="receipt-row"><span>Status</span><span>${escapeHtml(meta.label)}</span></div>
        <hr class="receipt-divider" />
        ${order.items
          .map(
            (it) => `
          <div style="margin:6px 0;">
            <div><strong>${escapeHtml(it.name)}</strong></div>
            <div class="receipt-row">
              <span>${it.qty} × ${L.formatRupiah(it.price)}</span>
              <span>${L.formatRupiah(it.price * it.qty)}</span>
            </div>
          </div>
        `
          )
          .join('')}
        <hr class="receipt-divider" />
        <div class="receipt-row" style="font-size:1rem; font-weight:700;">
          <span>TOTAL BAYAR</span>
          <span>${L.formatRupiah(total)}</span>
        </div>
        <hr class="receipt-divider" />
        <div class="receipt-center" style="margin-top:10px;">
          <div>Tanda Terima Resmi Kasir</div>
          <div>Terima kasih telah bersantap bersama kami!</div>
        </div>
      </div>
      <div class="no-print" style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
        <button type="button" class="btn-secondary" id="btn-modal-dismiss">Tutup</button>
        <button type="button" class="btn-primary" id="btn-trigger-print">Cetak Struk</button>
      </div>
    `;
    modalBackdrop.classList.remove('hidden');
  }

  function closeModal() {
    const modalBackdrop = document.getElementById('modal-backdrop');
    if (modalBackdrop) modalBackdrop.classList.add('hidden');
  }

  /* --------------------------------------------------------------------------
   * 10. AKSI & PENYIMPANAN DATA
   * -------------------------------------------------------------------------- */
  function adjustCartItem(menuId, delta) {
    const menus = getMenus();
    const menu = menus.find((m) => m.id === menuId);
    if (!menu) return;
    if (delta > 0 && !menu.available) {
      showToast('Maaf, menu ini sedang habis.', 'error');
      return;
    }

    const idx = appState.cart.findIndex((c) => c.menuId === menuId);
    if (idx === -1 && delta > 0) {
      appState.cart.push({
        menuId: menu.id,
        name: menu.name,
        category: menu.category,
        price: menu.price,
        cost: menu.cost,
        qty: 1,
        note: '',
      });
    } else if (idx !== -1) {
      const nextQty = appState.cart[idx].qty + delta;
      if (nextQty <= 0) {
        appState.cart.splice(idx, 1);
      } else {
        appState.cart[idx].qty = nextQty;
      }
    }

    persistCart();
    updateChrome();
    renderMain();
    if (!document.getElementById('cart-drawer').classList.contains('hidden')) {
      renderCartDrawer();
    }
  }

  function removeCartItem(menuId) {
    appState.cart = appState.cart.filter((c) => c.menuId !== menuId);
    persistCart();
    updateChrome();
    renderCartDrawer();
    renderMain();
  }

  const paymentChannel =
    typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('warung_nusantara_payment') : null;

  async function submitOrderToPayment() {
    if (appState.cart.length === 0) {
      showToast('Keranjang masih kosong.', 'error');
      return;
    }
    const tableNum = appState.selectedTable || 1;
    const payload = {
      tableNumber: tableNum,
      kitchenNote: appState.kitchenNote.trim(),
      items: appState.cart.map((c) => ({
        menuId: c.menuId,
        name: c.name,
        category: c.category,
        price: c.price,
        cost: c.cost,
        qty: c.qty,
        note: c.note || '',
      })),
    };

    let createdOrder = null;
    const res = await apiRequest('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!res.offline) {
      if (!res.ok || !res.data.order) {
        showToast((res.data && res.data.error) || 'Gagal membuat pesanan.', 'error');
        return;
      }
      createdOrder = res.data.order;
      const orders = getOrders().filter((o) => o.id !== createdOrder.id);
      orders.unshift(createdOrder);
      saveOrders(orders);
      if (res.data.version) appState.serverVersion = res.data.version;
    } else {
      const orders = getOrders();
      const nextNum = 1042 + orders.length;
      const orderId = `ORD-${nextNum}`;
      createdOrder = {
        id: orderId,
        tableNumber: tableNum,
        customerName: `Meja ${tableNum}`,
        status: S.MENUNGGU_PEMBAYARAN,
        paymentMethod: 'QRIS',
        paymentRef: L.createPaymentReference(orderId),
        paymentVerified: false,
        paidAmount: 0,
        paidAt: '',
        verifiedBy: '',
        kitchenNote: payload.kitchenNote,
        createdAt: new Date().toISOString(),
        items: payload.items,
      };
      orders.unshift(createdOrder);
      saveOrders(orders);
    }

    appState.activeOrderId = createdOrder.id;
    writeJson(STORAGE_KEYS.ACTIVE_ORDER, createdOrder.id);

    appState.cart = [];
    appState.kitchenNote = '';
    persistCart();

    if (paymentChannel) {
      paymentChannel.postMessage({ type: 'ORDER_CREATED', orderId: createdOrder.id });
    }

    closeCartDrawer();
    appState.customerStep = 'payment';
    renderApp();
    showToast(`Pesanan ${createdOrder.id} dibuat. Scan QRIS, sistem menunggu verifikasi otomatis.`, 'success');
  }

  /**
   * Memverifikasi pembayaran QRIS secara sah (dari Kasir atau Gateway Webhook),
   * mengubah status menjadi Menunggu Dapur, lalu menyiarkan sinyal ke layar pelanggan & server
   * agar kode QRIS otomatis ngeblur & tercentang hijau.
   */
  function verifyAndConfirmPayment(orderId, proof) {
    const orders = getOrders();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) return { ok: false, reason: 'Pesanan tidak ditemukan.' };

    const proofPayload = proof || { source: 'Verifikasi Kasir (Mutasi QRIS)' };
    const result = L.verifyOrderPayment(orders[idx], proofPayload);
    if (!result.ok) {
      return result;
    }

    orders[idx] = result.order;
    saveOrders(orders);
    playKitchenChime();

    if (paymentChannel) {
      paymentChannel.postMessage({ type: 'PAYMENT_VERIFIED', orderId: result.order.id });
    }

    if (window.location.protocol !== 'file:') {
      apiRequest(`/api/orders/${encodeURIComponent(orderId)}/verify-payment`, {
        method: 'POST',
        body: JSON.stringify(proofPayload),
      }).then((srv) => {
        if (srv.ok && srv.data && srv.data.version) {
          appState.serverVersion = srv.data.version;
        }
      });
    }

    renderApp();
    return result;
  }

  async function verifyAndConfirmPaymentAsync(orderId, proof) {
    const proofPayload = proof || { source: 'Verifikasi Kasir (Mutasi QRIS)' };
    const srv = await apiRequest(`/api/orders/${encodeURIComponent(orderId)}/verify-payment`, {
      method: 'POST',
      body: JSON.stringify(proofPayload),
    });
    if (!srv.offline) {
      if (!srv.ok || !srv.data.order) {
        return { ok: false, reason: (srv.data && (srv.data.reason || srv.data.error)) || 'Gagal memverifikasi.' };
      }
      const orders = getOrders();
      const idx = orders.findIndex((o) => o.id === orderId);
      if (idx !== -1) orders[idx] = srv.data.order;
      else orders.unshift(srv.data.order);
      saveOrders(orders);
      if (srv.data.version) appState.serverVersion = srv.data.version;
      playKitchenChime();
      if (paymentChannel) {
        paymentChannel.postMessage({ type: 'PAYMENT_VERIFIED', orderId });
      }
      renderApp();
      return { ok: true, order: srv.data.order };
    }
    return verifyAndConfirmPayment(orderId, proofPayload);
  }

  async function updateOrderStatus(orderId, nextStatus) {
    const orders = getOrders();
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;

    const wasPaid = L.PAID_STATUSES.has(target.status);
    target.status = nextStatus;
    saveOrders(orders);

    if (!wasPaid && nextStatus === S.MENUNGGU_DAPUR) {
      playKitchenChime();
    }
    renderApp();

    const srv = await apiRequest(`/api/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'POST',
      body: JSON.stringify({ status: nextStatus }),
    });
    if (!srv.offline && srv.ok && srv.data.version) {
      appState.serverVersion = srv.data.version;
    }
  }

  // Jembatan integrasi Gateway QRIS (Midtrans/Xendit/Callback eksternal)
  window.WarungPaymentSystem = {
    verifyQrisPayment: function (orderId, paidAmount, paymentRef) {
      return verifyAndConfirmPayment(orderId, {
        paidAmount,
        paymentRef,
        source: 'Gateway QRIS Otomatis',
      });
    },
  };

  /* --------------------------------------------------------------------------
   * 11. EVENT DELEGATION GLOBAL (Tahan Render Ulang)
   * -------------------------------------------------------------------------- */
  function attachEvents() {
    document.addEventListener('click', async (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;

      // Navigasi antar Portal (Dibatasi ketat sesuai portalMode masing-masing URL)
      const navTrigger = target.closest('[data-nav]');
      if (navTrigger) {
        e.preventDefault();
        const requested = navTrigger.getAttribute('data-nav') || appState.portalMode;
        if (setRoute(requested)) {
          closeCartDrawer();
          renderApp();
        }
        return;
      }

      // Pilih nomor meja di Halaman Utama Pelanggan
      const tableBtn = target.closest('[data-select-table]');
      if (tableBtn) {
        appState.selectedTable = Number(tableBtn.getAttribute('data-select-table'));
        persistCart();
        renderApp();
        return;
      }

      if (target.id === 'btn-start-ordering') {
        if (!appState.selectedTable) return;
        appState.customerStep = 'menu';
        renderApp();
        return;
      }

      if (target.id === 'btn-change-table') {
        appState.customerStep = 'home';
        renderApp();
        return;
      }

      if (target.id === 'btn-view-active-order') {
        appState.customerStep = 'status';
        renderApp();
        return;
      }

      if (target.id === 'btn-back-to-menu' || target.id === 'btn-order-again') {
        appState.customerStep = 'menu';
        renderApp();
        return;
      }

      if (target.id === 'btn-goto-qris-again') {
        appState.customerStep = 'payment';
        renderApp();
        return;
      }

      // Filter kategori menu pelanggan
      const catBtn = target.closest('[data-filter-category]');
      if (catBtn) {
        appState.customerCategory = catBtn.getAttribute('data-filter-category') || 'Semua';
        renderMain();
        return;
      }

      // Stepper keranjang di menu & di drawer
      const incBtn = target.closest('[data-menu-inc], [data-cart-inc]');
      if (incBtn) {
        const id = incBtn.getAttribute('data-menu-inc') || incBtn.getAttribute('data-cart-inc');
        adjustCartItem(id, 1);
        return;
      }
      const decBtn = target.closest('[data-menu-dec], [data-cart-dec]');
      if (decBtn) {
        const id = decBtn.getAttribute('data-menu-dec') || decBtn.getAttribute('data-cart-dec');
        adjustCartItem(id, -1);
        return;
      }
      const delBtn = target.closest('[data-cart-del]');
      if (delBtn) {
        removeCartItem(delBtn.getAttribute('data-cart-del'));
        return;
      }

      // Buka/Tutup Drawer Keranjang
      if (target.id === 'btn-open-cart' || target.id === 'btn-open-cart-inline') {
        openCartDrawer();
        return;
      }
      if (target.id === 'btn-close-cart' || target.id === 'btn-cart-browse' || target.id === 'cart-drawer') {
        closeCartDrawer();
        return;
      }
      if (target.id === 'btn-proceed-payment') {
        submitOrderToPayment();
        return;
      }

      // Panel Dapur
      const kFilter = target.closest('[data-kitchen-filter]');
      if (kFilter) {
        appState.kitchenFilter = kFilter.getAttribute('data-kitchen-filter') || 'aktif';
        renderMain();
        return;
      }
      const kAction = target.closest('[data-kitchen-status]');
      if (kAction) {
        const [orderId, nextStatus] = (kAction.getAttribute('data-kitchen-status') || '').split('|');
        updateOrderStatus(orderId, nextStatus);
        showToast(`Status pesanan ${orderId} diperbarui.`, 'success');
        return;
      }
      if (target.id === 'btn-toggle-kitchen-sound') {
        appState.kitchenSoundEnabled = !appState.kitchenSoundEnabled;
        updateChrome();
        if (appState.kitchenSoundEnabled) playKitchenChime();
        return;
      }
      if (target.id === 'btn-test-kitchen-sound') {
        appState.kitchenSoundEnabled = true;
        updateChrome();
        playKitchenChime();
        showToast('Bunyi notifikasi dapur diputar.', 'success');
        return;
      }

      // Panel Kasir
      const kasirFilterBtn = target.closest('[data-kasir-filter]');
      if (kasirFilterBtn) {
        appState.kasirFilter = kasirFilterBtn.getAttribute('data-kasir-filter') || 'semua';
        renderMain();
        return;
      }
      const kasirConfirmBtn = target.closest('[data-kasir-confirm]');
      if (kasirConfirmBtn) {
        const oid = kasirConfirmBtn.getAttribute('data-kasir-confirm');
        const order = getOrders().find((o) => o.id === oid);
        const res = await verifyAndConfirmPaymentAsync(oid, {
          paidAmount: order ? L.calculateOrderTotal(order) : 0,
          paymentRef: order ? order.paymentRef : '',
          source: 'Verifikasi Kasir (Mutasi QRIS)',
        });
        if (res.ok) {
          showToast(`Pembayaran ${oid} terverifikasi! QRIS pelanggan otomatis tercentang & pesanan masuk Dapur.`, 'success');
        } else {
          showToast(res.reason || 'Gagal memverifikasi pembayaran.', 'error');
        }
        return;
      }
      const kasirCancelBtn = target.closest('[data-kasir-cancel]');
      if (kasirCancelBtn) {
        const oid = kasirCancelBtn.getAttribute('data-kasir-cancel');
        await updateOrderStatus(oid, S.DIBATALKAN);
        showToast(`Pesanan ${oid} dibatalkan.`, 'error');
        return;
      }
      const printBtn = target.closest('[data-print-receipt]');
      if (printBtn) {
        openReceiptModal(printBtn.getAttribute('data-print-receipt'));
        return;
      }

      // Modal controls
      if (
        target.id === 'btn-close-modal' ||
        target.id === 'btn-modal-dismiss' ||
        target.id === 'modal-backdrop'
      ) {
        closeModal();
        return;
      }
      if (target.id === 'btn-trigger-print') {
        window.print();
        return;
      }

      // Panel Owner Auth & Navigation
      if (target.id === 'btn-show-forgot') {
        appState.ownerAuthView = 'forgot';
        renderMain();
        return;
      }
      if (target.id === 'btn-back-login') {
        appState.ownerAuthView = 'login';
        renderMain();
        return;
      }
      if (target.id === 'btn-owner-logout') {
        appState.ownerLoggedIn = false;
        appState.ownerToken = '';
        appState.ownerUsername = '';
        appState.route = 'owner';
        renderApp();
        showToast('Anda telah keluar dari Panel Owner.');
        return;
      }
      const ownerTabBtn = target.closest('[data-owner-tab]');
      if (ownerTabBtn) {
        appState.ownerTab = ownerTabBtn.getAttribute('data-owner-tab') || 'dashboard';
        renderMain();
        return;
      }

      // Kelola Menu Owner
      const editMenuBtn = target.closest('[data-edit-menu]');
      if (editMenuBtn) {
        appState.editingMenuId = editMenuBtn.getAttribute('data-edit-menu') || '';
        renderMain();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (target.id === 'btn-cancel-edit-menu') {
        appState.editingMenuId = '';
        renderMain();
        return;
      }
      const delMenuBtn = target.closest('[data-delete-menu]');
      if (delMenuBtn) {
        const id = delMenuBtn.getAttribute('data-delete-menu');
        const srv = await apiRequest(`/api/owner/menus/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!srv.offline) {
          if (!srv.ok) {
            showToast((srv.data && srv.data.error) || 'Gagal menghapus menu.', 'error');
            return;
          }
          saveMenus(srv.data.menus);
        } else {
          saveMenus(getMenus().filter((m) => m.id !== id));
        }
        if (appState.editingMenuId === id) appState.editingMenuId = '';
        renderMain();
        showToast('Menu berhasil dihapus.', 'success');
        return;
      }
      const toggleStockBtn = target.closest('[data-toggle-menu-stock]');
      if (toggleStockBtn) {
        const id = toggleStockBtn.getAttribute('data-toggle-menu-stock');
        const srv = await apiRequest(`/api/owner/menus/${encodeURIComponent(id)}/toggle-stock`, { method: 'POST' });
        if (!srv.offline) {
          if (srv.ok) {
            saveMenus(srv.data.menus);
            renderMain();
          }
        } else {
          const menus = getMenus();
          const item = menus.find((m) => m.id === id);
          if (item) {
            item.available = !item.available;
            saveMenus(menus);
            renderMain();
          }
        }
        return;
      }

      // Reset QRIS Image
      if (target.id === 'btn-reset-qris-img') {
        const settings = getSettings();
        settings.qrisImageDataUrl = '';
        const srv = await apiRequest('/api/owner/settings', {
          method: 'PUT',
          body: JSON.stringify({ qrisImageDataUrl: '' }),
        });
        if (!srv.offline && srv.ok && srv.data.settings) {
          saveSettings(srv.data.settings);
        } else {
          saveSettings(settings);
        }
        renderMain();
        showToast('Kode QRIS dikembalikan ke tampilan bawaan.', 'success');
        return;
      }

      // Laporan Sub-tabs & Filter Periode
      const repSubTab = target.closest('[data-report-subtab]');
      if (repSubTab) {
        appState.ownerReportSubTab = repSubTab.getAttribute('data-report-subtab') || 'penjualan';
        renderMain();
        return;
      }
      const repPeriodBtn = target.closest('[data-report-period]');
      if (repPeriodBtn) {
        appState.reportPeriod = repPeriodBtn.getAttribute('data-report-period') || 'semua';
        renderMain();
        return;
      }
      if (target.id === 'btn-apply-custom-date') {
        const dateEl = document.getElementById('report-custom-date');
        if (dateEl && dateEl.value) {
          appState.reportCustomDate = dateEl.value;
          appState.reportPeriod = 'tanggal';
          renderMain();
        }
        return;
      }

      // Hapus Pengeluaran Tambahan
      const delExpBtn = target.closest('[data-delete-expense]');
      if (delExpBtn) {
        const id = delExpBtn.getAttribute('data-delete-expense');
        const srv = await apiRequest(`/api/owner/expenses/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!srv.offline) {
          if (srv.ok && Array.isArray(srv.data.expenses)) {
            saveExpenses(srv.data.expenses);
          }
        } else {
          saveExpenses(getExpenses().filter((ex) => ex.id !== id));
        }
        renderMain();
        showToast('Catatan pengeluaran dihapus.', 'success');
        return;
      }

      // Salin Tautan Portal Terpisah
      const copyUrlBtn = target.closest('[data-copy-url]');
      if (copyUrlBtn) {
        const urlToCopy = copyUrlBtn.getAttribute('data-copy-url') || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(urlToCopy).catch(() => {});
        }
        showToast(`Tautan disalin: ${urlToCopy}`, 'success');
        return;
      }

      // Salin Tautan QR Meja dari Pengaturan Owner
      const previewQrBtn = target.closest('[data-preview-qr-table]');
      if (previewQrBtn) {
        const num = Number(previewQrBtn.getAttribute('data-preview-qr-table'));
        const origin = window.location.origin && window.location.origin !== 'null' ? window.location.origin : '';
        const qrUrl = `${origin}/?meja=${num}`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(qrUrl).catch(() => {});
        }
        showToast(`Tautan QR Meja ${num} disalin: ${qrUrl}`, 'success');
        return;
      }
    });

    // Input Event (Search, Cart Notes, Live Profit Calculation)
    document.addEventListener('input', (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;

      if (target.id === 'customer-menu-search') {
        appState.customerSearch = target.value;
        const pos = target.selectionStart;
        renderMain();
        const reFocus = document.getElementById('customer-menu-search');
        if (reFocus) {
          reFocus.focus();
          reFocus.setSelectionRange(pos, pos);
        }
        return;
      }

      const noteMenuId = target.getAttribute('data-cart-note');
      if (noteMenuId) {
        const item = appState.cart.find((c) => c.menuId === noteMenuId);
        if (item) {
          item.note = target.value;
          persistCart();
        }
        return;
      }

      if (target.id === 'cart-general-note') {
        appState.kitchenNote = target.value;
        persistCart();
        return;
      }

      if (target.id === 'menu-cost' || target.id === 'menu-price') {
        const costEl = document.getElementById('menu-cost');
        const priceEl = document.getElementById('menu-price');
        const previewEl = document.getElementById('menu-profit-preview');
        if (costEl && priceEl && previewEl) {
          const profit = (Number(priceEl.value) || 0) - (Number(costEl.value) || 0);
          previewEl.textContent = L.formatRupiah(profit);
          previewEl.style.color = profit >= 0 ? 'var(--status-green)' : 'var(--status-red)';
        }
      }
    });

    // File Upload Listeners (Foto Menu & Gambar QRIS)
    document.addEventListener('change', (e) => {
      const target = e.target;
      if (!(target instanceof HTMLInputElement)) return;

      if (target.id === 'menu-image-file' && target.files && target.files[0]) {
        const reader = new FileReader();
        reader.onload = () => {
          const hiddenInput = document.getElementById('menu-image-data');
          if (hiddenInput && typeof reader.result === 'string') {
            hiddenInput.value = reader.result;
            showToast('Foto menu siap disimpan.', 'success');
          }
        };
        reader.readAsDataURL(target.files[0]);
      }

      if (target.id === 'pay-qris-file' && target.files && target.files[0]) {
        const reader = new FileReader();
        reader.onload = async () => {
          if (typeof reader.result === 'string') {
            const settings = getSettings();
            settings.qrisImageDataUrl = reader.result;
            const srv = await apiRequest('/api/owner/settings', {
              method: 'PUT',
              body: JSON.stringify({ qrisImageDataUrl: reader.result }),
            });
            if (!srv.offline && srv.ok && srv.data.settings) {
              saveSettings(srv.data.settings);
            } else {
              saveSettings(settings);
            }
            renderMain();
            showToast('Gambar QRIS berhasil diperbarui.', 'success');
          }
        };
        reader.readAsDataURL(target.files[0]);
      }
    });

    // Submit Forms
    document.addEventListener('submit', async (e) => {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;

      if (form.id === 'form-owner-bootstrap') {
        e.preventDefault();
        const fd = new FormData(form);
        const username = String(fd.get('username') || '').trim();
        const password = String(fd.get('password') || '');
        const recoveryPin = String(fd.get('recoveryPin') || '').trim();

        const srv = await apiRequest('/api/owner/bootstrap', {
          method: 'POST',
          body: JSON.stringify({ username, password, recoveryPin }),
        });

        if (!srv.offline) {
          if (!srv.ok || !srv.data.token) {
            showToast((srv.data && srv.data.error) || 'Gagal mengaktifkan akun Owner.', 'error');
            return;
          }
          appState.ownerConfigured = true;
          appState.ownerLoggedIn = true;
          appState.ownerToken = srv.data.token;
          appState.ownerUsername = srv.data.username || username;
          renderApp();
          showToast('Akun Owner berhasil diaktifkan & masuk.', 'success');
        } else {
          writeJson(STORAGE_KEYS.OWNER_LOCAL_CREDS, { username, password, recoveryPin });
          appState.ownerConfigured = true;
          appState.ownerLoggedIn = true;
          appState.ownerUsername = username;
          renderApp();
          showToast('Akun Owner lokal berhasil dibuat.', 'success');
        }
        return;
      }

      if (form.id === 'form-owner-login') {
        e.preventDefault();
        const fd = new FormData(form);
        const username = String(fd.get('username') || '').trim();
        const password = String(fd.get('password') || '');

        const srv = await apiRequest('/api/owner/login', {
          method: 'POST',
          body: JSON.stringify({ username, password }),
        });

        if (!srv.offline) {
          if (!srv.ok || !srv.data.token) {
            showToast((srv.data && srv.data.error) || 'Username atau password salah.', 'error');
            return;
          }
          appState.ownerLoggedIn = true;
          appState.ownerToken = srv.data.token;
          appState.ownerUsername = srv.data.username || username;
          renderApp();
          showToast('Berhasil masuk ke Panel Owner.', 'success');
        } else {
          const localCreds = readJson(STORAGE_KEYS.OWNER_LOCAL_CREDS, null);
          if (localCreds && username === localCreds.username && password === localCreds.password) {
            appState.ownerLoggedIn = true;
            appState.ownerUsername = username;
            renderApp();
            showToast('Berhasil masuk ke Panel Owner.', 'success');
          } else {
            showToast('Username atau password salah.', 'error');
          }
        }
        return;
      }

      if (form.id === 'form-owner-forgot') {
        e.preventDefault();
        const fd = new FormData(form);
        const pin = String(fd.get('pin') || '').trim();
        const newPassword = String(fd.get('newPassword') || '');

        const srv = await apiRequest('/api/owner/reset-password', {
          method: 'POST',
          body: JSON.stringify({ pin, newPassword }),
        });

        if (!srv.offline) {
          if (!srv.ok) {
            showToast((srv.data && srv.data.error) || 'PIN Pemulihan tidak sesuai.', 'error');
            return;
          }
          appState.ownerAuthView = 'login';
          renderMain();
          showToast('Password Owner berhasil diperbarui. Silakan login.', 'success');
        } else {
          const localCreds = readJson(STORAGE_KEYS.OWNER_LOCAL_CREDS, null);
          if (!localCreds || pin !== String(localCreds.recoveryPin || '').trim()) {
            showToast('PIN Pemulihan tidak sesuai.', 'error');
            return;
          }
          localCreds.password = newPassword;
          writeJson(STORAGE_KEYS.OWNER_LOCAL_CREDS, localCreds);
          appState.ownerAuthView = 'login';
          renderMain();
          showToast('Password Owner berhasil diperbarui. Silakan login.', 'success');
        }
        return;
      }

      if (form.id === 'form-owner-menu') {
        e.preventDefault();
        const fd = new FormData(form);
        const editId = String(fd.get('menuId') || '');
        const payload = {
          id: editId || `menu-${Date.now()}`,
          name: String(fd.get('name')).trim(),
          category: String(fd.get('category')),
          cost: Math.max(0, Number(fd.get('cost')) || 0),
          price: Math.max(0, Number(fd.get('price')) || 0),
          available: fd.get('available') === 'true',
          isBestSeller: fd.get('isBestSeller') === 'on',
          description: String(fd.get('description') || '').trim(),
          image: String(fd.get('image') || '').trim(),
        };

        const srv = await apiRequest('/api/owner/menus', {
          method: 'POST',
          body: JSON.stringify(payload),
        });

        if (!srv.offline) {
          if (!srv.ok) {
            showToast((srv.data && srv.data.error) || 'Gagal menyimpan menu.', 'error');
            return;
          }
          saveMenus(srv.data.menus);
        } else {
          const menus = getMenus();
          if (editId) {
            const idx = menus.findIndex((m) => m.id === editId);
            if (idx !== -1) menus[idx] = payload;
          } else {
            menus.unshift(payload);
          }
          saveMenus(menus);
        }

        appState.editingMenuId = '';
        renderMain();
        showToast(editId ? `Menu "${payload.name}" diperbarui.` : `Menu "${payload.name}" ditambahkan.`, 'success');
        return;
      }

      if (form.id === 'form-owner-payment') {
        e.preventDefault();
        const fd = new FormData(form);
        const patch = {
          paymentBank: String(fd.get('paymentBank')).trim(),
          paymentAccountNumber: String(fd.get('paymentAccountNumber')).trim(),
          paymentAccountHolder: String(fd.get('paymentAccountHolder')).trim(),
        };
        const srv = await apiRequest('/api/owner/settings', {
          method: 'PUT',
          body: JSON.stringify(patch),
        });
        if (!srv.offline && srv.ok && srv.data.settings) {
          saveSettings(srv.data.settings);
        } else {
          saveSettings(Object.assign(getSettings(), patch));
        }
        renderMain();
        showToast('Informasi rekening & QRIS berhasil disimpan.', 'success');
        return;
      }

      if (form.id === 'form-add-expense') {
        e.preventDefault();
        const fd = new FormData(form);
        const expPayload = {
          title: String(fd.get('title')).trim(),
          category: String(fd.get('category')),
          amount: Math.max(1, Number(fd.get('amount')) || 0),
          date: String(fd.get('date')),
          note: String(fd.get('note') || '').trim(),
        };
        const srv = await apiRequest('/api/owner/expenses', {
          method: 'POST',
          body: JSON.stringify(expPayload),
        });
        if (!srv.offline && srv.ok && Array.isArray(srv.data.expenses)) {
          saveExpenses(srv.data.expenses);
        } else {
          const expenses = getExpenses();
          expenses.unshift(Object.assign({ id: `EXP-${Date.now()}` }, expPayload));
          saveExpenses(expenses);
        }
        renderMain();
        showToast('Pengeluaran operasional berhasil dicatat.', 'success');
        return;
      }

      if (form.id === 'form-owner-settings') {
        e.preventDefault();
        const fd = new FormData(form);
        const patch = {
          restaurantName: String(fd.get('restaurantName')).trim(),
          tagline: String(fd.get('tagline')).trim(),
          address: String(fd.get('address')).trim(),
          phone: String(fd.get('phone')).trim(),
          operatingHours: String(fd.get('operatingHours')).trim(),
          tableCount: Math.max(1, Math.min(60, Number(fd.get('tableCount')) || 10)),
        };
        const srv = await apiRequest('/api/owner/settings', {
          method: 'PUT',
          body: JSON.stringify(patch),
        });
        if (!srv.offline && srv.ok && srv.data.settings) {
          saveSettings(srv.data.settings);
        } else {
          saveSettings(Object.assign(getSettings(), patch));
        }
        renderApp();
        showToast('Pengaturan restoran berhasil disimpan.', 'success');
        return;
      }

      if (form.id === 'form-owner-security') {
        e.preventDefault();
        const fd = new FormData(form);
        const ownerUsername = String(fd.get('ownerUsername') || '').trim();
        const ownerPassword = String(fd.get('ownerPassword') || '').trim();
        const recoveryPin = String(fd.get('recoveryPin') || '').trim();

        const srv = await apiRequest('/api/owner/security', {
          method: 'PUT',
          body: JSON.stringify({ ownerUsername, ownerPassword, recoveryPin }),
        });

        if (!srv.offline) {
          if (!srv.ok) {
            showToast((srv.data && srv.data.error) || 'Gagal memperbarui akun Owner.', 'error');
            return;
          }
          appState.ownerUsername = srv.data.username || ownerUsername;
          appState.ownerUsernameHint = appState.ownerUsername;
        } else {
          const localCreds = readJson(STORAGE_KEYS.OWNER_LOCAL_CREDS, { username: 'owner', password: '', recoveryPin: '' });
          if (ownerUsername.length >= 3) localCreds.username = ownerUsername;
          if (ownerPassword.length >= 4) localCreds.password = ownerPassword;
          if (recoveryPin.length >= 4) localCreds.recoveryPin = recoveryPin;
          writeJson(STORAGE_KEYS.OWNER_LOCAL_CREDS, localCreds);
        }

        renderMain();
        showToast('Akun & PIN pemulihan Owner berhasil diperbarui.', 'success');
      }
    });
  }

  /* --------------------------------------------------------------------------
   * 12. RENDER UTAMA & SINKRONISASI REALTIME ANTAR PORTAL & PERANGKAT
   * -------------------------------------------------------------------------- */
  function renderMain() {
    const main = document.getElementById('app-main');
    if (!main) return;

    if (!L.canAccessRoute(appState.portalMode, appState.route)) {
      appState.route = appState.portalMode;
    }

    if (appState.route === 'pelanggan') main.innerHTML = renderCustomerView();
    else if (appState.route === 'kasir') main.innerHTML = renderCashierView();
    else if (appState.route === 'dapur') main.innerHTML = renderKitchenView();
    else if (appState.route === 'owner') main.innerHTML = renderOwnerView();
  }

  function renderApp() {
    updateChrome();
    renderMain();
  }

  function handleUrlParameters() {
    if (appState.portalMode !== 'pelanggan') return;
    const params = new URLSearchParams(window.location.search);
    const meja = Number(params.get('meja'));
    if (meja >= 1) {
      appState.selectedTable = meja;
      appState.route = 'pelanggan';
      appState.customerStep = 'menu';
      persistCart();
    } else if (params.get('autostart') === '1') {
      appState.selectedTable = appState.selectedTable || 1;
      appState.route = 'pelanggan';
      appState.customerStep = 'menu';
      persistCart();
    }
  }

  function processPaymentWebhooks() {
    const raw = localStorage.getItem('wn_payment_webhooks_v1');
    if (!raw) return;
    try {
      const events = JSON.parse(raw);
      if (!Array.isArray(events) || events.length === 0) return;
      localStorage.removeItem('wn_payment_webhooks_v1');
      for (const ev of events) {
        if (ev && ev.orderId) {
          verifyAndConfirmPayment(ev.orderId, {
            paidAmount: ev.paidAmount,
            paymentRef: ev.paymentRef,
            source: ev.source || 'Gateway QRIS Otomatis',
          });
        }
      }
    } catch (_e) {
      // Abaikan payload webhook tidak valid
    }
  }

  function startRealtimeSync() {
    let wasActiveOrderPaid = false;
    const initialActive = getOrders().find((o) => o.id === appState.activeOrderId);
    wasActiveOrderPaid = L.isOrderPaid(initialActive);
    appState.lastKnownPaidCount = getOrders().filter((o) => o.status === S.MENUNGGU_DAPUR).length;

    const handleSyncTick = () => {
      processPaymentWebhooks();

      const orders = getOrders();
      const active = orders.find((o) => o.id === appState.activeOrderId);
      const nowPaid = L.isOrderPaid(active);
      if (!wasActiveOrderPaid && nowPaid) {
        wasActiveOrderPaid = true;
        if (appState.route === 'pelanggan') {
          showToast('Pembayaran QRIS terverifikasi lunas! Pesanan diteruskan ke Dapur.', 'success');
        }
      } else {
        wasActiveOrderPaid = nowPaid;
      }

      const waitingKitchen = orders.filter((o) => o.status === S.MENUNGGU_DAPUR).length;
      if (waitingKitchen > appState.lastKnownPaidCount && appState.route === 'dapur') {
        playKitchenChime();
        showToast('Pesanan baru masuk ke Dapur!', 'success');
      }
      appState.lastKnownPaidCount = waitingKitchen;
    };

    if (window.location.protocol !== 'file:' && typeof EventSource !== 'undefined') {
      try {
        const es = new EventSource('/api/events');
        es.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data);
            if (msg && msg.type === 'STATE_UPDATED') {
              syncFromServer(false, true).then(() => handleSyncTick());
            }
          } catch (_err) {
            // Abaikan pesan SSE tidak valid
          }
        };
      } catch (_err) {
        // Fallback ke polling biasa
      }
    }

    if (paymentChannel) {
      paymentChannel.addEventListener('message', (msg) => {
        if (msg.data && (msg.data.type === 'PAYMENT_VERIFIED' || msg.data.type === 'ORDER_CREATED')) {
          handleSyncTick();
          renderApp();
        }
      });
    }

    window.addEventListener('storage', (ev) => {
      if (
        ev.key === STORAGE_KEYS.ORDERS ||
        ev.key === STORAGE_KEYS.MENUS ||
        ev.key === STORAGE_KEYS.SETTINGS ||
        ev.key === 'wn_payment_webhooks_v1'
      ) {
        handleSyncTick();
        renderApp();
      }
    });

    // Polling sinkronisasi setiap 1.5 detik (hanya render ulang jika versi server berubah atau ada webhook baru)
    setInterval(async () => {
      const activeEl = document.activeElement;
      const isTyping =
        activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA');

      if (window.location.protocol !== 'file:') {
        await syncFromServer(false, !isTyping);
      }

      handleSyncTick();
    }, 1500);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    ensureSeededStorage();
    handleUrlParameters();
    attachEvents();
    renderApp();
    await syncFromServer(false, true);
    startRealtimeSync();
  });
})();
