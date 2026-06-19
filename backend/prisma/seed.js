const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Clean existing data
  await prisma.transaction.deleteMany({});
  await prisma.claim.deleteMany({});
  await prisma.invoice.deleteMany({});
  await prisma.policy.deleteMany({});
  await prisma.wallet.deleteMany({});
  await prisma.user.deleteMany({});

  const passwordHash = await bcrypt.hash('password123', 10);

  // 1. Create Patient
  const patient = await prisma.user.create({
    data: {
      name: 'John Doe (Patient)',
      email: 'patient@gmail.com',
      password: passwordHash,
      role: 'PATIENT',
      walletAddress: '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC',
      wallet: {
        create: { balance: 100.0 }
      }
    }
  });

  // 2. Create Hospital
  const hospital = await prisma.user.create({
    data: {
      name: 'City General Hospital',
      email: 'hospital@gmail.com',
      password: passwordHash,
      role: 'HOSPITAL',
      walletAddress: '0x90F79bf6EB2c4f870365E785982E1f101E93b906',
      wallet: {
        create: { balance: 500.0 }
      }
    }
  });

  // 3. Create Insurance Company
  const insurance = await prisma.user.create({
    data: {
      name: 'MediMutual Insurance Inc.',
      email: 'insurance@gmail.com',
      password: passwordHash,
      role: 'INSURANCE',
      walletAddress: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
      wallet: {
        create: { balance: 1000.0 }
      }
    }
  });

  console.log('Seed completed successfully!');
  console.log('Accounts created:');
  console.log('- Patient: patient@gmail.com / password123');
  console.log('- Hospital: hospital@gmail.com / password123');
  console.log('- Insurance: insurance@gmail.com / password123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
