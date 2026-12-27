import type { CatalogScheme } from './catalog';
import { roundMoney } from './numbers';
import type {
  ClaimReadinessResult,
  FarmerClaim,
  ReadinessCheckItem,
  UserDocument,
} from './types/farmer';
import type { SessionUser } from './types/session';

export interface ClaimEstimateSummary {
  standardPrice: number;
  grantPerUnit: number;
  farmerPayPerUnit: number;
  totalGrant: number;
  totalFarmerPay: number;
}

export function computeSchemeUnitEstimate(
  scheme: Pick<
    CatalogScheme,
    'standardPrice' | 'subsidyPercentage' | 'maxAmount'
  >,
  requestedUnits: number,
): ClaimEstimateSummary | null {
  if (scheme.standardPrice === null) {
    return null;
  }

  const safeUnits =
    Number.isInteger(requestedUnits) && requestedUnits > 0 ? requestedUnits : 1;
  const standardPrice = roundMoney(scheme.standardPrice);
  const grantPerUnit = roundMoney(
    Math.min(
      standardPrice * (scheme.subsidyPercentage / 100),
      scheme.maxAmount,
    ),
  );
  const farmerPayPerUnit = roundMoney(
    Math.max(0, standardPrice - grantPerUnit),
  );

  return {
    standardPrice,
    grantPerUnit,
    farmerPayPerUnit,
    totalGrant: roundMoney(grantPerUnit * safeUnits),
    totalFarmerPay: roundMoney(farmerPayPerUnit * safeUnits),
  };
}

/**
 * Evaluates all ten AgroSadhan claim eligibility rules for a farmer and scheme.
 */
