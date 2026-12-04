import 'dotenv/config';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config({ path: '.env.local' });

const prisma = new PrismaClient();

async function main() {
  await prisma.plan.upsert({
    where: { code: 'FREE' },
    update: {
      name: 'Starter Free',
      description: 'Core supermarket POS billing, up to 250 active SKUs & WhatsApp receipts.',
      productLimit: 250,
      price: 0,
    },
    create: {
      code: 'FREE',
      name: 'Starter Free',
      description: 'Core supermarket POS billing, up to 250 active SKUs & WhatsApp receipts.',
      price: 0,
      currency: 'LKR',
      billingDays: null,
      productLimit: 250,
      isActive: true,
    },
  });

  await prisma.plan.upsert({
    where: { code: 'PRO' },
    update: {
      name: 'Retail Pro',
      description: 'Up to 10,000 SKUs, multi-staff permissions, expiry alerts & full analytics.',
      productLimit: 10000,
      price: 3500,
    },
    create: {
      code: 'PRO',
      name: 'Retail Pro',
      description: 'Up to 10,000 SKUs, multi-staff permissions, expiry alerts & full analytics.',
      price: 3500,
      currency: 'LKR',
      billingDays: 30,
      productLimit: 10000,
      isActive: true,
    },
  });

  console.log('Subscription plans seeded to Neon PostgreSQL.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
