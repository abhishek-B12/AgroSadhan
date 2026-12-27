export interface GroupableMunicipality {
  id: number;
  name: string;
  code: string;
  districtName: string;
  provinceName: string;
}

export interface MunicipalityOptionGroup<
  T extends GroupableMunicipality = GroupableMunicipality,
> {
  key: string;
  label: string;
  items: T[];
}

export function groupMunicipalities<T extends GroupableMunicipality>(
  municipalities: ReadonlyArray<T>,
): MunicipalityOptionGroup<T>[] {
  const groups = new Map<string, MunicipalityOptionGroup<T>>();
  const sorted = [...municipalities].sort((a, b) => {
    const provinceCmp = a.provinceName.localeCompare(b.provinceName);
    if (provinceCmp !== 0) return provinceCmp;
    const districtCmp = a.districtName.localeCompare(b.districtName);
    if (districtCmp !== 0) return districtCmp;
    return a.name.localeCompare(b.name);
  });

  for (const item of sorted) {
    const key = `${item.provinceName}::${item.districtName}`;
    const existing = groups.get(key);
    if (existing) {
      existing.items.push(item);
    } else {
      groups.set(key, {
        key,
        label: `${item.provinceName} — ${item.districtName}`,
        items: [item],
      });
    }
  }

  return Array.from(groups.values());
}
