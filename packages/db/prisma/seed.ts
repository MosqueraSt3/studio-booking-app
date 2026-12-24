import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  // Example data: never against the published database
  if (process.env.NODE_ENV === 'production') throw new Error('The seed does not run in production.');
  const password = process.env.SEED_ADMIN_PASSWORD ?? '';
  if (password.length < 12) throw new Error('Set SEED_ADMIN_PASSWORD (12 characters or more).');

  console.log('Seeding database...');

  // Admin user
  const passwordHash = await bcrypt.hash(password, 12);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@lashesstudio.com' },
    update: {},
    create: {
      email: 'admin@lashesstudio.com',
      fullName: 'Natalia Vasquez',
      passwordHash,
      role: UserRole.ADMIN,
    },
  });

  const staff = await prisma.staff.upsert({
    where: { userId: admin.id },
    update: {},
    create: {
      userId: admin.id,
      bio: 'Artista certificada en extensiones de pestañas con más de 5 años de experiencia.',
      isActive: true,
      displayOrder: 0,
    },
  });

  // Service categories
  const classic = await prisma.serviceCategory.upsert({
    where: { slug: 'classic' },
    update: {},
    create: { name: 'Classic', slug: 'classic', displayOrder: 0 },
  });

  const volume = await prisma.serviceCategory.upsert({
    where: { slug: 'volume' },
    update: {},
    create: { name: 'Volume', slug: 'volume', displayOrder: 1 },
  });

  const hybrid = await prisma.serviceCategory.upsert({
    where: { slug: 'hybrid' },
    update: {},
    create: { name: 'Hybrid', slug: 'hybrid', displayOrder: 2 },
  });

  // Services (prices in COP)
  const SERVICE_IDS = {
    classicFullSet: '550e8400-e29b-41d4-a716-446655440001',
    classicRefill:  '550e8400-e29b-41d4-a716-446655440002',
    volumeFullSet:  '550e8400-e29b-41d4-a716-446655440003',
    volumeRefill:   '550e8400-e29b-41d4-a716-446655440004',
    hybridFullSet:  '550e8400-e29b-41d4-a716-446655440005',
    hybridRefill:   '550e8400-e29b-41d4-a716-446655440006',
  };

  const services = await Promise.all([
    prisma.service.upsert({
      where: { id: SERVICE_IDS.classicFullSet },
      update: {},
      create: {
        id: SERVICE_IDS.classicFullSet,
        categoryId: classic.id,
        name: 'Classic Full Set',
        description: 'Juego completo de pestañas clásicas, pelo a pelo.',
        durationMinutes: 120,
        price: 120000,
        retouchIntervalDays: 21,
        isActive: true,
      },
    }),
    prisma.service.upsert({
      where: { id: SERVICE_IDS.classicRefill },
      update: {},
      create: {
        id: SERVICE_IDS.classicRefill,
        categoryId: classic.id,
        name: 'Classic Refill',
        description: 'Relleno de pestañas clásicas (máx. 3 semanas).',
        durationMinutes: 60,
        price: 65000,
        retouchIntervalDays: 21,
        isActive: true,
      },
    }),
    prisma.service.upsert({
      where: { id: SERVICE_IDS.volumeFullSet },
      update: {},
      create: {
        id: SERVICE_IDS.volumeFullSet,
        categoryId: volume.id,
        name: 'Volume Full Set',
        description: 'Juego completo efecto volumen con abanicos 2D-6D.',
        durationMinutes: 150,
        price: 180000,
        retouchIntervalDays: 21,
        isActive: true,
      },
    }),
    prisma.service.upsert({
      where: { id: SERVICE_IDS.volumeRefill },
      update: {},
      create: {
        id: SERVICE_IDS.volumeRefill,
        categoryId: volume.id,
        name: 'Volume Refill',
        description: 'Relleno de volumen (máx. 3 semanas).',
        durationMinutes: 90,
        price: 90000,
        retouchIntervalDays: 21,
        isActive: true,
      },
    }),
    prisma.service.upsert({
      where: { id: SERVICE_IDS.hybridFullSet },
      update: {},
      create: {
        id: SERVICE_IDS.hybridFullSet,
        categoryId: hybrid.id,
        name: 'Hybrid Full Set',
        description: 'Combinación de clásico y volumen para un look natural pero dramático.',
        durationMinutes: 135,
        price: 150000,
        retouchIntervalDays: 21,
        isActive: true,
      },
    }),
    prisma.service.upsert({
      where: { id: SERVICE_IDS.hybridRefill },
      update: {},
      create: {
        id: SERVICE_IDS.hybridRefill,
        categoryId: hybrid.id,
        name: 'Hybrid Refill',
        description: 'Relleno híbrido (máx. 3 semanas).',
        durationMinutes: 75,
        price: 80000,
        retouchIntervalDays: 21,
        isActive: true,
      },
    }),
  ]);

  // Link all services to the staff member
  for (const service of services) {
    await prisma.staffService.upsert({
      where: { staffId_serviceId: { staffId: staff.id, serviceId: service.id } },
      update: {},
      create: { staffId: staff.id, serviceId: service.id },
    });
  }

  // Availability slots: next 14 days, Mon–Sat, 9:00–18:00 in 60-min blocks
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const timeSlots: Array<{ start: string; end: string }> = [];
  for (let hour = 9; hour < 18; hour++) {
    timeSlots.push({
      start: `${String(hour).padStart(2, '0')}:00`,
      end: `${String(hour + 1).padStart(2, '0')}:00`,
    });
  }

  for (let dayOffset = 0; dayOffset < 14; dayOffset++) {
    const date = new Date(today);
    date.setDate(today.getDate() + dayOffset);
    const dayOfWeek = date.getDay(); // 0=Sun, 6=Sat

    if (dayOfWeek === 0) continue; // skip Sundays

    for (const slot of timeSlots) {
      const existingSlot = await prisma.availabilitySlot.findFirst({
        where: {
          staffId: staff.id,
          slotDate: date,
          startTime: slot.start,
        },
      });

      if (!existingSlot) {
        await prisma.availabilitySlot.create({
          data: {
            staffId: staff.id,
            slotDate: date,
            startTime: slot.start,
            endTime: slot.end,
          },
        });
      }
    }
  }

  console.log('Seed complete.');
  console.log(`Admin: admin@lashesstudio.com, with the password in SEED_ADMIN_PASSWORD`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
