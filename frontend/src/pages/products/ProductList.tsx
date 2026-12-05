import { useState, useEffect, useRef } from 'react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Badge } from '../../components/ui/Badge';
import { PageHeader, StatCard } from '../../components/ui/PageHeader';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/Table';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingState } from '../../components/ui/LoadingState';
import { formatLKR } from '../../utils/currency';
import { apiClient } from '../../api/client';
import { Plus, Search, Edit, Power, PowerOff, Package, ArrowLeftRight, TrendingUp, AlertTriangle, Clock, Tags, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { ProductFormModal } from './ProductFormModal';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { useSubscription } from '../../state/SubscriptionContext';
import { db } from '../../db/offlineDb';

export const ProductList = () => {
  const [products, setProducts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [expiryFilter, setExpiryFilter] = useState(
    new URLSearchParams(window.location.search).get('filter') === 'expiring' ? 'EXPIRING' : ''
  );
  const [stockValue, setStockValue] = useState<any>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);
  const [stockProduct, setStockProduct] = useState<any | null>(null);
  const [stockDelta, setStockDelta] = useState('');
  const [stockReason, setStockReason] = useState('Stock count correction');
  const [isCatOpen, setIsCatOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categories, setCategories] = useState<any[]>([]);
  const [productToDelete, setProductToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const { refresh: refreshSub } = useSubscription();
  const isFirstMount = useRef(true);

  const fetchProducts = async (pageToFetch = page) => {
    setIsLoading(true);
    try {
      const [pRes, vRes] = await Promise.all([
        apiClient.get('/products', {
          params: {
            page: pageToFetch,
            limit: 15,
            search: search.trim() || undefined,
            status: statusFilter || undefined,
            expiryStatus: expiryFilter || undefined,
          },
        }),
        apiClient.get('/products/stock-value').catch(() => ({ data: null })),
      ]);
      setProducts(pRes.data?.products || []);
      setTotalPages(pRes.data?.pagination?.totalPages || 1);
      if (vRes.data) setStockValue(vRes.data);
    } catch {
      toast.error('Failed to load products');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    const timer = setTimeout(() => {
      if (page !== 1) setPage(1);
      else fetchProducts(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, statusFilter, expiryFilter]);

  useEffect(() => {
    fetchProducts(page);
  }, [page]);

  const toggleStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await apiClient.patch(`/products/${id}/status`, { status: newStatus });
      toast.success(`Product marked ${newStatus}`);
      fetchProducts();
      refreshSub();
    } catch (err: any) {
      toast.error(err.message || 'Status update failed');
    }
  };

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockProduct) return;
    const delta = Number(stockDelta);
    if (!Number.isFinite(delta) || delta === 0) return toast.error('Enter a non-zero quantity change');
    try {
      await apiClient.post(`/products/${stockProduct.id}/adjust-stock`, {
        quantity: delta,
        type: delta > 0 ? 'ADJUSTMENT' : 'DAMAGE',
        note: stockReason,
      });
      toast.success('Stock updated');
      setStockProduct(null);
      setStockDelta('');
      fetchProducts();
    } catch (err: any) {
      toast.error(err.message || 'Adjustment failed');
    }
  };

  const openCategoryModal = async () => {
    setIsCatOpen(true);
    try {
      const res = await apiClient.get('/categories');
      setCategories(Array.isArray(res.data) ? res.data : []);
    } catch {
      setCategories([]);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      await apiClient.post('/categories', { name: newCategoryName.trim() });
      setNewCategoryName('');
      const res = await apiClient.get('/categories');
      setCategories(Array.isArray(res.data) ? res.data : []);
      toast.success('Category added');
    } catch (err: any) {
      toast.error(err.message || 'Could not add category');
    }
  };

  const handleDeleteCategory = async (categoryId: string) => {
    try {
      await apiClient.delete(`/categories/${categoryId}`);
      setCategories((prev) => prev.filter((c) => c.id !== categoryId));
      toast.success('Category deleted');
      fetchProducts();
    } catch (err: any) {
      toast.error(err.message || 'Could not delete category');
    }
  };

  const handleDeleteProduct = async () => {
    if (!productToDelete) return;
    setIsDeleting(true);
    try {
      await apiClient.delete(`/products/${productToDelete.id}`);
      await db.products.delete(productToDelete.id).catch(() => {});
      toast.success(`${productToDelete.name} deleted`);
      setProductToDelete(null);
      fetchProducts();
      refreshSub();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete product');
    } finally {
      setIsDeleting(false);
    }
  };

  const isExpiringSoon = (expiryDate?: string) => {
    if (!expiryDate) return false;
    const diff = new Date(expiryDate).getTime() - Date.now();
    return diff <= 30 * 86400_000;
  };

  return (
    <div className="space-y-5 pb-10">
      <ProductFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        productToEdit={selectedProduct}
        onSuccess={() => {
          fetchProducts();
          refreshSub();
        }}
      />

      <ConfirmDialog
        isOpen={!!productToDelete}
        onClose={() => !isDeleting && setProductToDelete(null)}
        onConfirm={handleDeleteProduct}
        title="Delete Product"
        description={`Permanently delete "${productToDelete?.name || ''}" from your catalog? Past sales receipts will remain intact.`}
        confirmText="Delete Product"
        isDanger
        isLoading={isDeleting}
      />

      <Modal isOpen={isCatOpen} onClose={() => setIsCatOpen(false)} title="Product Categories" maxWidth="sm">
        <div className="space-y-4">
          <form onSubmit={handleCreateCategory} className="flex gap-2">
            <Input
              placeholder="New category name (e.g. Bakery)"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              required
            />
            <Button type="submit" size="sm">Add</Button>
          </form>
          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            {categories.length === 0 ? (
              <p className="text-xs text-zinc-500 text-center py-4">No categories yet.</p>
            ) : (
              categories.map((c: any) => (
                <div key={c.id} className="flex items-center justify-between px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 text-sm text-zinc-800">
                  <span className="font-medium">{c.name}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(c.id)}
                    className="text-zinc-400 hover:text-rose-600 p-1 rounded cursor-pointer transition-colors"
                    title={`Delete ${c.name}`}
                    aria-label={`Delete ${c.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>

      <Modal isOpen={!!stockProduct} onClose={() => setStockProduct(null)} title={`Adjust Stock: ${stockProduct?.name || ''}`} maxWidth="sm">
        <form onSubmit={handleAdjustStock} className="space-y-4">
          <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 text-xs flex justify-between">
            <span className="text-zinc-500">Current Stock</span>
            <strong className="text-zinc-900 tabular-nums">{stockProduct?.stockQuantity} {stockProduct?.unit}</strong>
          </div>
          <Input
            label="Adjustment Delta (+/-)"
            type="number"
            step="any"
            placeholder="e.g. 20 or -5"
            value={stockDelta}
            onChange={(e) => setStockDelta(e.target.value)}
            required
          />
          <Input
            label="Reason / Note"
            value={stockReason}
            onChange={(e) => setStockReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setStockProduct(null)}>Cancel</Button>
            <Button type="submit">Apply Adjustment</Button>
          </div>
        </form>
      </Modal>

      <PageHeader
        title="Products & Inventory"
        subtitle="Manage retail SKUs, barcodes, pricing, weights & expiry dates"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={openCategoryModal}>
              <Tags size={14} /> Categories
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setSelectedProduct(null);
                setIsFormOpen(true);
              }}
            >
              <Plus size={15} /> Add Product
            </Button>
          </div>
        }
      />

      {stockValue && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <StatCard label="Total SKUs" value={stockValue.totalProducts} sublabel="Active catalog items" icon={<Package size={18} />} tone="navy" />
          <StatCard label="Retail Stock Value" value={formatLKR(stockValue.totalRetailValue)} sublabel={`Cost: ${formatLKR(stockValue.totalCostValue)}`} icon={<TrendingUp size={18} />} tone="emerald" />
          <StatCard label="Low / Out of Stock" value={`${stockValue.lowStockCount} / ${stockValue.outOfStockCount}`} sublabel="Low / Zero inventory" icon={<AlertTriangle size={18} />} tone="rose" />
          <StatCard label="Expiring (30d)" value={stockValue.expiringSoonCount} sublabel="Requires rotation" icon={<Clock size={18} />} tone="amber" />
        </div>
      )}

      <div className="bg-white p-3.5 rounded-lg border border-zinc-200 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="md:col-span-2">
          <Input placeholder="Search product, barcode, or SKU..." leftIcon={<Search size={16} />} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          options={[
            { value: '', label: 'All Statuses' },
            { value: 'ACTIVE', label: 'Active Only' },
            { value: 'INACTIVE', label: 'Inactive Only' },
          ]}
        />
        <Select
          value={expiryFilter}
          onChange={(e) => setExpiryFilter(e.target.value)}
          options={[
            { value: '', label: 'All Expiry Dates' },
            { value: 'EXPIRING', label: 'Expiring Within 30 Days' },
            { value: 'EXPIRED', label: 'Already Expired' },
          ]}
        />
      </div>

      {isLoading ? (
        <LoadingState text="Loading inventory catalog..." />
      ) : products.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No products match filters"
          description="Add a new retail product or clear your search filters."
          actionLabel="Add Product"
          onAction={() => {
            setSelectedProduct(null);
            setIsFormOpen(true);
          }}
        />
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Barcode / SKU</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="text-right">Stock</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((p) => {
                const qty = Number(p.stockQuantity || 0);
                const threshold = Number(p.lowStockThreshold || 5);
                return (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div className="font-bold text-slate-900">{p.name}</div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400">
                        {p.company && <span>{p.company}</span>}
                        {p.expiryDate && (
                          <span className={isExpiringSoon(p.expiryDate) ? 'text-amber-700 font-bold' : ''}>
                            • Exp: {new Date(p.expiryDate).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-slate-600">{p.barcode || p.sku || '—'}</TableCell>
                    <TableCell className="text-xs font-semibold text-slate-600">{p.category?.name || 'General'}</TableCell>
                    <TableCell className="text-right font-black tabular-nums">{formatLKR(p.sellingPrice)}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant={qty <= 0 ? 'danger' : qty <= threshold ? 'warning' : 'success'}>
                        {qty} {p.unit}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={p.status === 'ACTIVE' ? 'success' : 'default'}>{p.status}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button variant="ghost" size="xs" title="Adjust Stock" onClick={() => { setStockProduct(p); setStockDelta(''); }}>
                          <ArrowLeftRight size={14} />
                        </Button>
                        <Button variant="ghost" size="xs" title="Edit Product" onClick={() => { setSelectedProduct(p); setIsFormOpen(true); }}>
                          <Edit size={14} />
                        </Button>
                        <Button variant="ghost" size="xs" title="Toggle Active" onClick={() => toggleStatus(p.id, p.status)}>
                          {p.status === 'ACTIVE' ? <PowerOff size={14} className="text-amber-600" /> : <Power size={14} className="text-emerald-600" />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          title="Delete Product"
                          aria-label={`Delete ${p.name}`}
                          onClick={() => setProductToDelete(p)}
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {totalPages > 1 && (
            <div className="flex justify-end items-center gap-2">
              <Button variant="secondary" size="xs" disabled={page <= 1} onClick={() => setPage((v) => v - 1)}>Prev</Button>
              <span className="text-xs font-bold text-slate-600">Page {page} / {totalPages}</span>
              <Button variant="secondary" size="xs" disabled={page >= totalPages} onClick={() => setPage((v) => v + 1)}>Next</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
