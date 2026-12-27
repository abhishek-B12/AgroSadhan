import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

// AgroSadhan - Sync remainingQuota = totalQuota for unreferenced Bharatpur Municipal Paddy schemes
async function main() {
  const prisma = new PrismaClient();
  try {
    const changed = await prisma.$executeRaw`
      UPDATE subsidy_schemes s
      SET s.remainingQuota = s.totalQuota
      WHERE s.title LIKE 'Bharatpur Municipal Paddy%'
        AND s.remainingQuota <> s.totalQuota
        AND NOT EXISTS (
          SELECT 1
          FROM subsidy_applications a
          WHERE a.schemeId = s.id
            AND a.status IN ('PENDING', 'APPROVED')
        )
    `;
    console.log(`Updated rows: ${changed}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Failed to update paddy scheme quota:', err);
  process.exit(1);
});