export function evaluateClaimReadiness(input: {
  profile: SessionUser;
  scheme: CatalogScheme;
  documents: UserDocument[];
  claims: FarmerClaim[];
  nowMs?: number;
}): ClaimReadinessResult {
  const { profile, scheme, documents, claims } = input;
  const nowMs = input.nowMs ?? Date.now();

  const farmerMunicipality =
    profile.ward?.municipality ?? profile.municipality ?? null;
  const farmerMunicipalityId = farmerMunicipality?.id ?? null;
  const farmerMunicipalityName = farmerMunicipality?.name ?? '';
  const farmerWardId = profile.wardId ?? profile.ward?.id ?? null;
  const farmerWardNumber =
    profile.ward?.wardNumber ?? profile.wardNumber ?? null;

  const browseOwnMunicipalityHref = farmerMunicipalityId
    ? `/subsidies?municipalityId=${farmerMunicipalityId}`
    : '/subsidies';

  const accountVerified = profile.verificationStatus === 'VERIFIED';
  const accountReasonKey =
    profile.verificationStatus === 'REJECTED'
      ? 'accountRejected'
      : profile.verificationStatus === 'PENDING_VERIFICATION'
        ? 'accountPending'
        : 'accountUnverified';

  const hasWard = Boolean(farmerWardId && farmerMunicipalityId);

  const municipalityMatched =
    hasWard && farmerMunicipalityId === scheme.municipalityId;

  const schemeHasWard = scheme.wardId !== null;
  const wardMatched =
    !schemeHasWard || (hasWard && farmerWardId === scheme.wardId);

  const schemeActive = scheme.status === 'ACTIVE';

  const deadlineMs = Date.parse(scheme.deadline);
  const deadlineValid = !Number.isNaN(deadlineMs) && nowMs <= deadlineMs;

  const quotaRemaining = scheme.remainingQuota > 0;

  const alreadyClaimedUnits = claims
    .filter(
      (claim) =>
        claim.schemeId === scheme.id &&
        (claim.status === 'PENDING' || claim.status === 'APPROVED'),
    )
    .reduce((sum, claim) => sum + claim.requestedUnits, 0);
  const remainingAllowance = Math.max(
    0,
    scheme.perFarmerLimit - alreadyClaimedUnits,
  );
  const allowanceRemaining = remainingAllowance > 0;

  const citizenshipDocs = documents.filter((doc) => doc.type === 'CITIZENSHIP');
  const landDocs = documents.filter((doc) => doc.type === 'LAND_CERTIFICATE');
  const hasCitizenship = citizenshipDocs.length > 0;
  const hasLandDoc = landDocs.length > 0;

  const checks: ReadinessCheckItem[] = [
    {
      id: 'accountVerified',
      passed: accountVerified,
      reason: accountVerified ? undefined : { key: accountReasonKey },
      fixHref: accountVerified ? undefined : '/farmer',
      fixLabelKey: accountVerified ? undefined : 'fixGoOverview',
    },
    {
      id: 'wardSet',
      passed: hasWard,
      reason: hasWard ? undefined : { key: 'wardMissing' },
      fixHref: hasWard ? undefined : '/farmer',
      fixLabelKey: hasWard ? undefined : 'fixSetWard',
    },
    {
      id: 'municipalityMatch',
      passed: municipalityMatched,
      reason: municipalityMatched
        ? undefined
        : hasWard
          ? {
              key: 'municipalityMismatch',
              values: {
                farmer: farmerMunicipalityName,
                scheme: scheme.municipality.name,
              },
            }
          : { key: 'wardMissing' },
      fixHref: municipalityMatched
        ? undefined
        : hasWard
          ? browseOwnMunicipalityHref
          : '/farmer',
      fixLabelKey: municipalityMatched
        ? undefined
        : hasWard
          ? 'fixBrowseMunicipalitySchemes'
          : 'fixSetWard',
    },
    {
      id: 'wardMatch',
      passed: wardMatched,
      reason: wardMatched
        ? undefined
        : hasWard
          ? {
              key: 'wardMismatch',
              values: {
                schemeWard: scheme.ward?.wardNumber ?? '',
                municipality: scheme.municipality.name,
                farmerWard: farmerWardNumber ?? '',
              },
            }
          : { key: 'wardMissing' },
      fixHref: wardMatched
        ? undefined
        : hasWard
          ? browseOwnMunicipalityHref
          : '/farmer',
      fixLabelKey: wardMatched
        ? undefined
        : hasWard
          ? 'fixBrowseMunicipalitySchemes'
          : 'fixSetWard',
    },
    {
      id: 'schemeActive',
      passed: schemeActive,
      reason: schemeActive
        ? undefined
        : { key: 'schemeNotActive', values: { status: scheme.status } },
      fixHref: schemeActive ? undefined : '/subsidies',
      fixLabelKey: schemeActive ? undefined : 'fixBrowseSchemes',
    },
    {
      id: 'deadlineValid',
      passed: deadlineValid,
      reason: deadlineValid ? undefined : { key: 'deadlinePassed' },
      fixHref: deadlineValid ? undefined : '/subsidies',
      fixLabelKey: deadlineValid ? undefined : 'fixBrowseSchemes',
    },
    {
      id: 'quotaRemaining',
      passed: quotaRemaining,
      reason: quotaRemaining ? undefined : { key: 'quotaExhausted' },
      fixHref: quotaRemaining ? undefined : '/subsidies',
      fixLabelKey: quotaRemaining ? undefined : 'fixBrowseSchemes',
    },
    {
      id: 'allowanceRemaining',
      passed: allowanceRemaining,
      reason: allowanceRemaining
        ? undefined
        : {
            key: 'allowanceExhausted',
            values: {
              claimed: alreadyClaimedUnits,
              limit: scheme.perFarmerLimit,
            },
          },
      fixHref: allowanceRemaining ? undefined : '/farmer/claims',
      fixLabelKey: allowanceRemaining ? undefined : 'fixViewClaims',
    },
    {
      id: 'citizenshipDoc',
      passed: hasCitizenship,
      reason: hasCitizenship ? undefined : { key: 'citizenshipMissing' },
      fixHref: hasCitizenship ? undefined : '/farmer/documents',
      fixLabelKey: hasCitizenship ? undefined : 'fixUploadDocuments',
    },
    {
      id: 'landDoc',
      passed: hasLandDoc,
      reason: hasLandDoc ? undefined : { key: 'landMissing' },
      fixHref: hasLandDoc ? undefined : '/farmer/documents',
      fixLabelKey: hasLandDoc ? undefined : 'fixUploadDocuments',
    },
  ];

  const allPassed = checks.every((item) => item.passed);
  const allowedMaxUnits = Math.max(
    0,
    Math.min(scheme.remainingQuota, remainingAllowance),
  );

  return {
    checks,
    allPassed,
    alreadyClaimedUnits,
    remainingAllowance,
    allowedMaxUnits,
    citizenshipDocs,
    landDocs,
    defaultCitizenshipDocId: citizenshipDocs[0]?.id ?? null,
    defaultLandDocId: landDocs[0]?.id ?? null,
    scheme,
  };
}
