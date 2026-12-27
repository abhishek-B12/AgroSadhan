import { CheckCircle2, FileText } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import type { CatalogScheme } from '@/lib/catalog';
import { Card, CardContent } from '@/components/ui/card';

export async function SchemeRulesAndDocs({
  scheme,
}: {
  scheme: CatalogScheme;
}) {
  const tSchemes = await getTranslations('catalog.schemes');

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <Card>
        <CardContent className="space-y-3 p-5">
          <h2 className="text-base font-bold text-text">
            {tSchemes('whoCanApplyTitle')}
          </h2>
          <ul className="space-y-2 text-sm text-text-muted">
            <li className="flex items-start gap-2">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span>
                {tSchemes('ruleMunicipality', {
                  municipality: scheme.municipality.name,
                })}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span>
                {scheme.ward
                  ? tSchemes('ruleWardSpecific', {
                      ward: scheme.ward.wardNumber,
                    })
                  : tSchemes('ruleWardAny', {
                      municipality: scheme.municipality.name,
                    })}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span>{tSchemes('ruleVerified')}</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span>{tSchemes('ruleQuotaAndDeadline')}</span>
            </li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 p-5">
          <h2 className="text-base font-bold text-text">
            {tSchemes('docsTitle')}
          </h2>
          <ul className="space-y-2 text-sm text-text-muted">
            <li className="flex items-start gap-2">
              <FileText
                className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span>{tSchemes('docCitizenship')}</span>
            </li>
            <li className="flex items-start gap-2">
              <FileText
                className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span>{tSchemes('docLandCertificate')}</span>
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
