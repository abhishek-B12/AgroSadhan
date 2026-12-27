import type { CatalogMunicipality } from './catalog';
import { getSchemes } from './catalog';
import { getPendingVerifications } from './officer';
import type { SessionUser } from './types/session';

export interface OfficerMunicipalityContext {
  isAdmin: boolean;
  municipalityId?: number;
  municipalityName: string | null;
  municipalities: CatalogMunicipality[];
}

function isPositiveInt(value: number | undefined): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

export async function resolveOfficerMunicipalityContext(opts: {
  session: SessionUser;
  requestedMunicipalityId?: number;
  municipalities: CatalogMunicipality[];
}): Promise<OfficerMunicipalityContext> {
  const { session, requestedMunicipalityId, municipalities } = opts;

  if (session.role !== 'ADMIN') {
    const sessionMunName =
      session.ward?.municipality?.name ?? session.municipality?.name ?? null;
    const sessionMunId =
      session.ward?.municipality?.id ?? session.municipality?.id;
    return {
      isAdmin: false,
      municipalityId: sessionMunId,
      municipalityName: sessionMunName,
      municipalities: [],
    };
  }

  if (isPositiveInt(requestedMunicipalityId)) {
    const matched = municipalities.find(
      (item) => item.id === requestedMunicipalityId,
    );
    if (matched) {
      return {
        isAdmin: true,
        municipalityId: matched.id,
        municipalityName: matched.name,
        municipalities,
      };
    }
  }

  const [schemesResult, pendingResult] = await Promise.all([
    getSchemes().catch(() => []),
    getPendingVerifications().catch(() => null),
  ]);

  const activeMunIds = new Set<number>();
  for (const scheme of schemesResult) {
    if (scheme.municipalityId > 0) {
      activeMunIds.add(scheme.municipalityId);
    }
  }
  if (pendingResult?.kind === 'ok') {
    for (const account of pendingResult.data) {
      const mId = account.ward?.municipality?.id;
      if (mId && mId > 0) {
        activeMunIds.add(mId);
      }
    }
  }

  const firstWithData = municipalities.find((m) => activeMunIds.has(m.id));
  const sessionWardMun = session.ward?.municipality?.id
    ? municipalities.find((m) => m.id === session.ward?.municipality?.id)
    : undefined;
  const chosen = firstWithData ?? sessionWardMun ?? municipalities[0];

  return {
    isAdmin: true,
    municipalityId: chosen?.id,
    municipalityName: chosen?.name ?? null,
    municipalities,
  };
}
