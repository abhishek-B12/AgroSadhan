'use client';

import { Building2 } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Suspense, useMemo } from 'react';
import { usePathname, useRouter } from '@/i18n/navigation';
import type { CatalogMunicipality } from '@/lib/catalog';
import { OriginMenu, type OriginMenuItem } from '@/components/ui/origin-menu';

export interface MunicipalityContextBarProps {
  isAdmin: boolean;
  municipalityId?: number;
  municipalityName: string | null;
  municipalities?: CatalogMunicipality[];
  resetParams?: string[];
}

function AdminMunicipalitySelector({
  municipalityId,
  municipalityName,
  municipalities = [],
  resetParams = ['page'],
}: Pick<
  MunicipalityContextBarProps,
  'municipalityId' | 'municipalityName' | 'municipalities' | 'resetParams'
>) {
  const tMun = useTranslations('officer.municipality');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const items = useMemo<OriginMenuItem[]>(() => {
    const handleSelect = (nextValue: number) => {
      const nextParams = new URLSearchParams(searchParams.toString());
      for (const key of resetParams) {
        nextParams.delete(key);
      }
      nextParams.set('municipalityId', String(nextValue));
      const qs = nextParams.toString();
      router.push(qs ? `${pathname}?${qs}` : pathname);
    };

    return municipalities.map((item) => ({
      id: String(item.id),
      label: item.districtName
        ? `${item.name} (${item.districtName})`
        : item.name,
      onSelect: () => handleSelect(item.id),
    }));
  }, [municipalities, pathname, resetParams, router, searchParams]);

  const activeLabel =
    municipalityName ||
    municipalities.find((m) => m.id === municipalityId)?.name ||
    tMun('noMunicipalities');

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 text-sm">
      <span className="inline-flex items-center gap-2 text-text-muted">
        <Building2
          className="h-4 w-4 shrink-0 text-primary"
          aria-hidden="true"
        />
        <span>{tMun('adminHeading')}</span>
      </span>

      <OriginMenu
        align="end"
        triggerLabel={activeLabel}
        items={items}
        triggerClassName="border-0 bg-transparent px-2 text-sm font-semibold text-text hover:bg-surface-2"
      />
    </div>
  );
}

export function MunicipalityContextBar(props: MunicipalityContextBarProps) {
  const tMun = useTranslations('officer.municipality');

  if (!props.isAdmin) {
    return (
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3 text-sm">
        <Building2
          className="h-4 w-4 shrink-0 text-primary"
          aria-hidden="true"
        />
        <span className="text-text-muted">{tMun('fixedLabel')}:</span>
        <span className="font-semibold text-text">
          {props.municipalityName || tMun('missingMunicipality')}
        </span>
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="h-[44px] border-b border-border" />
      }
    >
      <AdminMunicipalitySelector
        municipalityId={props.municipalityId}
        municipalityName={props.municipalityName}
        municipalities={props.municipalities}
        resetParams={props.resetParams}
      />
    </Suspense>
  );
}
