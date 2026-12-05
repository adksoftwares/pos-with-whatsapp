import { useState, useEffect, useRef } from 'react';
import { apiClient } from '../../api/client';
import toast from 'react-hot-toast';
import { BarcodeScanner } from '../../components/scanner/BarcodeScanner';
import { ConfirmDialog } from '../../components/ui/Modal';
import { CheckoutModal } from './CheckoutModal';
import { ReceiptPreviewModal } from '../../components/ReceiptPreviewModal';
import { useNetwork } from '../../state/NetworkContext';
import { db } from '../../db/offlineDb';
import { useAuth } from '../../state/AuthContext';
import type { CartItem, Category, Customer, HeldBill, Product } from './types';
import { PosScanBar } from './PosScanBar';
import { PosInvoiceTable } from './PosInvoiceTable';
import { PosProductGrid } from './PosProductGrid';
import { PosCheckoutPanel } from './PosCheckoutPanel';
import { HeldBillsModal, QuantityWeightModal, QuickCustomerModal } from './PosModals';

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const POS = () => {
  const { isOnline } = useNetwork();
  const { activeBusiness, user } = useAuth();

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('pos_draft_cart');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [heldBills, setHeldBills] = useState<HeldBill[]>(() => {
    try {
      const saved = localStorage.getItem('pos_held_bills');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [viewMode, setViewMode] = useState<'LEDGER' | 'SPLIT'>(() =>
    localStorage.getItem('pos_view_mode') === 'SPLIT' ? 'SPLIT' : 'LEDGER'
  );
  const [searchInput, setSearchInput] = useState('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [quantityDraft, setQuantityDraft] = useState('1');
  const quantityInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [catalog, setCatalog] = useState<Product[]>([]);
  const [isCatalogLoading, setIsCatalogLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');

  const [discountMode, setDiscountMode] = useState<'AMOUNT' | 'PERCENT'>(() =>
    localStorage.getItem('pos_draft_discount_mode') === 'PERCENT' ? 'PERCENT' : 'AMOUNT'
  );
  const [discount, setDiscount] = useState<number>(() => {
    const val = Number(localStorage.getItem('pos_draft_discount') || 0);
    return Number.isFinite(val) && val > 0 ? val : 0;
  });
  const [cashTendered, setCashTendered] = useState<string>('');

  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isRecallModalOpen, setIsRecallModalOpen] = useState(false);
  const [isQuickCustomerOpen, setIsQuickCustomerOpen] = useState(false);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [completedOrderId, setCompletedOrderId] = useState<string | null>(null);

  useEffect(() => {
    const loadCatalog = async () => {
      setIsCatalogLoading(true);
      try {
        const [pRes, cRes, custRes] = await Promise.all([
          apiClient.get('/products', { params: { limit: 150, status: 'ACTIVE' } }),
          apiClient.get('/categories').catch(() => ({ data: [] })),
          apiClient.get('/customers').catch(() => ({ data: [] })),
        ]);
        const loadedProds: Product[] = pRes.data?.products || [];
        setCatalog(loadedProds);
        if (Array.isArray(cRes.data)) setCategories(cRes.data);
        if (Array.isArray(custRes.data)) setCustomers(custRes.data);

        if (activeBusiness && loadedProds.length > 0) {
          await db.products.bulkPut(
            loadedProds.map((p) => ({
              ...p,
              businessId: activeBusiness.id,
              updatedAt: new Date().toISOString(),
            }))
          ).catch(() => {});
        }
      } catch {
        if (activeBusiness) {
          const offlineProds = await db.products.where('businessId').equals(activeBusiness.id).toArray().catch(() => []);
          setCatalog(offlineProds as any);
        }
      } finally {
        setIsCatalogLoading(false);
      }
    };
    loadCatalog();
  }, [isOnline, activeBusiness?.id]);

  useEffect(() => {
    localStorage.setItem('pos_draft_cart', JSON.stringify(cart));
    localStorage.setItem('pos_draft_discount', discount.toString());
    localStorage.setItem('pos_draft_discount_mode', discountMode);
  }, [cart, discount, discountMode]);

  useEffect(() => {
    localStorage.setItem('pos_held_bills', JSON.stringify(heldBills));
  }, [heldBills]);

  useEffect(() => {
    localStorage.setItem('pos_view_mode', viewMode);
  }, [viewMode]);

  const subtotal = round2(cart.reduce((sum, it) => sum + Number(it.lineSubtotal || 0), 0));
  const requestedDiscount =
    discountMode === 'PERCENT'
      ? round2((subtotal * Math.min(100, Math.max(0, Number(discount) || 0))) / 100)
      : Number(discount) || 0;
  const orderDiscount = Math.min(subtotal, round2(requestedDiscount));
  const grandTotal = round2(Math.max(0, subtotal - orderDiscount));
  const totalItems = round2(cart.reduce((sum, it) => sum + Number(it.quantity || 0), 0));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'F4') {
        e.preventDefault();
        setIsQuickCustomerOpen(true);
      } else if (e.key === 'F8' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'h')) {
        e.preventDefault();
        handleHoldBill();
      } else if (e.key === 'F9' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r')) {
        e.preventDefault();
        setIsRecallModalOpen(true);
      } else if (e.key === 'F12') {
        e.preventDefault();
        if (cart.length > 0) setIsCheckingOut(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cart, heldBills, grandTotal]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput.trim().length >= 2) performSearch(searchInput.trim());
      else setSearchResults([]);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchInput, catalog]);

  const performSearch = async (term: string) => {
    setIsSearching(true);
    try {
      const q = term.toLowerCase();
      const localMatches = catalog.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.barcode && p.barcode.toLowerCase().includes(q)) ||
          (p.sku && p.sku.toLowerCase().includes(q))
      );
      if (localMatches.length > 0) {
        setSearchResults(localMatches.slice(0, 8));
        return;
      }
      const res = await apiClient.get('/products', { params: { search: term, limit: 8, status: 'ACTIVE' } });
      setSearchResults(res.data?.products || []);
    } catch {
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const openQuantityDialog = (product: Product) => {
    if (product.status !== 'ACTIVE') return toast.error(`${product.name} is inactive.`);
    setSelectedProduct(product);
    setQuantityDraft(product.unit?.toLowerCase() === 'kg' ? '0.5' : '1');
    setSearchResults([]);
    setTimeout(() => quantityInputRef.current?.select(), 50);
  };

  const handleBarcodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const term = searchInput.trim();
    if (!term || isSearching) return;

    const exact = catalog.find(
      (p) =>
        (p.barcode && p.barcode.trim() === term) ||
        (p.sku && p.sku.trim().toLowerCase() === term.toLowerCase()) ||
        p.name.trim().toLowerCase() === term.toLowerCase()
    );
    if (exact) {
      if (exact.barcode?.trim() === term && exact.unit?.toLowerCase() !== 'kg') addToCart(exact, 1);
      else openQuantityDialog(exact);
      return;
    }

    if (searchResults.length > 0) {
      openQuantityDialog(searchResults[0]);
      return;
    }

    setIsSearching(true);
    try {
      const res = await apiClient.get(`/products/barcode/${encodeURIComponent(term)}`);
      if (res.data?.id) {
        openQuantityDialog(res.data);
        return;
      }
    } catch {}

    toast.error(`No product found for "${term}"`);
    setIsSearching(false);
  };

  const handleCameraScan = async (code: string) => {
    setIsScannerOpen(false);
    const trimmed = code.trim();
    const local = catalog.find((p) => p.barcode === trimmed || p.sku === trimmed);
    if (local) {
      openQuantityDialog(local);
      toast.success(`Scanned: ${local.name}`);
      return;
    }
    try {
      const res = await apiClient.get(`/products/barcode/${encodeURIComponent(trimmed)}`);
      if (res.data?.id) {
        openQuantityDialog(res.data);
        toast.success(`Scanned: ${res.data.name}`);
        return;
      }
    } catch {}
    toast.error('Barcode not found');
  };

  const addToCart = (product: Product, quantity = 1) => {
    if (product.status !== 'ACTIVE') return toast.error(`${product.name} is inactive.`);
    if (!Number.isFinite(quantity) || quantity <= 0) return toast.error('Invalid quantity.');

    setCart((prev) => {
      const existing = prev.find((it) => it.id === product.id);
      const nextQty = round2(existing ? existing.quantity + quantity : quantity);
      if (nextQty > Number(product.stockQuantity)) {
        toast.error(`Only ${product.stockQuantity} ${product.unit} available`);
        return prev;
      }

      if (existing) {
        return prev.map((it) => {
          if (it.id !== product.id) return it;
          const gross = round2(nextQty * Number(it.sellingPrice));
          const lineDiscount = round2((gross * (it.lineDiscountPercent || 0)) / 100);
          return { ...it, quantity: nextQty, lineDiscount, lineSubtotal: round2(Math.max(0, gross - lineDiscount)) };
        });
      }

      return [
        ...prev,
        {
          ...product,
          cartItemId: `${product.id}-${Date.now()}`,
          quantity,
          lineDiscount: 0,
          lineDiscountPercent: 0,
          lineSubtotal: round2(quantity * Number(product.sellingPrice)),
        },
      ];
    });

    setSearchInput('');
    setSearchResults([]);
    setSelectedProduct(null);
    searchInputRef.current?.focus();
  };

  const confirmProductQuantity = () => {
    if (!selectedProduct) return;
    const qty = Number(quantityDraft);
    if (!Number.isFinite(qty) || qty <= 0 || qty > Number(selectedProduct.stockQuantity)) {
      toast.error(`Enter quantity between 0.001 and ${selectedProduct.stockQuantity}`);
      return;
    }
    addToCart(selectedProduct, qty);
  };

  const updateQty = (cartItemId: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((it) => it.cartItemId !== cartItemId));
      return;
    }
    setCart((prev) =>
      prev.map((it) => {
        if (it.cartItemId !== cartItemId) return it;
        if (nextQty > Number(it.stockQuantity)) {
          toast.error(`Only ${it.stockQuantity} ${it.unit} in stock`);
          return it;
        }
        const gross = round2(nextQty * Number(it.sellingPrice));
        const lineDiscount = round2((gross * (it.lineDiscountPercent || 0)) / 100);
        return { ...it, quantity: nextQty, lineDiscount, lineSubtotal: round2(Math.max(0, gross - lineDiscount)) };
      })
    );
  };

  const updateQtyDirect = (cartItemId: string, raw: string) => {
    const val = parseFloat(raw);
    if (isNaN(val) || val < 0) return;
    updateQty(cartItemId, val);
  };

  const updateLineDiscountPercent = (cartItemId: string, raw: string) => {
    const pct = Math.min(100, Math.max(0, Number(raw) || 0));
    setCart((prev) =>
      prev.map((it) => {
        if (it.cartItemId !== cartItemId) return it;
        const gross = round2(Number(it.sellingPrice) * Number(it.quantity));
        const lineDiscount = round2((gross * pct) / 100);
        return { ...it, lineDiscountPercent: pct, lineDiscount, lineSubtotal: round2(Math.max(0, gross - lineDiscount)) };
      })
    );
  };

  const handleHoldBill = () => {
    if (cart.length === 0) return toast.error('Add items before holding.');
    const customer = customers.find((c) => c.id === selectedCustomerId);
    const bill: HeldBill = {
      id: `hold-${Date.now()}`,
      billNumber: `HOLD-#${String(heldBills.length + 1).padStart(2, '0')}`,
      heldAt: new Date().toISOString(),
      cashierName: user?.name || 'Cashier',
      customerId: selectedCustomerId || null,
      customerName: customer?.name || null,
      items: [...cart],
      subtotal,
      discount,
      discountMode,
      total: grandTotal,
      totalItems,
    };
    setHeldBills((prev) => [bill, ...prev]);
    setCart([]);
    setDiscount(0);
    setCashTendered('');
    setSelectedCustomerId('');
    toast.success(`${bill.billNumber} parked`);
  };

  const handleRecallBill = (bill: HeldBill) => {
    if (cart.length > 0) {
      const autoHold: HeldBill = {
        id: `hold-${Date.now()}`,
        billNumber: `HOLD-#${String(heldBills.length + 1).padStart(2, '0')}`,
        heldAt: new Date().toISOString(),
        cashierName: user?.name || 'Cashier',
        items: [...cart],
        subtotal,
        discount,
        discountMode,
        total: grandTotal,
        totalItems,
      };
      setHeldBills((prev) => [autoHold, ...prev.filter((b) => b.id !== bill.id)]);
    } else {
      setHeldBills((prev) => prev.filter((b) => b.id !== bill.id));
    }
    setCart(bill.items);
    setDiscount(bill.discount);
    setDiscountMode(bill.discountMode || 'AMOUNT');
    setSelectedCustomerId(bill.customerId || '');
    setIsRecallModalOpen(false);
    toast.success(`Resumed ${bill.billNumber}`);
  };

  const handleCreateQuickCustomer = async (payload: { name: string; phone: string }) => {
    const res = await apiClient.post('/customers', payload);
    const created = res.data;
    setCustomers((prev) => [created, ...prev]);
    setSelectedCustomerId(created.id);
    toast.success(`Customer added: ${created.name}`);
  };

  const handleCheckoutSuccess = (orderData: any) => {
    setCart([]);
    setDiscount(0);
    setCashTendered('');
    setSelectedCustomerId('');
    localStorage.removeItem('pos_draft_cart');
    localStorage.removeItem('pos_draft_discount');
    setIsCheckingOut(false);
    setCompletedOrderId(orderData.id);
    // Refresh stock counts from server
    apiClient.get('/products', { params: { limit: 150, status: 'ACTIVE' } }).then((r) => {
      if (r.data?.products) setCatalog(r.data.products);
    }).catch(() => {});
  };

  return (
    <>
      <QuantityWeightModal
        product={selectedProduct}
        quantityDraft={quantityDraft}
        onChangeQuantity={setQuantityDraft}
        quantityInputRef={quantityInputRef}
        onClose={() => setSelectedProduct(null)}
        onConfirm={confirmProductQuantity}
      />

      <QuickCustomerModal
        isOpen={isQuickCustomerOpen}
        onClose={() => setIsQuickCustomerOpen(false)}
        onCreate={handleCreateQuickCustomer}
      />

      <HeldBillsModal
        isOpen={isRecallModalOpen}
        heldBills={heldBills}
        onClose={() => setIsRecallModalOpen(false)}
        onRecall={handleRecallBill}
        onDelete={(id) => {
          setHeldBills((prev) => prev.filter((b) => b.id !== id));
          toast.success('Held bill removed');
        }}
      />

      {completedOrderId && (
        <ReceiptPreviewModal isOpen={!!completedOrderId} onClose={() => setCompletedOrderId(null)} orderId={completedOrderId} />
      )}

      {isCheckingOut && (
        <CheckoutModal
          isOpen={isCheckingOut}
          onClose={() => setIsCheckingOut(false)}
          cartItems={cart}
          orderDiscount={orderDiscount}
          initialCustomerId={selectedCustomerId}
          initialAmountTendered={cashTendered}
          onSuccess={handleCheckoutSuccess}
        />
      )}

      <ConfirmDialog
        isOpen={isClearConfirmOpen}
        onClose={() => setIsClearConfirmOpen(false)}
        onConfirm={() => {
          setCart([]);
          setDiscount(0);
          setCashTendered('');
          setSelectedCustomerId('');
          setIsClearConfirmOpen(false);
        }}
        title="Clear Register"
        description="Remove all items from this active sale?"
        confirmText="Clear Register"
        isDanger
      />

      {isScannerOpen && <BarcodeScanner onScan={handleCameraScan} onClose={() => setIsScannerOpen(false)} />}

      <div className="h-[calc(100vh-52px)] min-h-0 w-full overflow-y-auto lg:overflow-hidden bg-[#fafafa] p-3 flex flex-col lg:flex-row gap-3">
        <section className="flex-1 min-w-0 min-h-[460px] lg:min-h-0 bg-white rounded-xl border border-zinc-200 flex flex-col overflow-hidden">
          <PosScanBar
            searchInput={searchInput}
            onSearchChange={setSearchInput}
            onSubmit={handleBarcodeSubmit}
            searchResults={searchResults}
            isSearching={isSearching}
            onSelectProduct={openQuantityDialog}
            searchInputRef={searchInputRef}
            onOpenScanner={() => setIsScannerOpen(true)}
            viewMode={viewMode}
            onToggleViewMode={setViewMode}
            cartCount={cart.length}
            heldCount={heldBills.length}
            onHoldBill={handleHoldBill}
            onOpenRecall={() => setIsRecallModalOpen(true)}
            onRequestVoid={() => setIsClearConfirmOpen(true)}
          />

          <PosInvoiceTable
            cart={cart}
            catalog={catalog}
            showQuickAdd={viewMode === 'LEDGER'}
            onQuickAdd={(prod) => (prod.unit?.toLowerCase() === 'kg' ? openQuantityDialog(prod) : addToCart(prod, 1))}
            onUpdateQty={updateQty}
            onUpdateQtyDirect={updateQtyDirect}
            onUpdateLineDiscountPercent={updateLineDiscountPercent}
            onRemoveItem={(id) => setCart((prev) => prev.filter((it) => it.cartItemId !== id))}
          />

          {viewMode === 'SPLIT' && (
            <PosProductGrid
              products={catalog}
              categories={categories}
              isLoading={isCatalogLoading}
              onSelectProduct={(prod) => (prod.unit?.toLowerCase() === 'kg' ? openQuantityDialog(prod) : addToCart(prod, 1))}
            />
          )}
        </section>

        <PosCheckoutPanel
          cashierName={user?.name || 'Cashier'}
          lineCount={cart.length}
          totalItems={totalItems}
          subtotal={subtotal}
          orderDiscount={orderDiscount}
          grandTotal={grandTotal}
          discount={discount}
          discountMode={discountMode}
          onChangeDiscountMode={setDiscountMode}
          onChangeDiscount={setDiscount}
          cashTendered={cashTendered}
          onChangeCashTendered={setCashTendered}
          customers={customers}
          selectedCustomerId={selectedCustomerId}
          onSelectCustomer={setSelectedCustomerId}
          onOpenNewCustomer={() => setIsQuickCustomerOpen(true)}
          isCheckingOut={isCheckingOut}
          onCheckout={() => setIsCheckingOut(true)}
        />
      </div>
    </>
  );
};
