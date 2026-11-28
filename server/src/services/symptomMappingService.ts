import { SYMPTOMS_DATA } from "../seed/symptomsData";

export interface SelectedSubSymptomInput {
  mainSymptomId?: string;
  subSymptomId: string;
  label?: string;
  mappedSymptomId?: string;
  triggersRedFlag?: boolean;
}

export interface NormalizedSubSymptom {
  mainSymptomId: string;
  subSymptomId: string;
  label: string;
  mappedSymptomId?: string;
  triggersRedFlag: boolean;
}

export interface ResolvedSymptomPayload {
  mainSymptoms: string[];
  subSymptoms: NormalizedSubSymptom[];
  inferenceSymptoms: string[];
}

// Build fast lookup maps from the canonical 52-symptom catalog
const mainSymptomMap = new Map(SYMPTOMS_DATA.map((s) => [s.symptomId, s]));
const subSymptomMap = new Map<
  string,
  {
    mainSymptomId: string;
    subSymptomId: string;
    label: string;
    mappedSymptomId?: string;
    triggersRedFlag?: boolean;
  }
>();

for (const sym of SYMPTOMS_DATA) {
  for (const sub of sym.subSymptoms) {
    subSymptomMap.set(sub.subSymptomId, {
      mainSymptomId: sym.symptomId,
      ...sub,
    });
  }
}

// Bridge symptom IDs between UI/safety catalog and ML model vocabulary
const ML_COMPATIBILITY_ALIASES: Record<string, string[]> = {
  loss_of_consciousness: ["fainting"],
};

/**
 * Resolves user-selected main symptoms and sub-symptoms into:
 * 1) Preserved main symptom IDs for storage/analytics
 * 2) Normalized sub-symptom records
 * 3) Enriched symptom IDs compatible with the ML model & safety engine
 */
export const resolveCompatibleSymptoms = (
  rawSymptoms: unknown,
  rawSubSymptoms: unknown
): ResolvedSymptomPayload => {
  const mainSymptoms: string[] = [];
  const mainSeen = new Set<string>();

  if (Array.isArray(rawSymptoms)) {
    for (const item of rawSymptoms) {
      if (typeof item === "string" && item.trim()) {
        const cleanId = item.trim().toLowerCase().replace(/[-\s]/g, "_");
        if (!mainSeen.has(cleanId)) {
          mainSeen.add(cleanId);
          mainSymptoms.push(cleanId);
        }
      }
    }
  }

  const subSymptoms: NormalizedSubSymptom[] = [];
  const subSeen = new Set<string>();

  if (Array.isArray(rawSubSymptoms)) {
    for (const item of rawSubSymptoms) {
      if (typeof item === "string") {
        const catalogSub = subSymptomMap.get(item.trim());
        if (catalogSub && !subSeen.has(catalogSub.subSymptomId)) {
          subSeen.add(catalogSub.subSymptomId);
          subSymptoms.push({
            mainSymptomId: catalogSub.mainSymptomId,
            subSymptomId: catalogSub.subSymptomId,
            label: catalogSub.label,
            mappedSymptomId: catalogSub.mappedSymptomId,
            triggersRedFlag: Boolean(catalogSub.triggersRedFlag),
          });
          if (!mainSeen.has(catalogSub.mainSymptomId)) {
            mainSeen.add(catalogSub.mainSymptomId);
            mainSymptoms.push(catalogSub.mainSymptomId);
          }
        }
      } else if (item && typeof item === "object") {
        const subObj = item as SelectedSubSymptomInput;
        const subId = typeof subObj.subSymptomId === "string" ? subObj.subSymptomId.trim() : "";
        if (!subId || subSeen.has(subId)) continue;

        const catalogSub = subSymptomMap.get(subId);
        const mainId =
          catalogSub?.mainSymptomId ||
          (typeof subObj.mainSymptomId === "string"
            ? subObj.mainSymptomId.trim().toLowerCase().replace(/[-\s]/g, "_")
            : "");

        if (!mainId || !mainSymptomMap.has(mainId) && !mainSeen.has(mainId)) {
          // Allow known mainId or fallback gracefully
        }

        subSeen.add(subId);
        subSymptoms.push({
          mainSymptomId: mainId || "other",
          subSymptomId: subId,
          label: catalogSub?.label || subObj.label || subId,
          mappedSymptomId: catalogSub?.mappedSymptomId || subObj.mappedSymptomId,
          triggersRedFlag: Boolean(catalogSub?.triggersRedFlag ?? subObj.triggersRedFlag),
        });

        if (mainId && !mainSeen.has(mainId)) {
          mainSeen.add(mainId);
          mainSymptoms.push(mainId);
        }
      }
    }
  }

  const inferenceSet = new Set<string>();
  for (const mainId of mainSymptoms) {
    inferenceSet.add(mainId);
    const aliases = ML_COMPATIBILITY_ALIASES[mainId];
    if (aliases) {
      aliases.forEach((alias) => inferenceSet.add(alias));
    }
  }

  for (const sub of subSymptoms) {
    if (sub.mappedSymptomId) {
      inferenceSet.add(sub.mappedSymptomId);
      const aliases = ML_COMPATIBILITY_ALIASES[sub.mappedSymptomId];
      if (aliases) {
        aliases.forEach((alias) => inferenceSet.add(alias));
      }
    }
  }

  return {
    mainSymptoms,
    subSymptoms,
    inferenceSymptoms: Array.from(inferenceSet),
  };
};
