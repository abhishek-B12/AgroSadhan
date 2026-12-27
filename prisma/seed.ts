import { PrismaClient, Role, VerificationStatus, StandardUnit, SchemeStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting AgroSadhan database seed...');

  // 1. Administrative Hierarchy (3NF)
  console.log('Seeding Provinces, Districts, Municipalities, and Wards...');
  
  const bagmati = await prisma.province.upsert({
    where: { code: 'BAGMATI' },
    update: {},
    create: {
      name: 'Bagmati Province',
      code: 'BAGMATI',
    },
  });

  const gandaki = await prisma.province.upsert({
    where: { code: 'GANDAKI' },
    update: {},
    create: {
      name: 'Gandaki Province',
      code: 'GANDAKI',
    },
  });

  // Districts
  const chitwan = await prisma.district.upsert({
    where: { name_provinceId: { name: 'Chitwan', provinceId: bagmati.id } },
    update: {},
    create: {
      name: 'Chitwan',
      code: 'CHITWAN',
      provinceId: bagmati.id,
    },
  });

  const kathmandu = await prisma.district.upsert({
    where: { name_provinceId: { name: 'Kathmandu', provinceId: bagmati.id } },
    update: {},
    create: {
      name: 'Kathmandu',
      code: 'KATHMANDU',
      provinceId: bagmati.id,
    },
  });

  const kaski = await prisma.district.upsert({
    where: { name_provinceId: { name: 'Kaski', provinceId: gandaki.id } },
    update: {},
    create: {
      name: 'Kaski',
      code: 'KASKI',
      provinceId: gandaki.id,
    },
  });

  // Municipalities
  const bharatpur = await prisma.municipality.upsert({
    where: { code: 'BMC-01' },
    update: {},
    create: {
      name: 'Bharatpur Metropolitan City',
      code: 'BMC-01',
      districtId: chitwan.id,
    },
  });

  const ktmMunicipality = await prisma.municipality.upsert({
    where: { code: 'KMC-01' },
    update: {},
    create: {
      name: 'Kathmandu Metropolitan City',
      code: 'KMC-01',
      districtId: kathmandu.id,
    },
  });

  const pokhara = await prisma.municipality.upsert({
    where: { code: 'PMC-01' },
    update: {},
    create: {
      name: 'Pokhara Metropolitan City',
      code: 'PMC-01',
      districtId: kaski.id,
    },
  });

  // Wards for Bharatpur (1 to 10)
  const bharatpurWards: Record<number, number> = {};
  for (let w = 1; w <= 10; w++) {
    const ward = await prisma.ward.upsert({
      where: { wardNumber_municipalityId: { wardNumber: w, municipalityId: bharatpur.id } },
      update: {},
      create: {
        wardNumber: w,
        municipalityId: bharatpur.id,
      },
    });
    bharatpurWards[w] = ward.id;
  }

  // Wards for Kathmandu (1 to 5)
  const ktmWards: Record<number, number> = {};
  for (let w = 1; w <= 5; w++) {
    const ward = await prisma.ward.upsert({
      where: { wardNumber_municipalityId: { wardNumber: w, municipalityId: ktmMunicipality.id } },
      update: {},
      create: {
        wardNumber: w,
        municipalityId: ktmMunicipality.id,
      },
    });
    ktmWards[w] = ward.id;
  }

  // 2. Standard Measurement Units
  console.log('Seeding Standard Measurement Units...');
  const unitKg = await prisma.measurementUnit.upsert({
    where: { code: StandardUnit.KG },
    update: {},
    create: { code: StandardUnit.KG, name: 'Kilogram', symbol: 'kg' },
  });

  const unitQuintal = await prisma.measurementUnit.upsert({
    where: { code: StandardUnit.QUINTAL },
    update: {},
    create: { code: StandardUnit.QUINTAL, name: 'Quintal (100 kg)', symbol: 'qtl' },
  });

  const unitLiter = await prisma.measurementUnit.upsert({
    where: { code: StandardUnit.LITER },
    update: {},
    create: { code: StandardUnit.LITER, name: 'Liter', symbol: 'L' },
  });

  const unitBag = await prisma.measurementUnit.upsert({
    where: { code: StandardUnit.BAG },
    update: {},
    create: { code: StandardUnit.BAG, name: 'Bag (50 kg)', symbol: 'bag' },
  });

  const unitPiece = await prisma.measurementUnit.upsert({
    where: { code: StandardUnit.PIECE },
    update: {},
    create: { code: StandardUnit.PIECE, name: 'Piece / Unit', symbol: 'pc' },
  });

  // 3. Categories (Seeds, Fertilizers, Machinery, Hand Tools)
  console.log('Seeding Categories...');
  const catSeeds = await prisma.category.upsert({
    where: { slug: 'seeds' },
    update: {},
    create: {
      name: 'Certified Seeds & Seedlings',
      slug: 'seeds',
      description: 'High-yielding paddy, maize, wheat, and seasonal vegetable seeds',
    },
  });

  const catFertilizers = await prisma.category.upsert({
    where: { slug: 'fertilizers' },
    update: {},
    create: {
      name: 'Organic & Chemical Fertilizers',
      slug: 'fertilizers',
      description: 'Vermicompost, bio-fertilizers, DAP, Urea, and micronutrients',
    },
  });

  const catMachinery = await prisma.category.upsert({
    where: { slug: 'machinery' },
    update: {},
    create: {
      name: 'Agricultural Machinery',
      slug: 'machinery',
      description: 'Power tillers, mini tractors, harvesters, solar pumps, and threshers',
    },
  });

  const catHandTools = await prisma.category.upsert({
    where: { slug: 'hand-tools' },
    update: {},
    create: {
      name: 'Hand Tools & Farm Equipment',
      slug: 'hand-tools',
      description: 'Battery knapsack sprayers, sickles, spades, pruning shears, and nets',
    },
  });

  // 4. Demo Users
  console.log('Seeding Demo Users with Hashed Passwords...');
  const defaultPassword = await bcrypt.hash('password123', 10);
  const resetDemo = process.env.SEED_RESET_DEMO === '1';
  const demoResetUpdate = (role: Role) =>
    resetDemo
      ? {
          password: defaultPassword,
          role,
          verificationStatus: VerificationStatus.VERIFIED,
          isVerified: true,
        }
      : {};

  // Admin
  const admin = await prisma.user.upsert({
    where: { email: 'admin@agrosadhan.gov.np' },
    update: demoResetUpdate(Role.ADMIN),
    create: {
      name: 'Central Administrator',
      email: 'admin@agrosadhan.gov.np',
      phone: '9800000001',
      password: defaultPassword,
      role: Role.ADMIN,
      verificationStatus: VerificationStatus.VERIFIED,
      isVerified: true,
      wardId: bharatpurWards[10],
    },
  });

  // Officer (Bharatpur Ward 10)
  const officer = await prisma.user.upsert({
    where: { email: 'officer@agrosadhan.gov.np' },
    update: demoResetUpdate(Role.OFFICER),
    create: {
      name: 'Er. Rajesh Sharma',
      email: 'officer@agrosadhan.gov.np',
      phone: '9855012345',
      password: defaultPassword,
      role: Role.OFFICER,
      officerPost: 'Senior Agricultural Extension Officer',
      verificationStatus: VerificationStatus.VERIFIED,
      isVerified: true,
      citizenshipNumber: 'GOVT-EMP-40892',
      wardId: bharatpurWards[10],
    },
  });

  // Vendor (Bharatpur Ward 1)
  const vendorUser = await prisma.user.upsert({
    where: { email: 'vendor@agrosadhan.com' },
    update: demoResetUpdate(Role.VENDOR),
    create: {
      name: 'Suresh Adhikari',
      email: 'vendor@agrosadhan.com',
      phone: '9845011223',
      password: defaultPassword,
      role: Role.VENDOR,
      verificationStatus: VerificationStatus.VERIFIED,
      isVerified: true,
      wardId: bharatpurWards[1],
    },
  });

  const vendorProfile = await prisma.vendorProfile.upsert({
    where: { userId: vendorUser.id },
    update: {},
    create: {
      userId: vendorUser.id,
      businessName: 'Chitwan AgroSadhan Utility Suppliers',
      panNumber: '601234567',
      shopAddress: 'Bharatpur-1, Narayangarh, Chitwan',
      description: 'Premier supplier of quality farm inputs, certified seeds, machinery, and organic fertilizers.',
    },
  });

  // Farmer 1 (Bharatpur Ward 2)
  const farmerBharatpur = await prisma.user.upsert({
    where: { email: 'farmer@agrosadhan.com' },
    update: demoResetUpdate(Role.FARMER),
    create: {
      name: 'Ram Bahadur Thapa',
      email: 'farmer@agrosadhan.com',
      phone: '9812345678',
      password: defaultPassword,
      role: Role.FARMER,
      verificationStatus: VerificationStatus.VERIFIED,
      isVerified: true,
      citizenshipNumber: '27-01-75-01234',
      wardId: bharatpurWards[2],
    },
  });

  // Farmer 2 (Kathmandu Ward 1)
  const farmerKtm = await prisma.user.upsert({
    where: { email: 'farmer.ktm@agrosadhan.com' },
    update: demoResetUpdate(Role.FARMER),
    create: {
      name: 'Bishnu Prasad Pokhrel',
      email: 'farmer.ktm@agrosadhan.com',
      phone: '9822345678',
      password: defaultPassword,
      role: Role.FARMER,
      verificationStatus: VerificationStatus.VERIFIED,
      isVerified: true,
      citizenshipNumber: '28-02-76-04321',
      wardId: ktmWards[1],
    },
  });

  // 5. Commercial Products (Strictly linked to Vendor Profile)
  console.log('Seeding Commercial Marketplace Products...');
  const seedProducts = [
    {
      vendorProfileId: vendorProfile.id,
      categoryId: catSeeds.id,
      unitId: unitBag.id,
      title: 'Certified Subarna-1 Hybrid Paddy Seeds (50kg)',
      description: 'Certified government-approved drought-tolerant hybrid paddy seeds with expected yield of 6.2 metric tons per hectare.',
      price: 1800.0,
      discountPercent: 5.0,
      stockQuantity: 150,
      imageUrl: null,
    },
    {
      vendorProfileId: vendorProfile.id,
      categoryId: catFertilizers.id,
      unitId: unitBag.id,
      title: 'Premium Organic Vermicompost (50kg Bag)',
      description: '100% pure organic vermicompost rich in nitrogen, phosphorus, and micronutrients for vegetable farming.',
      price: 950.0,
      discountPercent: 0.0,
      stockQuantity: 200,
      imageUrl: null,
    },
    {
      vendorProfileId: vendorProfile.id,
      categoryId: catMachinery.id,
      unitId: unitPiece.id,
      title: '7HP Diesel Power Tiller with Cultivator',
      description: 'Heavy duty 7HP diesel engine power tiller suitable for terrace farming, dry land, and wetland paddy preparation.',
      price: 85000.0,
      discountPercent: 2.5,
      stockQuantity: 12,
      imageUrl: null,
    },
    {
      vendorProfileId: vendorProfile.id,
      categoryId: catHandTools.id,
      unitId: unitPiece.id,
      title: '16L Rechargeable Knapsack Battery Sprayer',
      description: 'Dual-speed battery operated backpack sprayer with high-pressure brass nozzle and continuous 6-hour operation.',
      price: 3600.0,
      discountPercent: 0.0,
      stockQuantity: 45,
      imageUrl: null,
    },
  ];

  for (const productData of seedProducts) {
    const existingProduct = await prisma.product.findFirst({
      where: {
        vendorProfileId: productData.vendorProfileId,
        title: productData.title,
      },
    });
    if (!existingProduct) {
      await prisma.product.create({
        data: productData,
      });
    } else if (resetDemo) {
      await prisma.product.update({
        where: { id: existingProduct.id },
        data: { imageUrl: null },
      });
    }
  }

  // 6. Government Subsidy Schemes (Strictly linked to Municipality and Officer)
  console.log('Seeding Municipality Government Subsidy Schemes...');
  const nextMonth = new Date();
  nextMonth.setMonth(nextMonth.getMonth() + 3);

  const paddySchemeTitle = 'Bharatpur Municipal Paddy Seed 50% Grant Scheme 2081/82';
  let schemePaddy = await prisma.subsidyScheme.findFirst({
    where: {
      title: paddySchemeTitle,
      municipalityId: bharatpur.id,
    },
  });
  if (!schemePaddy) {
    schemePaddy = await prisma.subsidyScheme.create({
      data: {
        title: paddySchemeTitle,
        description: 'Municipal grant covering 50% of the cost for certified paddy seeds to enhance cereal production in Chitwan valley.',
        municipalityId: bharatpur.id,
        wardId: null, // Entire municipality
        categoryId: catSeeds.id,
        unitId: unitBag.id,
        subsidyPercentage: 50.0,
        maxAmount: 1000.0,
        standardPrice: 1800.0,
        totalQuota: 300,
        remainingQuota: 300,
        perFarmerLimit: 3,
        fiscalYear: '2081/82',
        deadline: nextMonth,
        status: SchemeStatus.ACTIVE,
        officerId: officer.id,
      },
    });
  }

  const tillerSchemeTitle = 'Power Tiller Farm Mechanization Grant (Ward 2 Special)';
  let schemeTiller = await prisma.subsidyScheme.findFirst({
    where: {
      title: tillerSchemeTitle,
      municipalityId: bharatpur.id,
    },
  });
  if (!schemeTiller) {
    schemeTiller = await prisma.subsidyScheme.create({
      data: {
        title: tillerSchemeTitle,
        description: 'Targeted agricultural mechanization program for smallholder farmers residing in Ward 2 of Bharatpur.',
        municipalityId: bharatpur.id,
        wardId: bharatpurWards[2], // Specific to Ward 2
        categoryId: catMachinery.id,
        unitId: unitPiece.id,
        subsidyPercentage: 60.0,
        maxAmount: 50000.0,
        standardPrice: 85000.0,
        totalQuota: 10,
        remainingQuota: 10,
        perFarmerLimit: 1,
        fiscalYear: '2081/82',
        deadline: nextMonth,
        status: SchemeStatus.ACTIVE,
        officerId: officer.id,
      },
    });
  }

  console.log('✅ AgroSadhan database seed finished successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
