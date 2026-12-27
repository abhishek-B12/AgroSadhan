import { execFileSync } from 'node:child_process';
import { createVerifyContext } from './context';
import { runAuthCore } from './01-auth-core';
import { runScopeAndHardeningA } from './02-scope-and-hardening-a';
import { runScopeAndHardeningB } from './02-scope-and-hardening-b';
import { runScopeAndHardeningC } from './02-scope-and-hardening-c';
import { runDocumentsAndCleanupA } from './03-documents-and-cleanup-a';
import { runDocumentsAndCleanupB } from './03-documents-and-cleanup-b';
import { runValidationAndInvitesA } from './04-validation-and-invites-a';
import { runValidationAndInvitesB } from './04-validation-and-invites-b';
import { runValidationAndInvitesC } from './04-validation-and-invites-c';
import { runCatalogAndSubsidiesA } from './05-catalog-and-subsidies-a';
import { runCatalogAndSubsidiesB } from './05-catalog-and-subsidies-b';
import { runNotificationsAndDemoA } from './06-notifications-and-demo-a';
import { runNotificationsAndDemoC } from './06-notifications-and-demo-c';
import { runNotificationsAndDemoD } from './06-notifications-and-demo-d';

async function main() {
  console.log('🧪 Starting AgroSadhan NestJS Verification Suite...\n');
  const ctx = await createVerifyContext();
  let legacyPassed = 0;
  let legacyFailed = 0;
  try {
    await runAuthCore(ctx);
    await runScopeAndHardeningA(ctx);
    await runScopeAndHardeningB(ctx);
    await runScopeAndHardeningC(ctx);
    await runDocumentsAndCleanupA(ctx);
    await runDocumentsAndCleanupB(ctx);
    await runValidationAndInvitesA(ctx);
    await runValidationAndInvitesB(ctx);
    await runValidationAndInvitesC(ctx);
    await runCatalogAndSubsidiesA(ctx);
    await runCatalogAndSubsidiesB(ctx);
    await runNotificationsAndDemoA(ctx);
    await runNotificationsAndDemoC(ctx);
    await runNotificationsAndDemoD(ctx);

    const counts = ctx.getCounts();
    legacyPassed = counts.passed;
    legacyFailed = counts.failed;
    console.log('\n========================================');
    console.log('Legacy Summary: ' + legacyPassed + ' Passed, ' + legacyFailed + ' Failed');
    console.log('========================================\n');
  } catch (error) {
    console.error('❌ Unexpected error during test suite:', error);
    process.exit(1);
  } finally {
    await ctx.cleanup();
  }

  console.log('🧪 Starting API-5 Verification Suite...\n');
  let api5Passed = 0;
  let api5Failed = 0;
  try {
    const out = execFileSync('npx', ['ts-node', 'scripts/verify-api5.ts'], {
      encoding: 'utf8',
      env: process.env,
    });
    process.stdout.write(out);
    const m = out.match(/ALL (\d+)\/(\d+) API-5 CHECK GROUPS PASSED!/);
    if (m) {
      api5Passed = Number(m[1]);
      api5Failed = Number(m[2]) - api5Passed;
    } else {
      throw new Error('Could not parse verify-api5 summary line');
    }
  } catch (error: any) {
    if (error?.stdout) process.stdout.write(String(error.stdout));
    if (error?.stderr) process.stderr.write(String(error.stderr));
    api5Failed = 1;
  }

  const grandPassed = legacyPassed + api5Passed;
  const grandFailed = legacyFailed + api5Failed;
  console.log('\n========================================');
  console.log('Grand Total: ' + grandPassed + ' Passed, ' + grandFailed + ' Failed');
  console.log('  (Legacy modules: ' + legacyPassed + ' passed, ' + legacyFailed + ' failed; API-5 groups: ' + api5Passed + ' passed, ' + api5Failed + ' failed)');
  console.log('========================================\n');
  if (grandFailed > 0) {
    process.exit(1);
  }
}

main();
