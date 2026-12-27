import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

// AgroSadhan - Test helper to reset rate_limit_hits outside production
async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'AgroSadhan: refusing to clear rate_limit_hits when NODE_ENV is production.',
    );
  }

  const prisma = new PrismaClient();
  try {
    const deleted = await prisma.rateLimitHit.deleteMany({});
    console.log(`Cleared ${deleted.count} rate_limit_hits row(s).`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Failed to clear rate_limit_hits:', err);
  process.exit(1);
});
