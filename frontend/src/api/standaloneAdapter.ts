import type { AxiosRequestConfig, AxiosResponse } from 'axios';
import { db } from '../db/offlineDb';
import {
  DEMO_BUSINESS,
  DEMO_USERS,
  DEMO_CATEGORIES,
  DEMO_PRODUCTS,
  DEMO_CUSTOMERS,
  DEMO_EXPENSES,
  DEMO_SETTINGS,
  DEMO_SUPPLIERS,
  DEMO_PRINTERS,
  DEMO_SUBSCRIPTION,
  DEMO_SUBSCRIPTION_PLANS,
  seedDemoDataToDexie,
} from '../utils/offlineDemoSeed';

const KEYS = {
  CATEGORIES: 'pos_v2_categories',
  CUSTOMERS: 'pos_v2_customers',
  SUPPLIERS: 'pos_v2_suppliers',
  PURCHASES: 'pos_v2_purchases',
  EXPENSES: 'pos_v2_expenses',
  SHIFTS: 'pos_v2_shifts',
  RETURNS: 'pos_v2_returns',
  MOVEMENTS: 'pos_v2_movements',
  SETTINGS: 'pos_v2_settings',
  PRINTERS: 'pos_v2_printers',
  LATEST_ORDER: 'pos_v2_latest_order',
  AUDIT_SUB: 'pos_v2_sub_history',
};

const round2 = (n: number) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

function getStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function setStored<T>(key: string, val: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

function ok(config: AxiosRequestConfig, data: any, message = 'Success', status = 200): AxiosResponse {
  return {
    data: { success: true, message, data },
    status,
    statusText: 'OK',
    headers: {},
    config: config as any,
    request: {},
  };
}

function fail(config: AxiosRequestConfig, status: number, message: string, code = 'BAD_REQUEST'): Promise<never> {
  return Promise.reject({
    response: {
      status,
      statusText: 'Error',
      data: { success: false, error: { code, message } },
      headers: {},
      config: config as any,
    },
    message,
  });
}

async function ensureProductsLoaded() {
  let rows = await db.products.toArray().catch(() => []);
  if (rows.length === 0) {
    await seedDemoDataToDexie(DEMO_BUSINESS.id);
    rows = await db.products.toArray().catch(() => DEMO_PRODUCTS);
  }
  return rows.length > 0 ? rows : DEMO_PRODUCTS;
}

export async function handleStandaloneRequest(config: AxiosRequestConfig): Promise<AxiosResponse> {
  const method = (config.method || 'get').toLowerCase();
  const rawUrl = config.url || '';
  const cleanUrl = rawUrl.replace(/^https?:\/\/[^/]+/, '').replace(/^\/api\/v1/, '').replace(/^\//, '');
  const [urlPath, queryStr] = cleanUrl.split('?');
  const searchParams = new URLSearchParams(queryStr || '');
  const params: Record<string, any> = { ...(config.params || {}) };
  searchParams.forEach((v, k) => {
    if (params[k] === undefined) params[k] = v;
  });

  let body: any = {};
  if (config.data) {
    try {
      body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
    } catch {
      body = config.data;
    }
  }

  const cachedUser = getStored<any>('cached_user', DEMO_USERS['owner@pos.lk']);

  // --- AUTH ---
  if (urlPath === 'auth/login' && method === 'post') {
    const email = String(body.email || '').toLowerCase().trim();
    const user = DEMO_USERS[email] || {
      id: `user-${Date.now()}`,
      name: email.split('@')[0] || 'Store User',
      email,
      status: 'ACTIVE',
      isSuperAdmin: email.includes('superadmin'),
      memberships: [
        {
          businessId: DEMO_BUSINESS.id,
          role: email.includes('cashier') ? 'CASHIER' : email.includes('manager') ? 'MANAGER' : 'OWNER',
          business: DEMO_BUSINESS,
        },
      ],
    };
    const token = `standalone-jwt-${Date.now()}`;
    localStorage.setItem('token', token);
    setStored('cached_user', user);
    localStorage.setItem('activeBusinessId', DEMO_BUSINESS.id);
    await seedDemoDataToDexie(DEMO_BUSINESS.id);
    return ok(config, { token, user }, 'Login successful');
  }

  if (urlPath === 'auth/register' && method === 'post') {
    const biz = { ...DEMO_BUSINESS, id: `biz-${Date.now()}`, name: body.businessName || DEMO_BUSINESS.name };
    const user = {
      id: `user-${Date.now()}`,
      name: body.name || 'Store Owner',
      email: body.email,
      status: 'ACTIVE',
      isSuperAdmin: false,
      memberships: [{ businessId: biz.id, role: 'OWNER', business: biz }],
    };
    const token = `standalone-jwt-${Date.now()}`;
    localStorage.setItem('token', token);
    setStored('cached_user', user);
    localStorage.setItem('activeBusinessId', biz.id);
    await seedDemoDataToDexie(biz.id);
    return ok(config, { token, user }, 'Registration successful', 201);
  }

  if (urlPath === 'auth/me' && method === 'get') {
    await seedDemoDataToDexie(DEMO_BUSINESS.id);
    return ok(config, { user: cachedUser });
  }

  // --- CATEGORIES ---
  if (urlPath === 'categories') {
    const list = getStored<any[]>(KEYS.CATEGORIES, DEMO_CATEGORIES);
    if (method === 'get') return ok(config, list);
    if (method === 'post') {
      const item = { id: `cat-${Date.now()}`, name: body.name, description: body.description || null, status: 'ACTIVE' };
      setStored(KEYS.CATEGORIES, [...list, item]);
      return ok(config, item, 'Category created', 201);
    }
  }
  if (urlPath.startsWith('categories/')) {
    const id = urlPath.split('/')[1];
    const list = getStored<any[]>(KEYS.CATEGORIES, DEMO_CATEGORIES);
    if (method === 'patch') {
      const next = list.map((c) => (c.id === id ? { ...c, ...body } : c));
      setStored(KEYS.CATEGORIES, next);
      return ok(config, next.find((c) => c.id === id) || {});
    }
    if (method === 'delete') {
      setStored(KEYS.CATEGORIES, list.filter((c) => c.id !== id));
      return ok(config, { id });
    }
  }

  // --- PRODUCTS ---
  if (urlPath === 'products/stock-value' && method === 'get') {
    const prods = await ensureProductsLoaded();
    let totalCostValue = 0;
    let totalRetailValue = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    let expiringSoonCount = 0;
    const in30Days = Date.now() + 30 * 86400_000;

    for (const p of prods) {
      const qty = Number(p.stockQuantity || 0);
      const sell = Number(p.sellingPrice || 0);
      const cost = p.costPrice != null ? Number(p.costPrice) : sell * 0.8;
      totalCostValue += qty * cost;
      totalRetailValue += qty * sell;
      if (qty <= 0) outOfStockCount++;
      else if (qty <= (p.lowStockThreshold || 10)) lowStockCount++;
      if (p.expiryDate && new Date(p.expiryDate).getTime() <= in30Days) expiringSoonCount++;
    }

    return ok(config, {
      totalProducts: prods.length,
      totalCostValue: round2(totalCostValue),
      totalRetailValue: round2(totalRetailValue),
      potentialProfit: round2(totalRetailValue - totalCostValue),
      lowStockCount,
      outOfStockCount,
      expiringSoonCount,
    });
  }

  if (urlPath.startsWith('products/barcode/') && method === 'get') {
    const code = decodeURIComponent(urlPath.replace('products/barcode/', '')).trim().toLowerCase();
    const prods = await ensureProductsLoaded();
    const match = prods.find(
      (p) => (p.barcode && p.barcode.toLowerCase() === code) || (p.sku && p.sku.toLowerCase() === code)
    );
    if (!match) return fail(config, 404, `No product matching "${code}"`, 'NOT_FOUND');
    return ok(config, match);
  }

  if (urlPath === 'products' && method === 'get') {
    let prods = await ensureProductsLoaded();
    const search = String(params.search || '').trim().toLowerCase();
    const status = params.status;
    const categoryId = params.categoryId;
    const expiryStatus = params.expiryStatus;

    if (status) prods = prods.filter((p) => p.status === status);
    if (categoryId) prods = prods.filter((p) => p.categoryId === categoryId);
    if (search) {
      prods = prods.filter(
        (p) =>
          p.name.toLowerCase().includes(search) ||
          (p.barcode && p.barcode.toLowerCase().includes(search)) ||
          (p.sku && p.sku.toLowerCase().includes(search)) ||
          (p.company && p.company.toLowerCase().includes(search))
      );
    }
    if (expiryStatus === 'EXPIRED') {
      prods = prods.filter((p) => p.expiryDate && new Date(p.expiryDate).getTime() < Date.now());
    } else if (expiryStatus === 'EXPIRING') {
      const in30 = Date.now() + 30 * 86400_000;
      prods = prods.filter((p) => p.expiryDate && new Date(p.expiryDate).getTime() <= in30);
    }

    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.max(1, Number(params.limit) || 50);
    const total = prods.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const slice = prods.slice((page - 1) * limit, page * limit);

    return ok(config, { products: slice, pagination: { page, limit, total, totalPages } });
  }

  if (urlPath === 'products' && method === 'post') {
    const cats = getStored<any[]>(KEYS.CATEGORIES, DEMO_CATEGORIES);
    const cat = cats.find((c) => c.id === body.categoryId) || null;
    const newProd = {
      ...body,
      id: `prod-${Date.now()}`,
      businessId: DEMO_BUSINESS.id,
      category: cat ? { id: cat.id, name: cat.name } : null,
      sellingPrice: Number(body.sellingPrice || 0),
      costPrice: body.costPrice != null ? Number(body.costPrice) : null,
      stockQuantity: Number(body.stockQuantity || 0),
      lowStockThreshold: Number(body.lowStockThreshold ?? 5),
      status: body.status || 'ACTIVE',
      updatedAt: new Date().toISOString(),
    };
    await db.products.put(newProd);
    if (newProd.stockQuantity > 0) {
      const moves = getStored<any[]>(KEYS.MOVEMENTS, []);
      moves.unshift({
        id: `mov-${Date.now()}`,
        productId: newProd.id,
        product: { name: newProd.name, sku: newProd.sku, unit: newProd.unit },
        type: 'OPENING',
        quantity: newProd.stockQuantity,
        note: 'Opening stock',
        createdBy: { name: cachedUser.name },
        createdAt: new Date().toISOString(),
      });
      setStored(KEYS.MOVEMENTS, moves.slice(0, 200));
    }
    return ok(config, newProd, 'Product created', 201);
  }

  if (urlPath.startsWith('products/') && urlPath.endsWith('/adjust-stock') && method === 'post') {
    const id = urlPath.split('/')[1];
    const prod = await db.products.get(id);
    if (!prod) return fail(config, 404, 'Product not found', 'NOT_FOUND');
    const delta = Number(body.quantity || 0);
    const nextQty = Number(prod.stockQuantity || 0) + delta;
    if (nextQty < 0) return fail(config, 400, 'Resulting stock cannot be negative');
    await db.products.update(id, { stockQuantity: nextQty, updatedAt: new Date().toISOString() });
    const moves = getStored<any[]>(KEYS.MOVEMENTS, []);
    moves.unshift({
      id: `mov-${Date.now()}`,
      productId: id,
      product: { name: prod.name, sku: prod.sku, unit: prod.unit },
      type: body.type || (delta >= 0 ? 'ADJUSTMENT' : 'DAMAGE'),
      quantity: delta,
      note: body.note || 'Manual adjustment',
      createdBy: { name: cachedUser.name },
      createdAt: new Date().toISOString(),
    });
    setStored(KEYS.MOVEMENTS, moves.slice(0, 200));
    return ok(config, { ...prod, stockQuantity: nextQty }, 'Stock adjusted');
  }

  if (urlPath.startsWith('products/') && urlPath.endsWith('/status') && method === 'patch') {
    const id = urlPath.split('/')[1];
    await db.products.update(id, { status: body.status, updatedAt: new Date().toISOString() });
    const updated = await db.products.get(id);
    return ok(config, updated || { id, status: body.status });
  }

  if (urlPath.startsWith('products/') && method === 'patch') {
    const id = urlPath.split('/')[1];
    const cats = getStored<any[]>(KEYS.CATEGORIES, DEMO_CATEGORIES);
    const cat = body.categoryId ? cats.find((c) => c.id === body.categoryId) : undefined;
    await db.products.update(id, {
      ...body,
      ...(cat ? { category: { id: cat.id, name: cat.name } } : {}),
      updatedAt: new Date().toISOString(),
    });
    const updated = await db.products.get(id);
    return ok(config, updated || { id, ...body });
  }

  if (urlPath.startsWith('products/') && method === 'get') {
    const id = urlPath.split('/')[1];
    const prod = await db.products.get(id);
    if (!prod) return fail(config, 404, 'Product not found', 'NOT_FOUND');
    return ok(config, prod);
  }

  // --- ORDERS & POS ---
  if (urlPath === 'orders/preview' && method === 'post') {
    const items = body.items || [];
    const prods = await ensureProductsLoaded();
    let subtotal = 0;
    let totalQuantity = 0;
    const validatedItems = items.map((it: any) => {
      const prod = prods.find((p) => p.id === it.productId);
      const price = Number(prod?.sellingPrice ?? it.sellingPrice ?? it.unitPrice ?? 0);
      const qty = Number(it.quantity || 1);
      const gross = round2(price * qty);
      let lineDisc = Number(it.lineDiscount || 0);
      if (!lineDisc && it.lineDiscountPercent) {
        lineDisc = round2((gross * Math.min(100, Number(it.lineDiscountPercent))) / 100);
      }
      lineDisc = Math.min(gross, round2(lineDisc));
      const net = round2(Math.max(0, gross - lineDisc));
      subtotal += net;
      totalQuantity += qty;
      return {
        productId: it.productId,
        name: prod?.name || it.name || 'Product',
        sku: prod?.sku || null,
        barcode: prod?.barcode || null,
        unit: prod?.unit || 'piece',
        unitPrice: price,
        quantity: qty,
        lineDiscount: lineDisc,
        netLineTotal: net,
        lineTotal: net,
      };
    });
    subtotal = round2(subtotal);
    const reqDisc = Number(body.orderDiscountAmount || 0) || round2((subtotal * Number(body.orderDiscountPercent || 0)) / 100);
    const orderDiscount = Math.min(subtotal, round2(reqDisc));
    const grandTotal = round2(Math.max(0, subtotal - orderDiscount));

    return ok(config, {
      items: validatedItems,
      subtotal,
      orderDiscount,
      discountAmount: orderDiscount,
      tax: 0,
      grandTotal,
      totalItems: validatedItems.length,
      totalQuantity: round2(totalQuantity),
      loyaltyPointsEarned: Math.floor(grandTotal / 100),
    });
  }

  if (urlPath === 'orders' && method === 'post') {
    const items = body.items || [];
    const prods = await ensureProductsLoaded();
    const customers = getStored<any[]>(KEYS.CUSTOMERS, DEMO_CUSTOMERS);
    const customer = body.customerId ? customers.find((c) => c.id === body.customerId) || null : null;

    let subtotal = 0;
    const orderItems = items.map((it: any) => {
      const prod = prods.find((p) => p.id === it.productId);
      const price = Number(prod?.sellingPrice ?? it.sellingPrice ?? it.unitPrice ?? 0);
      const qty = Number(it.quantity || 1);
      const gross = round2(price * qty);
      let lineDisc = Number(it.lineDiscount || 0);
      if (!lineDisc && it.lineDiscountPercent) {
        lineDisc = round2((gross * Math.min(100, Number(it.lineDiscountPercent))) / 100);
      }
      lineDisc = Math.min(gross, round2(lineDisc));
      const lineTotal = round2(Math.max(0, gross - lineDisc));
      subtotal += lineTotal;
      return {
        id: `oi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        productId: it.productId,
        productName: prod?.name || it.name || 'Product',
        name: prod?.name || it.name || 'Product',
        sku: prod?.sku || it.sku || null,
        barcode: prod?.barcode || it.barcode || null,
        company: prod?.company || it.company || null,
        unit: prod?.unit || it.unit || 'piece',
        quantity: qty,
        unitPrice: price,
        costPrice: prod?.costPrice ?? null,
        lineDiscount: lineDisc,
        lineTotal,
      };
    });

    subtotal = round2(subtotal);
    const reqDisc = Number(body.orderDiscountAmount || 0) || round2((subtotal * Number(body.orderDiscountPercent || 0)) / 100);
    const orderDiscount = Math.min(subtotal, round2(reqDisc));
    const grandTotal = round2(Math.max(0, subtotal - orderDiscount));
    const methodUsed = body.paymentMethod || 'CASH';
    const tendered = methodUsed === 'CASH' && body.amountTendered != null ? Number(body.amountTendered) : grandTotal;
    const changeGiven = methodUsed === 'CASH' ? round2(Math.max(0, tendered - grandTotal)) : 0;

    const orderId = `ord-${Date.now()}`;
    const orderNumber = `INV-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Date.now().toString().slice(-4)}`;
    const clientTxId = (config.headers?.['X-Idempotency-Key'] as string) || body.clientTransactionId || orderId;
    const settings = getStored<any>(KEYS.SETTINGS, DEMO_SETTINGS);

    const order = {
      id: orderId,
      orderNumber,
      clientTransactionId: clientTxId,
      businessId: settings.business?.id || DEMO_BUSINESS.id,
      status: 'COMPLETED',
      paymentStatus: 'PAID',
      completedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      subtotal,
      discountTotal: orderDiscount,
      taxTotal: 0,
      grandTotal,
      paymentMethod: methodUsed,
      payments: [
        {
          method: methodUsed,
          amount: grandTotal,
          cashTendered: methodUsed === 'CASH' ? tendered : null,
          changeGiven: methodUsed === 'CASH' ? changeGiven : null,
          status: 'PAID',
          referenceNumber: body.referenceNumber || null,
        },
      ],
      items: orderItems,
      business: { ...(settings.business || DEMO_BUSINESS), settings },
      cashier: { id: cachedUser.id, name: cachedUser.name },
      customer,
    };

    setStored(KEYS.LATEST_ORDER, order);
    await db.localOrders.put({
      clientTransactionId: clientTxId,
      businessId: DEMO_BUSINESS.id,
      tempOrderNumber: orderNumber,
      grandTotal,
      completedAt: order.completedAt,
      status: 'SYNCED',
      serverOrderId: orderId,
      snapshot: order,
    });

    // Deduct stock & log movement
    const moves = getStored<any[]>(KEYS.MOVEMENTS, []);
    for (const oi of orderItems) {
      if (oi.productId) {
        const p = await db.products.get(oi.productId);
        if (p) {
          await db.products.update(oi.productId, {
            stockQuantity: Math.max(0, round2(Number(p.stockQuantity) - oi.quantity)),
          });
        }
        moves.unshift({
          id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          productId: oi.productId,
          product: { name: oi.productName, sku: oi.sku, unit: oi.unit },
          type: 'SALE',
          quantity: -oi.quantity,
          note: `POS Sale ${orderNumber}`,
          createdBy: { name: cachedUser.name },
          createdAt: new Date().toISOString(),
        });
      }
    }
    setStored(KEYS.MOVEMENTS, moves.slice(0, 200));

    // Update customer loyalty
    if (customer) {
      const earned = Math.floor(grandTotal / 100);
      const nextCustomers = customers.map((c) =>
        c.id === customer.id
          ? { ...c, totalSpent: round2((c.totalSpent || 0) + grandTotal), loyaltyPoints: (c.loyaltyPoints || 0) + earned }
          : c
      );
      setStored(KEYS.CUSTOMERS, nextCustomers);
    }

    return ok(config, order, 'Sale completed successfully', 201);
  }

  if (urlPath.endsWith('/receipt') && method === 'get') {
    const id = urlPath.split('/')[1];
    const allLocal = await db.localOrders.toArray().catch(() => []);
    const match = allLocal.find((l) => l.serverOrderId === id || l.clientTransactionId === id || l.tempOrderNumber === id);
    if (match?.snapshot) return ok(config, match.snapshot);

    const latest = getStored<any>(KEYS.LATEST_ORDER, null);
    if (latest && (latest.id === id || latest.clientTransactionId === id)) return ok(config, latest);

    return fail(config, 404, 'Receipt not found', 'NOT_FOUND');
  }

  if (urlPath === 'orders' && method === 'get') {
    const allLocal = await db.localOrders.toArray().catch(() => []);
    let orders = allLocal
      .map((l) => ({
        ...l.snapshot,
        id: l.serverOrderId || l.clientTransactionId,
        orderNumber: l.snapshot?.orderNumber || l.tempOrderNumber,
        createdAt: l.completedAt,
        grandTotal: l.grandTotal,
        status: l.snapshot?.status || (l.status === 'SYNCED' ? 'COMPLETED' : l.status),
        _count: { items: l.snapshot?.items?.length || 0 },
      }))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const search = String(params.search || '').trim().toLowerCase();
    if (search) {
      orders = orders.filter(
        (o) =>
          o.orderNumber?.toLowerCase().includes(search) ||
          o.customer?.name?.toLowerCase().includes(search)
      );
    }

    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.max(1, Number(params.pageSize || params.limit) || 20);
    const total = orders.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return ok(config, {
      orders: orders.slice((page - 1) * limit, page * limit),
      pagination: { page, limit, total, totalPages },
    });
  }

  if (urlPath.startsWith('orders/') && method === 'get') {
    const id = urlPath.split('/')[1];
    const allLocal = await db.localOrders.toArray().catch(() => []);
    const match = allLocal.find((l) => l.serverOrderId === id || l.clientTransactionId === id || l.tempOrderNumber === id);
    if (!match?.snapshot) return fail(config, 404, 'Order not found', 'NOT_FOUND');
    return ok(config, match.snapshot);
  }

  // --- CUSTOMERS ---
  if (urlPath === 'customers') {
    const list = getStored<any[]>(KEYS.CUSTOMERS, DEMO_CUSTOMERS);
    if (method === 'get') {
      const q = String(params.search || '').trim().toLowerCase();
      const filtered = q ? list.filter((c) => c.name.toLowerCase().includes(q) || (c.phone || '').includes(q)) : list;
      return ok(config, filtered);
    }
    if (method === 'post') {
      const created = { id: `cust-${Date.now()}`, ...body, loyaltyPoints: 0, totalSpent: 0, createdAt: new Date().toISOString() };
      setStored(KEYS.CUSTOMERS, [created, ...list]);
      return ok(config, created, 'Customer added', 201);
    }
  }
  if (urlPath.startsWith('customers/')) {
    const id = urlPath.split('/')[1];
    const list = getStored<any[]>(KEYS.CUSTOMERS, DEMO_CUSTOMERS);
    if (method === 'patch') {
      const next = list.map((c) => (c.id === id ? { ...c, ...body } : c));
      setStored(KEYS.CUSTOMERS, next);
      return ok(config, next.find((c) => c.id === id) || {});
    }
    if (method === 'delete') {
      setStored(KEYS.CUSTOMERS, list.filter((c) => c.id !== id));
      return ok(config, { id });
    }
  }

  // --- SUPPLIERS ---
  if (urlPath === 'suppliers') {
    const list = getStored<any[]>(KEYS.SUPPLIERS, DEMO_SUPPLIERS);
    if (method === 'get') return ok(config, list);
    if (method === 'post') {
      const created = { id: `supp-${Date.now()}`, ...body, createdAt: new Date().toISOString() };
      setStored(KEYS.SUPPLIERS, [created, ...list]);
      return ok(config, created, 'Supplier added', 201);
    }
  }
  if (urlPath.startsWith('suppliers/')) {
    const id = urlPath.split('/')[1];
    const list = getStored<any[]>(KEYS.SUPPLIERS, DEMO_SUPPLIERS);
    if (method === 'patch') {
      const next = list.map((s) => (s.id === id ? { ...s, ...body } : s));
      setStored(KEYS.SUPPLIERS, next);
      return ok(config, next.find((s) => s.id === id) || {});
    }
    if (method === 'delete') {
      setStored(KEYS.SUPPLIERS, list.filter((s) => s.id !== id));
      return ok(config, { id });
    }
  }

  // --- PURCHASES ---
  if (urlPath === 'purchases' && method === 'get') {
    return ok(config, getStored<any[]>(KEYS.PURCHASES, []));
  }
  if (urlPath === 'purchases/receive' && method === 'post') {
    const suppliers = getStored<any[]>(KEYS.SUPPLIERS, DEMO_SUPPLIERS);
    const sup = suppliers.find((s) => s.id === body.supplierId) || { id: body.supplierId, name: 'Supplier' };
    const prods = await ensureProductsLoaded();
    let total = 0;
    const itemRows = (body.items || []).map((i: any) => {
      const p = prods.find((pr) => pr.id === i.productId);
      const qty = Number(i.quantity || 1);
      const unitCost = Number(i.unitCost || 0);
      const lineTotal = round2(qty * unitCost);
      total += lineTotal;
      return { productId: i.productId, productName: p?.name || 'Product', quantity: qty, unitCost, lineTotal };
    });

    for (const r of itemRows) {
      const p = await db.products.get(r.productId);
      if (p) {
        await db.products.update(r.productId, {
          stockQuantity: round2(Number(p.stockQuantity) + r.quantity),
          costPrice: r.unitCost,
        });
      }
    }

    const purchase = {
      id: `pur-${Date.now()}`,
      supplierId: sup.id,
      supplier: { id: sup.id, name: sup.name },
      reference: body.reference || `GRN-${Date.now().toString().slice(-6)}`,
      notes: body.notes || null,
      total: round2(total),
      createdAt: new Date().toISOString(),
      items: itemRows,
    };
    const prev = getStored<any[]>(KEYS.PURCHASES, []);
    setStored(KEYS.PURCHASES, [purchase, ...prev]);
    return ok(config, purchase, 'Purchase stock received', 201);
  }

  // --- EXPENSES ---
  if (urlPath === 'expenses') {
    const list = getStored<any[]>(KEYS.EXPENSES, DEMO_EXPENSES);
    if (method === 'get') return ok(config, list);
    if (method === 'post') {
      const created = {
        id: `exp-${Date.now()}`,
        ...body,
        amount: Number(body.amount || 0),
        expenseDate: body.expenseDate || new Date().toISOString(),
      };
      setStored(KEYS.EXPENSES, [created, ...list]);
      return ok(config, created, 'Expense recorded', 201);
    }
  }
  if (urlPath.startsWith('expenses/') && method === 'delete') {
    const id = urlPath.split('/')[1];
    const list = getStored<any[]>(KEYS.EXPENSES, DEMO_EXPENSES);
    setStored(KEYS.EXPENSES, list.filter((e) => e.id !== id));
    return ok(config, { id });
  }

  // --- SHIFTS ---
  if (urlPath === 'shifts' && method === 'get') {
    return ok(config, getStored<any[]>(KEYS.SHIFTS, []));
  }
  if (urlPath === 'shifts/current' && method === 'get') {
    const shifts = getStored<any[]>(KEYS.SHIFTS, []);
    const active = shifts.find((s) => s.status === 'OPEN') || null;
    if (!active) return ok(config, null);
    const localOrders = await db.localOrders.toArray().catch(() => []);
    const cashSales = localOrders
      .filter((o) => new Date(o.completedAt) >= new Date(active.openedAt) && o.snapshot?.paymentMethod === 'CASH')
      .reduce((s, o) => s + Number(o.grandTotal || 0), 0);
    return ok(config, {
      ...active,
      cashSales: round2(cashSales),
      expectedCash: round2(Number(active.openingCash) + cashSales),
    });
  }
  if (urlPath === 'shifts/open' && method === 'post') {
    const shifts = getStored<any[]>(KEYS.SHIFTS, []);
    const newShift = {
      id: `shift-${Date.now()}`,
      status: 'OPEN',
      openingCash: round2(Number(body.openingCash || 0)),
      cashSales: 0,
      expectedCash: round2(Number(body.openingCash || 0)),
      notes: body.notes || null,
      cashier: { id: cachedUser.id, name: cachedUser.name },
      openedAt: new Date().toISOString(),
    };
    setStored(KEYS.SHIFTS, [newShift, ...shifts]);
    return ok(config, newShift, 'Shift opened', 201);
  }
  if (urlPath.startsWith('shifts/') && urlPath.endsWith('/close') && method === 'post') {
    const id = urlPath.split('/')[1];
    const shifts = getStored<any[]>(KEYS.SHIFTS, []);
    const active = shifts.find((s) => s.id === id);
    if (!active) return fail(config, 404, 'Shift not found');
    const localOrders = await db.localOrders.toArray().catch(() => []);
    const cashSales = localOrders
      .filter((o) => new Date(o.completedAt) >= new Date(active.openedAt) && o.snapshot?.paymentMethod === 'CASH')
      .reduce((s, o) => s + Number(o.grandTotal || 0), 0);
    const expectedCash = round2(Number(active.openingCash) + cashSales);
    const closingCash = round2(Number(body.closingCash || 0));
    const closed = {
      ...active,
      status: 'CLOSED',
      closingCash,
      expectedCash,
      variance: round2(closingCash - expectedCash),
      closedAt: new Date().toISOString(),
    };
    setStored(KEYS.SHIFTS, shifts.map((s) => (s.id === id ? closed : s)));
    return ok(config, closed, 'Shift closed');
  }

  // --- RETURNS ---
  if (urlPath === 'returns') {
    const list = getStored<any[]>(KEYS.RETURNS, []);
    if (method === 'get') return ok(config, list);
    if (method === 'post') {
      const allOrders = await db.localOrders.toArray().catch(() => []);
      const ord = allOrders.find(
        (o) => o.serverOrderId === body.orderId || o.tempOrderNumber === body.orderId || o.clientTransactionId === body.orderId
      );
      if (!ord) return fail(config, 404, 'Invoice not found');
      const refundAmount = body.amount != null ? Math.min(Number(body.amount), ord.grandTotal) : ord.grandTotal;
      if (body.restocked !== false) {
        for (const it of ord.snapshot?.items || []) {
          if (it.productId) {
            const p = await db.products.get(it.productId);
            if (p) await db.products.update(it.productId, { stockQuantity: round2(Number(p.stockQuantity) + Number(it.quantity)) });
          }
        }
      }
      await db.localOrders.update(ord.clientTransactionId, {
        snapshot: { ...ord.snapshot, status: 'CANCELLED', paymentStatus: 'REFUNDED' },
      });
      const ret = {
        id: `ret-${Date.now()}`,
        orderId: ord.serverOrderId || ord.clientTransactionId,
        order: { id: ord.serverOrderId, orderNumber: ord.tempOrderNumber, grandTotal: ord.grandTotal },
        amount: round2(refundAmount),
        reason: body.reason || 'Customer Return',
        restocked: body.restocked !== false,
        createdAt: new Date().toISOString(),
      };
      setStored(KEYS.RETURNS, [ret, ...list]);
      return ok(config, ret, 'Return processed', 201);
    }
  }

  // --- INVENTORY MOVEMENTS ---
  if (urlPath === 'inventory/movements' && method === 'get') {
    return ok(config, getStored<any[]>(KEYS.MOVEMENTS, []));
  }

  // --- DASHBOARD & REPORTS ---
  if (urlPath === 'dashboard/summary' && method === 'get') {
    const localOrders = await db.localOrders.toArray().catch(() => []);
    const prods = await ensureProductsLoaded();
    const expenses = getStored<any[]>(KEYS.EXPENSES, DEMO_EXPENSES);

    const todayStr = new Date().toISOString().slice(0, 10);
    const todayOrdList = localOrders.filter(
      (o) => o.snapshot?.status !== 'CANCELLED' && (o.completedAt || '').startsWith(todayStr)
    );

    const todayOrders = todayOrdList.length;
    const todaySales = round2(todayOrdList.reduce((s, o) => s + Number(o.grandTotal || 0), 0));
    const todayItemsSold = round2(
      todayOrdList.reduce(
        (s, o) => s + (o.snapshot?.items || []).reduce((q: number, it: any) => q + Number(it.quantity || 1), 0),
        0
      )
    );
    const todayExpenses = round2(
      expenses.filter((e) => (e.expenseDate || '').startsWith(todayStr)).reduce((s, e) => s + Number(e.amount || 0), 0)
    );

    let lowStockCount = 0;
    let outOfStockCount = 0;
    let expiringSoonCount = 0;
    const in30 = Date.now() + 30 * 86400_000;

    for (const p of prods) {
      const qty = Number(p.stockQuantity || 0);
      if (qty <= 0) outOfStockCount++;
      else if (qty <= (p.lowStockThreshold || 10)) lowStockCount++;
      if (p.expiryDate && new Date(p.expiryDate).getTime() <= in30) expiringSoonCount++;
    }

    return ok(config, {
      todaySales,
      todayOrders,
      todayItemsSold,
      averageOrderValue: todayOrders > 0 ? round2(todaySales / todayOrders) : 0,
      todayExpenses,
      lowStockCount,
      outOfStockCount,
      expiringSoonCount,
    });
  }

  if (urlPath === 'dashboard/recent-sales' && method === 'get') {
    const localOrders = await db.localOrders.toArray().catch(() => []);
    const list = localOrders
      .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())
      .slice(0, 8)
      .map((l) => ({
        id: l.serverOrderId || l.clientTransactionId,
        orderNumber: l.tempOrderNumber,
        completedAt: l.completedAt,
        grandTotal: l.grandTotal,
        status: l.snapshot?.status || 'COMPLETED',
        itemCount: l.snapshot?.items?.length || 1,
        paymentMethod: l.snapshot?.paymentMethod || 'CASH',
        cashierName: l.snapshot?.cashier?.name || 'Cashier',
        customerName: l.snapshot?.customer?.name || 'Walk-in Customer',
      }));
    return ok(config, list);
  }

  if (urlPath === 'dashboard/low-stock' && method === 'get') {
    const prods = await ensureProductsLoaded();
    return ok(config, {
      outOfStock: prods.filter((p) => Number(p.stockQuantity) <= 0),
      lowStock: prods.filter((p) => Number(p.stockQuantity) > 0 && Number(p.stockQuantity) <= (p.lowStockThreshold || 10)),
    });
  }

  if (urlPath.startsWith('reports/')) {
    const localOrders = await db.localOrders.toArray().catch(() => []);
    const completed = localOrders.filter((o) => o.snapshot?.status !== 'CANCELLED');
    const expenses = getStored<any[]>(KEYS.EXPENSES, DEMO_EXPENSES);

    if (urlPath === 'reports/sales-summary') {
      const netSales = round2(completed.reduce((s, o) => s + Number(o.grandTotal || 0), 0));
      const totalExpenses = round2(expenses.reduce((s, e) => s + Number(e.amount || 0), 0));
      const itemsSold = round2(
        completed.reduce((s, o) => s + (o.snapshot?.items || []).reduce((q: number, it: any) => q + Number(it.quantity || 1), 0), 0)
      );
      return ok(config, {
        netSales,
        orderCount: completed.length,
        itemsSold,
        discountTotal: round2(completed.reduce((s, o) => s + Number(o.snapshot?.discountTotal || 0), 0)),
        taxTotal: 0,
        subtotal: netSales,
        totalExpenses,
        netOperatingCashflow: round2(netSales - totalExpenses),
        averageOrderValue: completed.length > 0 ? round2(netSales / completed.length) : 0,
      });
    }

    if (urlPath === 'reports/payment-methods') {
      const byMethod = new Map<string, { method: string; amount: number; count: number }>();
      for (const o of completed) {
        const m = o.snapshot?.paymentMethod || 'CASH';
        const cur = byMethod.get(m) || { method: m, amount: 0, count: 0 };
        cur.amount = round2(cur.amount + Number(o.grandTotal || 0));
        cur.count += 1;
        byMethod.set(m, cur);
      }
      return ok(config, Array.from(byMethod.values()));
    }

    if (urlPath === 'reports/products') {
      const map = new Map<string, any>();
      for (const o of completed) {
        for (const it of o.snapshot?.items || []) {
          const k = it.productId || it.productName;
          const prev = map.get(k) || { productId: it.productId, productName: it.productName || it.name, sku: it.sku, quantitySold: 0, revenue: 0 };
          prev.quantitySold = round2(prev.quantitySold + Number(it.quantity || 1));
          prev.revenue = round2(prev.revenue + Number(it.lineTotal || 0));
          map.set(k, prev);
        }
      }
      return ok(config, Array.from(map.values()).sort((a, b) => b.revenue - a.revenue));
    }

    if (urlPath === 'reports/sales-by-date') {
      const map = new Map<string, { date: string; sales: number; orders: number }>();
      for (const o of completed) {
        const d = (o.completedAt || '').slice(0, 10);
        const cur = map.get(d) || { date: d, sales: 0, orders: 0 };
        cur.sales = round2(cur.sales + Number(o.grandTotal || 0));
        cur.orders += 1;
        map.set(d, cur);
      }
      return ok(config, Array.from(map.values()));
    }
  }

  // --- SETTINGS & PRINTERS & WHATSAPP ---
  if (urlPath === 'settings') {
    const current = getStored<any>(KEYS.SETTINGS, DEMO_SETTINGS);
    if (method === 'get') return ok(config, current);
    if (method === 'patch') {
      const next = {
        ...current,
        ...body,
        business: body.businessProfile ? { ...current.business, ...body.businessProfile } : current.business,
      };
      setStored(KEYS.SETTINGS, next);
      return ok(config, next, 'Settings saved');
    }
  }

  if (urlPath === 'settings/users' && method === 'get') {
    return ok(
      config,
      Object.values(DEMO_USERS).map((u) => ({
        id: u.id,
        userId: u.id,
        name: u.name,
        email: u.email,
        status: u.status,
        role: u.memberships?.[0]?.role || 'STAFF',
      }))
    );
  }

  if (urlPath === 'printers') {
    const list = getStored<any[]>(KEYS.PRINTERS, DEMO_PRINTERS);
    if (method === 'get') return ok(config, list);
    if (method === 'post') {
      const item = { id: `print-${Date.now()}`, ...body };
      const next = item.isDefault ? [item, ...list.map((p) => ({ ...p, isDefault: false }))] : [...list, item];
      setStored(KEYS.PRINTERS, next);
      return ok(config, item, 'Printer created', 201);
    }
  }
  if (urlPath.startsWith('printers/')) {
    const id = urlPath.split('/')[1];
    const list = getStored<any[]>(KEYS.PRINTERS, DEMO_PRINTERS);
    if (method === 'put' || method === 'patch') {
      const next = list.map((p) => (p.id === id ? { ...p, ...body } : body.isDefault ? { ...p, isDefault: false } : p));
      setStored(KEYS.PRINTERS, next);
      return ok(config, next.find((p) => p.id === id) || {});
    }
    if (method === 'delete') {
      setStored(KEYS.PRINTERS, list.filter((p) => p.id !== id));
      return ok(config, { id });
    }
  }

  if (urlPath === 'whatsapp/status' && method === 'get') {
    return ok(config, { cloudApiConfigured: false, waMeSupported: true });
  }
  if (urlPath === 'whatsapp/receipt' && method === 'post') {
    const digits = String(body.phoneNumber || '').replace(/\D/g, '');
    const normalized = digits.startsWith('0') && digits.length === 10 ? `94${digits.slice(1)}` : digits;
    const msg = body.customMessage || 'Thank you for shopping at ADK Supermarket!';
    return ok(config, {
      sent: true,
      sentViaCloudApi: false,
      shareLink: `https://wa.me/${normalized}?text=${encodeURIComponent(msg)}`,
      message: msg,
    });
  }

  // --- SUBSCRIPTION ---
  if (urlPath === 'subscription' && method === 'get') {
    const prods = await ensureProductsLoaded();
    return ok(config, { ...DEMO_SUBSCRIPTION, productCount: prods.length, remaining: Math.max(0, 1000 - prods.length) });
  }
  if (urlPath === 'subscription/plans' && method === 'get') return ok(config, DEMO_SUBSCRIPTION_PLANS);
  if (urlPath === 'subscription/history' && method === 'get') return ok(config, getStored<any[]>(KEYS.AUDIT_SUB, []));
  if (urlPath === 'subscription/admin/all' && method === 'get') {
    return ok(config, {
      businesses: [
        {
          businessId: DEMO_BUSINESS.id,
          businessName: DEMO_BUSINESS.name,
          productCount: DEMO_PRODUCTS.length,
          plan: { code: 'PRO', name: 'Retail Pro', productLimit: 1000 },
          status: 'ACTIVE',
          startsAt: DEMO_SUBSCRIPTION.startsAt,
          expiresAt: DEMO_SUBSCRIPTION.expiresAt,
        },
      ],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
  }

  return ok(config, { ok: true });
}
