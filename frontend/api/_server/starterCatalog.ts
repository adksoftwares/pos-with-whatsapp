import { prisma } from './prisma';

export async function seedStarterSupermarketCatalog(businessId: string, userId: string) {
  const categoriesData = [
    { businessId, name: 'Beverages', description: 'Soft drinks, tea & coffee' },
    { businessId, name: 'Dairy & Chilled', description: 'Milk powder, fresh milk & butter' },
    { businessId, name: 'Snacks & Bakery', description: 'Biscuits, noodles & snacks' },
    { businessId, name: 'Fresh Produce', description: 'Vegetables & fruits (kg)' },
    { businessId, name: 'Staples & Grains', description: 'Rice, dhal & flour (kg)' },
    { businessId, name: 'Household', description: 'Cleaning & daily care' },
  ];

  await prisma.category.createMany({ data: categoriesData });
  const createdCats = await prisma.category.findMany({ where: { businessId } });
  const catMap = new Map<string, string>(createdCats.map((c) => [c.name, c.id]));

  const daysFromNow = (d: number) => new Date(Date.now() + d * 86400_000);

  const products = [
    { name: 'Elephant House Ginger Beer 400ml', sku: 'EHB-400', barcode: '4791001001015', category: 'Beverages', company: 'Ceylon Cold Stores', unit: 'Bottle', sellingPrice: 220, costPrice: 175, stockQuantity: 85, lowStockThreshold: 12, expiryDate: daysFromNow(180) },
    { name: 'Munchee Chocolate Marie 200g', sku: 'MCM-200', barcode: '4791002002022', category: 'Snacks & Bakery', company: 'CBL Foods', unit: 'Packet', sellingPrice: 180, costPrice: 140, stockQuantity: 140, lowStockThreshold: 15, expiryDate: daysFromNow(210) },
    { name: 'Anchor Full Cream Milk Powder 400g', sku: 'ANC-400', barcode: '4791003003039', category: 'Dairy & Chilled', company: 'Fonterra Lanka', unit: 'Box', sellingPrice: 1150, costPrice: 980, stockQuantity: 45, lowStockThreshold: 10, expiryDate: daysFromNow(240) },
    { name: 'Dilmah Premium Ceylon Tea 100g', sku: 'DIL-100', barcode: '4791004004046', category: 'Beverages', company: 'Dilmah', unit: 'Box', sellingPrice: 450, costPrice: 360, stockQuantity: 60, lowStockThreshold: 10, expiryDate: daysFromNow(300) },
    { name: 'Sunlight Lemon Fresh Soap 100g', sku: 'SUN-100', barcode: '4791005005053', category: 'Household', company: 'Unilever', unit: 'Bar', sellingPrice: 160, costPrice: 125, stockQuantity: 120, lowStockThreshold: 20, expiryDate: null },
    { name: 'Highland Salted Butter 200g', sku: 'HIG-200', barcode: '4791006006060', category: 'Dairy & Chilled', company: 'Milco', unit: 'Tub', sellingPrice: 720, costPrice: 610, stockQuantity: 35, lowStockThreshold: 8, expiryDate: daysFromNow(14) },
    { name: 'Red Samba Rice Premium', sku: 'RCE-SAMBA', barcode: '4791007007077', category: 'Staples & Grains', company: 'Araliya Rice', unit: 'kg', sellingPrice: 260, costPrice: 215, stockQuantity: 185, lowStockThreshold: 25, expiryDate: null },
    { name: 'Nuwara Eliya Fresh Carrots', sku: 'VEG-CAR', barcode: '4791008008084', category: 'Fresh Produce', company: 'Farm Direct', unit: 'kg', sellingPrice: 480, costPrice: 360, stockQuantity: 42, lowStockThreshold: 10, expiryDate: daysFromNow(5) },
    { name: 'Prima KottuMee Spicy Noodles 80g', sku: 'PKM-080', barcode: '4791009009091', category: 'Snacks & Bakery', company: 'Prima Ceylon', unit: 'Packet', sellingPrice: 140, costPrice: 112, stockQuantity: 210, lowStockThreshold: 25, expiryDate: daysFromNow(150) },
    { name: 'Kotmale Fresh Milk 1L', sku: 'KOT-1000', barcode: '4791010010107', category: 'Dairy & Chilled', company: 'Kotmale', unit: 'Carton', sellingPrice: 520, costPrice: 430, stockQuantity: 4, lowStockThreshold: 10, expiryDate: daysFromNow(10) },
  ];

  await prisma.product.createMany({
    data: products.map((p) => ({
      businessId,
      categoryId: catMap.get(p.category) || null,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      company: p.company,
      unit: p.unit,
      sellingPrice: p.sellingPrice,
      costPrice: p.costPrice,
      stockQuantity: p.stockQuantity,
      lowStockThreshold: p.lowStockThreshold,
      expiryDate: p.expiryDate,
      status: 'ACTIVE',
    })),
  });

  const createdProducts = await prisma.product.findMany({
    where: { businessId },
    select: { id: true, stockQuantity: true },
  });

  await prisma.inventoryTransaction.createMany({
    data: createdProducts.map((prod) => ({
      businessId,
      productId: prod.id,
      type: 'OPENING',
      quantity: prod.stockQuantity,
      referenceType: 'ONBOARDING',
      referenceId: prod.id,
      note: 'Starter catalog opening stock',
      createdById: userId,
    })),
  });
}
