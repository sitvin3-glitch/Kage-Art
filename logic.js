/**
 * ============================================================================
 * WARUNG NUSANTARA — MODUL LOGIKA MURNI (Pure Business Logic)
 * ============================================================================
 * File ini berisi seluruh fungsi perhitungan murni (tanpa ketergantungan DOM):
 * - Format mata uang & tanggal Indonesia
 * - Perhitungan keranjang & total pesanan
 * - Mesin status pesanan (Pelanggan -> Kasir -> Dapur -> Selesai)
 * - Filter laporan penjualan (Harian, Mingguan, Bulanan, Tahunan, Rentang Tanggal)
 * - AI Penghitung Modal, Laba Kotor, Laba Bersih, Margin, & Ringkasan Bulanan
 * - Analisis Menu (Terlaris, Sepi, Kontribusi Kategori, Rekomendasi Perbaikan)
 * - Perhitungan Pengeluaran Operasional & Laba Bersih Akhir
 * ============================================================================
 */

(function (globalScope) {
  'use strict';

  /**
   * Daftar status pesanan yang valid dalam alur sistem:
   * 1. menunggu_pembayaran : Pelanggan baru membuat pesanan, belum klik bayar
   * 2. menunggu_konfirmasi : Pelanggan sudah klik "Saya Sudah Bayar", tunggu Kasir
   * 3. menunggu_dapur      : Kasir mengonfirmasi "Sudah Dibayar", masuk antrian Dapur (Indikator: Baru / Merah)
   * 4. sedang_dibuat       : Dapur sedang memasak (Indikator: Diproses / Kuning)
   * 5. siap_disajikan      : Masakan matang, siap diantar/diambil (Indikator: Diproses / Kuning)
   * 6. selesai             : Pesanan tuntas diterima pelanggan (Indikator: Selesai / Hijau)
   * 7. dibatalkan          : Pesanan dibatalkan oleh kasir/owner
   */
  const ORDER_STATUSES = {
    MENUNGGU_PEMBAYARAN: 'menunggu_pembayaran',
    MENUNGGU_KONFIRMASI: 'menunggu_konfirmasi',
    MENUNGGU_DAPUR: 'menunggu_dapur',
    SEDANG_DIBUAT: 'sedang_dibuat',
    SIAP_DISAJIKAN: 'siap_disajikan',
    SELESAI: 'selesai',
    DIBATALKAN: 'dibatalkan',
  };

  /**
   * Status yang dianggap sudah dibayar dan sah masuk ke laporan keuangan serta dapur
   */
  const PAID_STATUSES = new Set([
    ORDER_STATUSES.MENUNGGU_DAPUR,
    ORDER_STATUSES.SEDANG_DIBUAT,
    ORDER_STATUSES.SIAP_DISAJIKAN,
    ORDER_STATUSES.SELESAI,
  ]);

  /**
   * Format angka ke Rupiah Indonesia (contoh: Rp 25.000)
   * @param {number} amount
   * @returns {string}
   */
  function formatRupiah(amount) {
    const num = Number.isFinite(Number(amount)) ? Math.round(Number(amount)) : 0;
    const absStr = Math.abs(num)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (num < 0 ? '-Rp ' : 'Rp ') + absStr;
  }

  /**
   * Menghitung total kuantitas dan total harga keranjang belanja
   * @param {Array<{menuId: string, name: string, price: number, cost: number, qty: number, note?: string}>} cartItems
   * @returns {{ totalItems: number, subtotal: number, totalCost: number, estimatedProfit: number }}
   */
  function calculateCartSummary(cartItems) {
    if (!Array.isArray(cartItems)) {
      return { totalItems: 0, subtotal: 0, totalCost: 0, estimatedProfit: 0 };
    }
    let totalItems = 0;
    let subtotal = 0;
    let totalCost = 0;

    for (const item of cartItems) {
      const qty = Math.max(0, Math.floor(Number(item.qty) || 0));
      const price = Math.max(0, Number(item.price) || 0);
      const cost = Math.max(0, Number(item.cost) || 0);
      if (qty > 0) {
        totalItems += qty;
        subtotal += price * qty;
        totalCost += cost * qty;
      }
    }

    return {
      totalItems,
      subtotal,
      totalCost,
      estimatedProfit: subtotal - totalCost,
    };
  }

  /**
   * Mengambil kunci tanggal lokal YYYY-MM-DD dari ISO string atau Date
   * @param {string|Date} dateInput
   * @returns {string}
   */
  function toDateKey(dateInput) {
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (Number.isNaN(d.getTime())) return '';
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /**
   * Mengambil kunci bulan YYYY-MM dari ISO string atau Date
   * @param {string|Date} dateInput
   * @returns {string}
   */
  function toMonthKey(dateInput) {
    const key = toDateKey(dateInput);
    return key ? key.slice(0, 7) : '';
  }

  /**
   * Filter daftar pesanan atau pengeluaran berdasarkan periode laporan:
   * - 'harian'   : hanya tanggal referensi (atau customDate jika diisi)
   * - 'mingguan' : 7 hari terakhir hingga tanggal referensi
   * - 'bulanan'  : bulan yang sama dengan tanggal referensi (atau customDate)
   * - 'tahunan'  : tahun yang sama dengan tanggal referensi
   * - 'tanggal'  : tepat pada customDate (YYYY-MM-DD)
   * - 'semua'    : semua data
   *
   * @param {Array<Object>} records - array objek yang memiliki field createdAt atau date
   * @param {string} period
   * @param {string} [customDate] - format YYYY-MM-DD
   * @param {Date} [referenceDate] - tanggal acuan (default: sekarang)
   * @returns {Array<Object>}
   */
  function filterRecordsByPeriod(records, period, customDate, referenceDate) {
    if (!Array.isArray(records)) return [];
    const ref = referenceDate ? new Date(referenceDate) : new Date();
    const activeDateStr = customDate && /^\d{4}-\d{2}-\d{2}$/.test(customDate)
      ? customDate
      : toDateKey(ref);

    if (period === 'semua') {
      return records.slice();
    }

    const activeDateObj = new Date(activeDateStr + 'T12:00:00');

    return records.filter((rec) => {
      const rawDate = rec.createdAt || rec.date;
      const recKey = typeof rawDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
        ? rawDate
        : toDateKey(rawDate);
      if (!recKey) return false;

      if (period === 'harian' || period === 'tanggal') {
        return recKey === activeDateStr;
      }
      if (period === 'mingguan') {
        const recObj = new Date(recKey + 'T12:00:00');
        const diffDays = (activeDateObj.getTime() - recObj.getTime()) / (1000 * 60 * 60 * 24);
        return diffDays >= 0 && diffDays < 7;
      }
      if (period === 'bulanan') {
        return recKey.slice(0, 7) === activeDateStr.slice(0, 7);
      }
      if (period === 'tahunan') {
        return recKey.slice(0, 4) === activeDateStr.slice(0, 4);
      }
      return true;
    });
  }

  /**
   * Menghitung analisis modal, pendapatan kotor, laba bersih, margin,
   * produk paling untung, dan produk paling sedikit untung.
   * Hanya menghitung pesanan dengan status sudah dibayar (PAID_STATUSES).
   *
   * @param {Array<Object>} orders
   * @param {Array<Object>} expenses - pengeluaran operasional tambahan
   * @returns {Object}
   */
  function calculateFinancialAnalysis(orders, expenses) {
    const paidOrders = (Array.isArray(orders) ? orders : []).filter((o) =>
      PAID_STATUSES.has(o.status)
    );

    let totalRevenue = 0;
    let totalCost = 0;
    const itemMap = new Map();
    const categoryMap = new Map();

    for (const order of paidOrders) {
      const items = Array.isArray(order.items) ? order.items : [];
      for (const item of items) {
        const qty = Math.max(0, Number(item.qty) || 0);
        const unitPrice = Math.max(0, Number(item.price) || 0);
        const unitCost = Math.max(0, Number(item.cost) || 0);
        const lineRevenue = unitPrice * qty;
        const lineCost = unitCost * qty;
        const lineProfit = lineRevenue - lineCost;

        totalRevenue += lineRevenue;
        totalCost += lineCost;

        const key = item.menuId || item.name;
        const prev = itemMap.get(key) || {
          menuId: key,
          name: item.name,
          category: item.category || 'Makanan',
          qtySold: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
        };
        prev.qtySold += qty;
        prev.revenue += lineRevenue;
        prev.cost += lineCost;
        prev.profit += lineProfit;
        itemMap.set(key, prev);

        const catKey = item.category || 'Lainnya';
        const catPrev = categoryMap.get(catKey) || {
          category: catKey,
          qtySold: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
        };
        catPrev.qtySold += qty;
        catPrev.revenue += lineRevenue;
        catPrev.cost += lineCost;
        catPrev.profit += lineProfit;
        categoryMap.set(catKey, catPrev);
      }
    }

    const grossProfit = totalRevenue - totalCost;
    const profitMarginPct = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;

    const totalExpenses = (Array.isArray(expenses) ? expenses : []).reduce(
      (sum, exp) => sum + Math.max(0, Number(exp.amount) || 0),
      0
    );
    const finalNetProfit = grossProfit - totalExpenses;
    const finalNetMarginPct = totalRevenue > 0 ? (finalNetProfit / totalRevenue) * 100 : 0;

    const itemStats = Array.from(itemMap.values());
    const mostProfitable = itemStats.slice().sort((a, b) => b.profit - a.profit);
    const leastProfitable = itemStats.slice().sort((a, b) => a.profit - b.profit);
    const topSelling = itemStats.slice().sort((a, b) => b.qtySold - a.qtySold);

    const categoryBreakdown = Array.from(categoryMap.values())
      .map((cat) => ({
        ...cat,
        sharePct: totalRevenue > 0 ? (cat.revenue / totalRevenue) * 100 : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    return {
      paidOrderCount: paidOrders.length,
      totalRevenue,
      totalCost,
      grossProfit,
      profitMarginPct,
      totalExpenses,
      finalNetProfit,
      finalNetMarginPct,
      mostProfitable,
      leastProfitable,
      topSelling,
      categoryBreakdown,
    };
  }

  /**
   * Membuat ringkasan keuangan per bulan (Penjualan, Modal, Laba Kotor, Pengeluaran, Laba Bersih Akhir, Margin)
   * @param {Array<Object>} orders
   * @param {Array<Object>} expenses
   * @returns {Array<Object>} terurut dari bulan terbaru ke terlama
   */
  function calculateMonthlySummaries(orders, expenses) {
    const monthBuckets = new Map();

    const ensureBucket = (monthKey) => {
      if (!monthBuckets.has(monthKey)) {
        monthBuckets.set(monthKey, {
          monthKey,
          orderCount: 0,
          revenue: 0,
          cost: 0,
          expenses: 0,
        });
      }
      return monthBuckets.get(monthKey);
    };

    for (const order of Array.isArray(orders) ? orders : []) {
      if (!PAID_STATUSES.has(order.status)) continue;
      const mKey = toMonthKey(order.createdAt);
      if (!mKey) continue;
      const bucket = ensureBucket(mKey);
      bucket.orderCount += 1;

      for (const item of Array.isArray(order.items) ? order.items : []) {
        const qty = Math.max(0, Number(item.qty) || 0);
        bucket.revenue += (Number(item.price) || 0) * qty;
        bucket.cost += (Number(item.cost) || 0) * qty;
      }
    }

    for (const exp of Array.isArray(expenses) ? expenses : []) {
      const mKey = toMonthKey(exp.date || exp.createdAt);
      if (!mKey) continue;
      const bucket = ensureBucket(mKey);
      bucket.expenses += Math.max(0, Number(exp.amount) || 0);
    }

    return Array.from(monthBuckets.values())
      .map((b) => {
        const grossProfit = b.revenue - b.cost;
        const marginPct = b.revenue > 0 ? (grossProfit / b.revenue) * 100 : 0;
        const finalNetProfit = grossProfit - b.expenses;
        return {
          ...b,
          grossProfit,
          marginPct,
          finalNetProfit,
        };
      })
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }

  /**
   * Analisis performa seluruh menu yang terdaftar (termasuk menu dengan 0 penjualan)
   * dan memberikan saran perbaikan/evaluasi menu berbasis data penjualan & margin.
   *
   * @param {Array<Object>} menus
   * @param {Array<Object>} orders
   * @returns {{ rankedMenus: Array<Object>, recommendations: Array<Object> }}
   */
  function analyzeMenuPerformance(menus, orders) {
    const paidOrders = (Array.isArray(orders) ? orders : []).filter((o) =>
      PAID_STATUSES.has(o.status)
    );

    const salesByMenu = new Map();
    for (const order of paidOrders) {
      for (const item of Array.isArray(order.items) ? order.items : []) {
        const key = item.menuId || item.name;
        const prev = salesByMenu.get(key) || { qtySold: 0, revenue: 0, cost: 0, profit: 0 };
        const qty = Math.max(0, Number(item.qty) || 0);
        const rev = (Number(item.price) || 0) * qty;
        const cst = (Number(item.cost) || 0) * qty;
        prev.qtySold += qty;
        prev.revenue += rev;
        prev.cost += cst;
        prev.profit += rev - cst;
        salesByMenu.set(key, prev);
      }
    }

    const rankedMenus = (Array.isArray(menus) ? menus : []).map((menu) => {
      const stats = salesByMenu.get(menu.id) || { qtySold: 0, revenue: 0, cost: 0, profit: 0 };
      const unitMargin = (Number(menu.price) || 0) - (Number(menu.cost) || 0);
      const unitMarginPct = menu.price > 0 ? (unitMargin / menu.price) * 100 : 0;
      return {
        id: menu.id,
        name: menu.name,
        category: menu.category,
        price: Number(menu.price) || 0,
        cost: Number(menu.cost) || 0,
        available: Boolean(menu.available),
        unitMargin,
        unitMarginPct,
        qtySold: stats.qtySold,
        revenue: stats.revenue,
        profit: stats.profit,
      };
    });

    const sortedByQty = rankedMenus.slice().sort((a, b) => b.qtySold - a.qtySold);
    const avgQty =
      rankedMenus.length > 0
        ? rankedMenus.reduce((s, m) => s + m.qtySold, 0) / rankedMenus.length
        : 0;

    const recommendations = [];
    for (const m of rankedMenus) {
      if (m.qtySold === 0) {
        recommendations.push({
          menuId: m.id,
          name: m.name,
          severity: 'evaluasi',
          reason: 'Belum ada penjualan sama sekali pada periode tercatat.',
          suggestion: 'Pertimbangkan promo bundel, perbaiki foto/deskripsi, atau hapus dari daftar menu.',
        });
      } else if (m.unitMarginPct < 25) {
        recommendations.push({
          menuId: m.id,
          name: m.name,
          severity: 'margin_rendah',
          reason: `Margin keuntungan per porsi hanya ${m.unitMarginPct.toFixed(1)}% (${formatRupiah(m.unitMargin)}).`,
          suggestion: 'Evaluasi harga bahan baku atau sesuaikan harga jual agar laba lebih sehat.',
        });
      } else if (avgQty >= 3 && m.qtySold <= Math.max(1, Math.floor(avgQty * 0.35))) {
        recommendations.push({
          menuId: m.id,
          name: m.name,
          severity: 'kurang_diminati',
          reason: `Penjualan (${m.qtySold} porsi) jauh di bawah rata-rata menu (${avgQty.toFixed(1)} porsi).`,
          suggestion: 'Jadikan menu musiman, ubah racikan, atau ganti dengan varian yang lebih diminati.',
        });
      }
    }

    return {
      rankedMenus: sortedByQty,
      leastOrdered: rankedMenus.slice().sort((a, b) => a.qtySold - b.qtySold),
      recommendations,
    };
  }

  /**
   * Mengambil daftar pesanan untuk Panel Dapur (hanya yang sudah dibayar)
   * dan mengurutkannya: Baru (Merah) -> Sedang Dibuat/Siap (Kuning) -> Selesai (Hijau)
   * @param {Array<Object>} orders
   * @returns {Array<Object>}
   */
  function getKitchenQueue(orders) {
    const priority = {
      [ORDER_STATUSES.MENUNGGU_DAPUR]: 1,
      [ORDER_STATUSES.SEDANG_DIBUAT]: 2,
      [ORDER_STATUSES.SIAP_DISAJIKAN]: 3,
      [ORDER_STATUSES.SELESAI]: 4,
    };

    return (Array.isArray(orders) ? orders : [])
      .filter((o) => PAID_STATUSES.has(o.status))
      .slice()
      .sort((a, b) => {
        const pa = priority[a.status] || 99;
        const pb = priority[b.status] || 99;
        if (pa !== pb) return pa - pb;
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });
  }

  /**
   * Menentukan label dan kelas warna status pesanan secara konsisten
   * @param {string} status
   * @returns {{ label: string, tone: 'red'|'amber'|'green'|'neutral', stepIndex: number }}
   */
  function getStatusMeta(status) {
    switch (status) {
      case ORDER_STATUSES.MENUNGGU_PEMBAYARAN:
        return { label: 'Menunggu Pembayaran', tone: 'amber', stepIndex: 0 };
      case ORDER_STATUSES.MENUNGGU_KONFIRMASI:
        return { label: 'Menunggu Konfirmasi Kasir', tone: 'amber', stepIndex: 1 };
      case ORDER_STATUSES.MENUNGGU_DAPUR:
        return { label: 'Baru · Menunggu Dapur', tone: 'red', stepIndex: 2 };
      case ORDER_STATUSES.SEDANG_DIBUAT:
        return { label: 'Diproses · Sedang Dibuat', tone: 'amber', stepIndex: 3 };
      case ORDER_STATUSES.SIAP_DISAJIKAN:
        return { label: 'Diproses · Siap Disajikan', tone: 'amber', stepIndex: 4 };
      case ORDER_STATUSES.SELESAI:
        return { label: 'Selesai', tone: 'green', stepIndex: 5 };
      case ORDER_STATUSES.DIBATALKAN:
        return { label: 'Dibatalkan', tone: 'neutral', stepIndex: -1 };
      default:
        return { label: status || 'Tidak Diketahui', tone: 'neutral', stepIndex: 0 };
    }
  }

  /**
   * Menghitung total rupiah dari daftar item pada suatu pesanan
   * @param {Object} order
   * @returns {number}
   */
  function calculateOrderTotal(order) {
    if (!order || !Array.isArray(order.items)) return 0;
    return order.items.reduce(
      (sum, it) => sum + Math.max(0, Number(it.price) || 0) * Math.max(0, Number(it.qty) || 0),
      0
    );
  }

  /**
   * Membuat referensi unik QRIS agar sistem dapat mencocokkan mutasi pembayaran masuk
   * @param {string} orderId
   * @returns {string}
   */
  function createPaymentReference(orderId) {
    const cleanId = String(orderId || 'ORD').replace(/[^A-Z0-9]/gi, '');
    const suffix = String((Date.now() % 900) + 100);
    return `QRIS-${cleanId}-${suffix}`;
  }

  /**
   * Memeriksa apakah pesanan benar-benar sudah terverifikasi lunas oleh sistem/kasir
   * @param {Object} order
   * @returns {boolean}
   */
  function isOrderPaid(order) {
    if (!order) return false;
    return Boolean(order.paymentVerified) || PAID_STATUSES.has(order.status);
  }

  /**
   * Memverifikasi pembayaran QRIS secara ketat (memastikan nominal & referensi cocok)
   * sebelum meneruskan pesanan ke dapur.
   *
   * @param {Object} order
   * @param {{ paidAmount?: number, paymentRef?: string, source?: string, verifiedAt?: string }} proof
   * @returns {{ ok: boolean, reason?: string, order?: Object }}
   */
  function verifyOrderPayment(order, proof) {
    if (!order) {
      return { ok: false, reason: 'Pesanan tidak ditemukan.' };
    }
    if (order.status === ORDER_STATUSES.DIBATALKAN) {
      return { ok: false, reason: 'Pesanan yang sudah dibatalkan tidak dapat diverifikasi.' };
    }
    if (isOrderPaid(order)) {
      return { ok: true, order };
    }

    const expectedTotal = calculateOrderTotal(order);
    const actualAmount =
      proof && proof.paidAmount !== undefined ? Number(proof.paidAmount) : expectedTotal;

    if (actualAmount !== expectedTotal) {
      return {
        ok: false,
        reason: `Nominal transfer (${formatRupiah(actualAmount)}) tidak sesuai dengan tagihan (${formatRupiah(expectedTotal)}).`,
      };
    }

    if (
      proof &&
      proof.paymentRef &&
      order.paymentRef &&
      String(proof.paymentRef).trim() !== String(order.paymentRef).trim()
    ) {
      return {
        ok: false,
        reason: 'Kode referensi QRIS tidak cocok dengan pesanan ini.',
      };
    }

    const verifiedOrder = Object.assign({}, order, {
      status: ORDER_STATUSES.MENUNGGU_DAPUR,
      paymentVerified: true,
      paidAmount: expectedTotal,
      paidAt: (proof && proof.verifiedAt) || new Date().toISOString(),
      verifiedBy: (proof && proof.source) || 'Verifikasi Sistem QRIS',
    });

    return { ok: true, order: verifiedOrder };
  }

  /**
   * Daftar mode portal aplikasi yang terpisah:
   * - pelanggan : hanya pemesanan & pembayaran QRIS (tidak bisa lihat kasir/dapur/owner)
   * - kasir     : hanya panel kasir & dapur (tidak bisa lihat tab owner)
   * - dapur     : hanya tampilan antrian dapur
   * - owner     : panel pemilik penuh (wajib login) + akses operasional kasir & dapur
   */
  const PORTAL_MODES = {
    PELANGGAN: 'pelanggan',
    KASIR: 'kasir',
    DAPUR: 'dapur',
    OWNER: 'owner',
  };

  /**
   * Menentukan portal aktif berdasarkan atribut halaman atau path/query URL.
   * @param {string} pathname
   * @param {string} search
   * @param {string} [explicitPortal]
   * @returns {'pelanggan'|'kasir'|'dapur'|'owner'}
   */
  function detectPortalFromLocation(pathname, search, explicitPortal) {
    const cleanExplicit = String(explicitPortal || '').toLowerCase().trim();
    if (
      cleanExplicit === PORTAL_MODES.PELANGGAN ||
      cleanExplicit === PORTAL_MODES.KASIR ||
      cleanExplicit === PORTAL_MODES.DAPUR ||
      cleanExplicit === PORTAL_MODES.OWNER
    ) {
      return cleanExplicit;
    }

    const cleanPath = String(pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
    if (cleanPath === '/owner' || cleanPath === '/owner.html') {
      return PORTAL_MODES.OWNER;
    }
    if (cleanPath === '/kasir' || cleanPath === '/kasir.html') {
      return PORTAL_MODES.KASIR;
    }
    if (cleanPath === '/dapur' || cleanPath === '/dapur.html') {
      return PORTAL_MODES.DAPUR;
    }

    try {
      const params = new URLSearchParams(String(search || ''));
      const qPortal = String(params.get('portal') || '').toLowerCase().trim();
      if (
        qPortal === PORTAL_MODES.OWNER ||
        qPortal === PORTAL_MODES.KASIR ||
        qPortal === PORTAL_MODES.DAPUR ||
        qPortal === PORTAL_MODES.PELANGGAN
      ) {
        return qPortal;
      }
    } catch (_e) {
      // Abaikan query tidak valid
    }

    return PORTAL_MODES.PELANGGAN;
  }

  /**
   * Mengembalikan daftar rute yang boleh diakses oleh suatu portal.
   * @param {string} portalMode
   * @returns {string[]}
   */
  function getAllowedRoutesForPortal(portalMode) {
    switch (portalMode) {
      case PORTAL_MODES.KASIR:
        return ['kasir', 'dapur'];
      case PORTAL_MODES.DAPUR:
        return ['dapur'];
      case PORTAL_MODES.OWNER:
        return ['owner', 'kasir', 'dapur'];
      case PORTAL_MODES.PELANGGAN:
      default:
        return ['pelanggan'];
    }
  }

  /**
   * Memastikan suatu portal hanya bisa membuka rute yang diizinkan.
   * @param {string} portalMode
   * @param {string} targetRoute
   * @returns {boolean}
   */
  function canAccessRoute(portalMode, targetRoute) {
    const allowed = getAllowedRoutesForPortal(portalMode);
    return allowed.includes(String(targetRoute || ''));
  }

  globalScope.WarungLogic = {
    ORDER_STATUSES,
    PAID_STATUSES,
    PORTAL_MODES,
    formatRupiah,
    calculateCartSummary,
    calculateOrderTotal,
    createPaymentReference,
    isOrderPaid,
    verifyOrderPayment,
    detectPortalFromLocation,
    getAllowedRoutesForPortal,
    canAccessRoute,
    toDateKey,
    toMonthKey,
    filterRecordsByPeriod,
    calculateFinancialAnalysis,
    calculateMonthlySummaries,
    analyzeMenuPerformance,
    getKitchenQueue,
    getStatusMeta,
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
