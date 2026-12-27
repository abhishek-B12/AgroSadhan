import { execFileSync } from 'node:child_process';
import path from 'node:path';

const REPO_ROOT = path.resolve(__dirname, '../..');

export function runPrismaScript(scriptBody: string): string {
  const script = `
    require('dotenv/config');
    const fs = require('node:fs');
    const path = require('node:path');
    const { PrismaClient } = require('@prisma/client');
    (async () => {
      const p = new PrismaClient();
      try {
        ${scriptBody}
      } finally {
        await p.$disconnect();
      }
    })();
  `;
  return execFileSync('node', ['-e', script], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: { ...process.env, DOTENV_CONFIG_QUIET: 'true' },
  }).trim();
}

export function cleanOrphanStorageFiles(): void {
  runPrismaScript(`
    const [docs, prods] = await Promise.all([
      p.userDocument.findMany({ select: { storedName: true } }),
      p.product.findMany({
        where: { imageUrl: { not: null } },
        select: { imageUrl: true },
      }),
    ]);
    const activeDocs = new Set(docs.map((d) => path.basename(d.storedName)));
    const activeImages = new Set(
      prods
        .map((r) => (r.imageUrl ? path.basename(r.imageUrl) : ''))
        .filter(Boolean),
    );
    const activeByFolder = {
      documents: activeDocs,
      'product-images': activeImages,
    };
    for (const folder of ['documents', 'product-images']) {
      const dir = path.resolve(process.cwd(), 'storage', folder);
      if (!fs.existsSync(dir)) continue;
      const keep = activeByFolder[folder];
      for (const file of fs.readdirSync(dir)) {
        if (file !== '.gitkeep' && !keep.has(file)) {
          fs.unlinkSync(path.join(dir, file));
        }
      }
    }
  `);
}
