import 'dotenv/config';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config({ path: '.env.local' });

const prisma = new PrismaClient();

const PLANS = [
  {
    code: 'FREE',
    name: 'Free Starter',
    description: 'Core supermarket POS counter, weighted items, thermal printing & WhatsApp receipts for small shops.',
    price: 0,
    currency: 'LKR',
    billingDays: null,
    productLimit: 250,
  },
  {
    code: 'BASIC',
    name: 'Retail Basic',
    description: 'For growing mini-marts needing up to 1,500 SKUs, expiry alerts, loyalty points & 3 staff accounts.',
    price: 1950,
    currency: 'LKR',
    billingDays: 30,
    productLimit: 1500,
  },
  {
    code: 'PRO',
    name: 'Supermarket Pro',
    description: 'Full supermarket operations with up to 10,000 SKUs, supplier GRN purchases, profit analytics & 15 staff.',
    price: 3900,
    currency: 'LKR',
    billingDays: 30,
    productLimit: 10000,
  },
  {
    code: 'ENTERPRISE',
    name: 'Enterprise Chain',
    description: 'High-volume supermarkets with 100,000 SKUs, unlimited cashiers, shift audits & priority cloud SLA.',
    price: 8500,
    currency: 'LKR',
    billingDays: 30,
    productLimit: 100000,
  },
];

async function main() {
  for (const plan of PLANS) {
    await prisma.plan.upsert({
      where: { code: plan.code },
      update: {
        name: plan.name,
        description: plan.description,
        price: plan.price,
        currency: plan.currency,
        billingDays: plan.billingDays,
        productLimit: plan.productLimit,
        isActive: true,
      },
      create: {
        code: plan.code,
        name: plan.name,
        description: plan.description,
        price: plan.price,
        currency: plan.currency,
        billingDays: plan.billingDays,
        productLimit: plan.productLimit,
        isActive: true,
      },
    });
  }

  console.log('4 subscription plans (FREE, BASIC, PRO, ENTERPRISE) seeded to Neon PostgreSQL.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
