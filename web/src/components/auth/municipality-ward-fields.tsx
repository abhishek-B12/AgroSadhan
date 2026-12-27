'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import {
  fetchMunicipalities,
  fetchWardsByMunicipality,
  type MunicipalityOption,
  type WardOption,
} from '@/lib/auth-client';
import { groupMunicipalities } from '@/lib/geo-utils';
import { Field, Select } from '@/components/ui';

export interface MunicipalityWardFieldsProps {
  municipalityId: number;
  wardId: number;
  onMunicipalityChange: (municipalityId: number) => void;
  onWardChange: (wardId: number) => void;
  municipalityError?: string;
  wardError?: string;
  disabled?: boolean;
}

export function MunicipalityWardFields({
  municipalityId,
  wardId,
  onMunicipalityChange,
  onWardChange,
  municipalityError,
  wardError,
  disabled = false,
}: MunicipalityWardFieldsProps) {
  const tFields = useTranslations('auth.fields');
  const [municipalities, setMunicipalities] = useState<MunicipalityOption[]>(
    [],
  );
  const [loadingMuni, setLoadingMuni] = useState(true);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [wards, setWards] = useState<WardOption[]>([]);
  const [loadingWards, setLoadingWards] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchMunicipalities()
      .then((list) => {
        if (!cancelled) {
          setMunicipalities(list);
          setGeoError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setGeoError(tFields('geoLoadError'));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingMuni(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [tFields]);

  useEffect(() => {
    if (!municipalityId || municipalityId <= 0) {
      return;
    }

    let cancelled = false;
    fetchWardsByMunicipality(municipalityId)
      .then((list) => {
        if (!cancelled) {
          setWards(list);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setWards([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingWards(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [municipalityId]);

  const groupedMunicipalities = useMemo(
    () => groupMunicipalities(municipalities),
    [municipalities],
  );

  const handleMunicipalitySelect = (event: ChangeEvent<HTMLSelectElement>) => {
    const nextId = Number.parseInt(event.target.value, 10);
    const resolved = Number.isFinite(nextId) && nextId > 0 ? nextId : 0;
    if (resolved <= 0) {
      setWards([]);
      setLoadingWards(false);
    } else {
      setWards([]);
      setLoadingWards(true);
    }
    onMunicipalityChange(resolved);
    onWardChange(0);
  };

  const handleWardSelect = (event: ChangeEvent<HTMLSelectElement>) => {
    const nextId = Number.parseInt(event.target.value, 10);
    onWardChange(Number.isFinite(nextId) && nextId > 0 ? nextId : 0);
  };

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field
        label={tFields('municipality')}
        required
        error={municipalityError ?? geoError ?? undefined}
      >
        <Select
          name="municipalityId"
          value={municipalityId > 0 ? String(municipalityId) : ''}
          onChange={handleMunicipalitySelect}
          disabled={disabled || loadingMuni}
        >
          <option value="">{tFields('municipalityPlaceholder')}</option>
          {groupedMunicipalities.map((group) => (
            <optgroup key={group.key} label={group.label}>
              {group.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {`${item.name} (${item.districtName})`}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
      </Field>

      <Field
        label={tFields('ward')}
        required
        hint={
          municipalityId <= 0
            ? tFields('wardChooseMunicipalityFirst')
            : loadingWards
              ? tFields('wardLoading')
              : undefined
        }
        error={wardError}
      >
        <Select
          name="wardId"
          value={wardId > 0 ? String(wardId) : ''}
          onChange={handleWardSelect}
          disabled={disabled || municipalityId <= 0 || loadingWards}
        >
          <option value="">
            {loadingWards ? tFields('wardLoading') : tFields('wardPlaceholder')}
          </option>
          {wards.map((ward) => (
            <option key={ward.id} value={ward.id}>
              {tFields('wardLabel', { number: ward.wardNumber })}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  );
}
