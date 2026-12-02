import test from 'node:test';
import assert from 'node:assert/strict';
import '../logic.js';

const L = (globalThis as any).WarungLogic;

test('formatRupiah formats positive, zero, and negative Indonesian currency cleanly', () => {
  assert.equal(L.formatRupiah(25000), 'Rp 25.000');
  assert.equal(L.formatRupiah(0), 'Rp 0');
  assert.equal(L.formatRupiah(-15000), '-Rp 15.000');
});

test('calculateCartSummary computes item count, subtotal, cost, and estimated profit', () => {
  const summary = L.calculateCartSummary([
    { menuId: 'm1', name: 'Nasi Goreng', price: 28000, cost: 14000, qty: 2 },
    { menuId: 'm2', name: 'Es Jeruk', price: 10000, cost: 4000, qty: 3 },
  ]);
  assert.equal(summary.totalItems, 5);
  assert.equal(summary.subtotal, 86000);
  assert.equal(summary.totalCost, 40000);
  assert.equal(summary.estimatedProfit, 46000);
});

test('calculateFinancialAnalysis excludes unpaid/cancelled orders and subtracts operational expenses', () => {
  const orders = [
    {
      id: 'ORD-1',
      status: L.ORDER_STATUSES.SELESAI,
      createdAt: '2026-12-01T10:00:00.000Z',
      items: [
        { menuId: 'm1', name: 'Rendang', category: 'Makanan', price: 45000, cost: 25000, qty: 2 },
        { menuId: 'm2', name: 'Es Teh', category: 'Minuman', price: 8000, cost: 2000, qty: 2 },
      ],
    },
    {
      id: 'ORD-2',
      status: L.ORDER_STATUSES.MENUNGGU_KONFIRMASI, // Not yet confirmed paid
      createdAt: '2026-12-01T11:00:00.000Z',
      items: [
        { menuId: 'm1', name: 'Rendang', category: 'Makanan', price: 45000, cost: 25000, qty: 10 },
      ],
    },
    {
      id: 'ORD-3',
      status: L.ORDER_STATUSES.DIBATALKAN,
      createdAt: '2026-12-01T12:00:00.000Z',
      items: [
        { menuId: 'm1', name: 'Rendang', category: 'Makanan', price: 45000, cost: 25000, qty: 5 },
      ],
    },
  ];
  const expenses = [
    { id: 'e1', title: 'Listrik', amount: 20000, date: '2026-12-01' },
  ];

  const analysis = L.calculateFinancialAnalysis(orders, expenses);
  assert.equal(analysis.paidOrderCount, 1);
  assert.equal(analysis.totalRevenue, 106000); // 90k + 16k
  assert.equal(analysis.totalCost, 54000);     // 50k + 4k
  assert.equal(analysis.grossProfit, 52000);
  assert.equal(analysis.totalExpenses, 20000);
  assert.equal(analysis.finalNetProfit, 32000);
  assert.equal(analysis.mostProfitable[0].name, 'Rendang');
  assert.equal(analysis.leastProfitable[0].name, 'Es Teh');
});

test('filterRecordsByPeriod accurately filters harian, mingguan, bulanan, and tahunan', () => {
  const ref = new Date('2026-12-10T12:00:00');
  const records = [
    { id: '1', createdAt: '2026-12-10T09:00:00' }, // today
    { id: '2', createdAt: '2026-12-05T09:00:00' }, // within 7 days
    { id: '3', createdAt: '2026-12-01T09:00:00' }, // same month, >7 days ago
    { id: '4', createdAt: '2026-10-15T09:00:00' }, // same year, different month
    { id: '5', createdAt: '2025-12-10T09:00:00' }, // previous year
  ];

  assert.deepEqual(
    L.filterRecordsByPeriod(records, 'harian', '', ref).map((r: any) => r.id),
    ['1']
  );
  assert.deepEqual(
    L.filterRecordsByPeriod(records, 'mingguan', '', ref).map((r: any) => r.id),
    ['1', '2']
  );
  assert.deepEqual(
    L.filterRecordsByPeriod(records, 'bulanan', '', ref).map((r: any) => r.id),
    ['1', '2', '3']
  );
  assert.deepEqual(
    L.filterRecordsByPeriod(records, 'tahunan', '', ref).map((r: any) => r.id),
    ['1', '2', '3', '4']
  );
});

test('getKitchenQueue includes only paid orders and prioritizes Baru -> Sedang Dibuat -> Siap -> Selesai', () => {
  const orders = [
    { id: 'o1', status: L.ORDER_STATUSES.MENUNGGU_PEMBAYARAN, createdAt: '2026-12-02T08:00:00' },
    { id: 'o2', status: L.ORDER_STATUSES.SELESAI, createdAt: '2026-12-02T08:05:00' },
    { id: 'o3', status: L.ORDER_STATUSES.MENUNGGU_DAPUR, createdAt: '2026-12-02T08:15:00' },
    { id: 'o4', status: L.ORDER_STATUSES.SEDANG_DIBUAT, createdAt: '2026-12-02T08:10:00' },
  ];

  const queue = L.getKitchenQueue(orders);
  assert.deepEqual(
    queue.map((o: any) => o.id),
    ['o3', 'o4', 'o2']
  );
});

