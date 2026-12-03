export interface Category {
  id: string;
  name: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  sellingPrice: number;
  costPrice?: number | null;
  stockQuantity: number;
  lowStockThreshold?: number;
  unit: string;
  status: string;
  company?: string | null;
  categoryId?: string | null;
  category?: { id: string; name: string } | null;
  expiryDate?: string | null;
}

export interface CartItem extends Product {
  cartItemId: string;
  quantity: number;
  lineDiscount: number;
  lineDiscountPercent: number;
  lineSubtotal: number;
}

export interface Customer {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  loyaltyPoints?: number;
  totalSpent?: number;
}

export interface HeldBill {
  id: string;
  billNumber: string;
  heldAt: string;
  cashierName: string;
  customerId?: string | null;
  customerName?: string | null;
  items: CartItem[];
  subtotal: number;
  discount: number;
  discountMode: 'AMOUNT' | 'PERCENT';
  total: number;
  totalItems: number;
}
