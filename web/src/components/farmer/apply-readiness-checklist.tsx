import { CheckCircle2, XCircle } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { ReadinessCheckItem } from '@/lib/types/farmer';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

export interface ApplyReadinessChecklistProps {
  checks: ReadinessCheckItem[];
  allPassed: boolean;
}

export async function ApplyReadinessChecklist({
  checks,
  allPassed,
}: ApplyReadinessChecklistProps) {
  const tApply = await getTranslations('farmer.apply');

  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-text">
              {tApply('readinessHeading')}
            </h2>
            <p className="text-sm text-text-muted">
              {allPassed
                ? tApply('readinessAllPassed')
                : tApply('readinessBlocked')}
            </p>
          </div>
          <Badge variant={allPassed ? 'success' : 'warning'}>
            {allPassed
              ? tApply('readinessBadgeReady')
              : tApply('readinessBadgeActionNeeded')}
          </Badge>
        </div>

        <ul className="space-y-2.5">
          {checks.map((item) => (
            <li
              key={item.id}
              data-testid={`readiness-${item.id}`}
              className="flex flex-col justify-between gap-2 rounded-md border border-border bg-surface-2 px-3.5 py-3 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-2.5">
                {item.passed ? (
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-success"
                    aria-hidden="true"
                  />
                ) : (
                  <XCircle
                    className="mt-0.5 h-5 w-5 shrink-0 text-danger"
                    aria-hidden="true"
                  />
                )}
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-text">
                    {tApply(`rules.${item.id}`)}
                  </p>
                  {!item.passed && item.reason ? (
                    <p className="text-sm text-danger">
                      {tApply(`reasons.${item.reason.key}`, item.reason.values)}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {item.passed ? (
                  <Badge variant="success">{tApply('rulePassedBadge')}</Badge>
                ) : item.fixHref && item.fixLabelKey ? (
                  <Link
                    href={item.fixHref}
                    className="inline-flex min-h-[48px] items-center rounded-md border border-border bg-surface px-3.5 text-sm font-semibold text-primary hover:border-primary"
                  >
                    {tApply(`fixLinks.${item.fixLabelKey}`)}
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