test('analyzeMenuPerformance identifies zero-sale and low-margin items with suggestions', () => {
  const menus = [
    { id: 'm1', name: 'Nasi Goreng', category: 'Makanan', price: 30000, cost: 12000, available: true },
    { id: 'm2', name: 'Jus Alpukat', category: 'Minuman', price: 15000, cost: 13000, available: true },
    { id: 'm3', name: 'Kerupuk Udang', category: 'Camilan', price: 8000, cost: 3000, available: false },
  ];
  const orders = [
    {
      id: 'o1',
      status: L.ORDER_STATUSES.SELESAI,
      createdAt: '2026-12-02T08:00:00',
      items: [
        { menuId: 'm1', name: 'Nasi Goreng', category: 'Makanan', price: 30000, cost: 12000, qty: 6 },
        { menuId: 'm2', name: 'Jus Alpukat', category: 'Minuman', price: 15000, cost: 13000, qty: 2 },
      ],
    },
  ];

  const res = L.analyzeMenuPerformance(menus, orders);
  assert.equal(res.rankedMenus[0].id, 'm1');
  assert.equal(res.leastOrdered[0].id, 'm3');
  assert.ok(res.recommendations.some((r: any) => r.menuId === 'm3' && r.severity === 'evaluasi'));
  assert.ok(res.recommendations.some((r: any) => r.menuId === 'm2' && r.severity === 'margin_rendah'));
});

test('verifyOrderPayment validates exact amount and reference before marking order paid', () => {
  const order = {
    id: 'ORD-2001',
    status: L.ORDER_STATUSES.MENUNGGU_PEMBAYARAN,
    paymentRef: 'QRIS-ORD2001-123',
    items: [
      { menuId: 'm1', name: 'Nasi Goreng', price: 32000, cost: 14000, qty: 1 },
      { menuId: 'm2', name: 'Es Jeruk', price: 14000, cost: 4500, qty: 1 },
    ],
  };

  assert.equal(L.isOrderPaid(order), false);

  const wrongAmount = L.verifyOrderPayment(order, {
    paidAmount: 40000,
    paymentRef: 'QRIS-ORD2001-123',
    source: 'Mutasi QRIS',
  });
  assert.equal(wrongAmount.ok, false);

  const wrongRef = L.verifyOrderPayment(order, {
    paidAmount: 46000,
    paymentRef: 'QRIS-SALAH',
    source: 'Mutasi QRIS',
  });
  assert.equal(wrongRef.ok, false);

  const valid = L.verifyOrderPayment(order, {
    paidAmount: 46000,
    paymentRef: 'QRIS-ORD2001-123',
    source: 'Gateway QRIS',
  });
  assert.equal(valid.ok, true);
  assert.equal(L.isOrderPaid(valid.order), true);
  assert.equal(valid.order.status, L.ORDER_STATUSES.MENUNGGU_DAPUR);
  assert.ok(valid.order.paidAt);
});

test('portal isolation blocks pelanggan from staff/owner and blocks kasir from owner', () => {
  assert.deepEqual(L.getAllowedRoutesForPortal('pelanggan'), ['pelanggan']);
  assert.equal(L.canAccessRoute('pelanggan', 'pelanggan'), true);
  assert.equal(L.canAccessRoute('pelanggan', 'kasir'), false);
  assert.equal(L.canAccessRoute('pelanggan', 'dapur'), false);
  assert.equal(L.canAccessRoute('pelanggan', 'owner'), false);

  assert.deepEqual(L.getAllowedRoutesForPortal('kasir'), ['kasir', 'dapur']);
  assert.equal(L.canAccessRoute('kasir', 'kasir'), true);
  assert.equal(L.canAccessRoute('kasir', 'dapur'), true);
  assert.equal(L.canAccessRoute('kasir', 'owner'), false);
  assert.equal(L.canAccessRoute('kasir', 'pelanggan'), false);

  assert.deepEqual(L.getAllowedRoutesForPortal('dapur'), ['dapur']);
  assert.equal(L.canAccessRoute('dapur', 'dapur'), true);
  assert.equal(L.canAccessRoute('dapur', 'kasir'), false);
  assert.equal(L.canAccessRoute('dapur', 'owner'), false);

  assert.deepEqual(L.getAllowedRoutesForPortal('owner'), ['owner', 'kasir', 'dapur']);
  assert.equal(L.canAccessRoute('owner', 'owner'), true);
  assert.equal(L.canAccessRoute('owner', 'kasir'), true);
  assert.equal(L.canAccessRoute('owner', 'dapur'), true);
});

test('detectPortalFromLocation resolves separate portal URLs and explicit attributes', () => {
  assert.equal(L.detectPortalFromLocation('/owner', ''), 'owner');
  assert.equal(L.detectPortalFromLocation('/owner/', ''), 'owner');
  assert.equal(L.detectPortalFromLocation('/owner.html', ''), 'owner');
  assert.equal(L.detectPortalFromLocation('/kasir', ''), 'kasir');
  assert.equal(L.detectPortalFromLocation('/kasir.html', ''), 'kasir');
  assert.equal(L.detectPortalFromLocation('/dapur', ''), 'dapur');
  assert.equal(L.detectPortalFromLocation('/dapur.html', ''), 'dapur');
  assert.equal(L.detectPortalFromLocation('/', '?meja=4'), 'pelanggan');
  assert.equal(L.detectPortalFromLocation('/pelanggan', ''), 'pelanggan');
  assert.equal(L.detectPortalFromLocation('/index.html', '?portal=kasir'), 'kasir');
  assert.equal(L.detectPortalFromLocation('/', '', 'owner'), 'owner');
});

