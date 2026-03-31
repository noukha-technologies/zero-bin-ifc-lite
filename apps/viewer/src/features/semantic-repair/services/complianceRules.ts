/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import type { IfcDataStore } from '@ifc-lite/parser';
import type { SemanticIssue, SemanticRegion } from '../types/semanticRepair.types';

export interface ComplianceRuleResult {
  issues: SemanticIssue[];
  complianceScore: number;
}

export interface ComplianceOptions {
  region: SemanticRegion;
  doorWidthThresholdMm?: number;
  corridorWidthThresholdMm?: number;
  stairWidthThresholdMm?: number;
}

const DEFAULT_DOOR_WIDTH_MM = 900;
const DEFAULT_CORRIDOR_WIDTH_MM = 1200;
const DEFAULT_STAIR_WIDTH_MM = 1000;

export function evaluateComplianceRules(
  dataStore: IfcDataStore | null,
  options: ComplianceOptions,
): ComplianceRuleResult {
  if (!dataStore) {
    return {
      issues: [],
      complianceScore: 0,
    };
  }

  const region = options.region ?? 'Generic';
  const issues: SemanticIssue[] = [];

  const doorWidthThreshold = options.doorWidthThresholdMm ?? DEFAULT_DOOR_WIDTH_MM;
  const corridorWidthThreshold = options.corridorWidthThresholdMm ?? DEFAULT_CORRIDOR_WIDTH_MM;
  const stairWidthThreshold = options.stairWidthThresholdMm ?? DEFAULT_STAIR_WIDTH_MM;

  // NOTE: For the MVP we intentionally keep these checks heuristic and light.
  // We only flag cases where width metadata is clearly below a generic threshold
  // or key metadata like fire ratings / exits are completely missing.

  // Door width metadata presence / threshold check (heuristic)
  {
    const doorWidthValues: number[] = [];
    const anyDoorLike = scanQuantitiesForPattern(dataStore, /door/i, /width/i, doorWidthValues);

    if (doorWidthValues.length > 0) {
      const tooNarrowCount = doorWidthValues.filter((w) => w * 1000 < doorWidthThreshold).length;
      if (tooNarrowCount > 0) {
        issues.push({
          code: 'DOOR_WIDTH_BELOW_THRESHOLD',
          severity: 'warning',
          entityType: 'IfcDoor',
          message: `Some door width values are below the generic threshold of ${doorWidthThreshold} mm.`,
          recommendation:
            'Review door clear widths against local building regulations and adjust openings where needed.',
        });
      }
    } else if (anyDoorLike) {
      issues.push({
        code: 'DOOR_WIDTH_NOT_CHECKED',
        severity: 'info',
        entityType: 'IfcDoor',
        message: 'Door width metadata could not be evaluated.',
        recommendation:
          'Add door width quantities/properties (e.g. Qto_DoorBaseQuantities.Width or Pset_DoorCommon.ClearWidth) to enable compliance checks.',
      });
    }
  }

  // Corridor / circulation width (heuristic)
  {
    const corridorWidthValues: number[] = [];
    const anyCorridorLike = scanQuantitiesForPattern(dataStore, /corridor|circulation/i, /width/i, corridorWidthValues);

    if (corridorWidthValues.length > 0) {
      const tooNarrowCount = corridorWidthValues.filter((w) => w * 1000 < corridorWidthThreshold).length;
      if (tooNarrowCount > 0) {
        issues.push({
          code: 'CORRIDOR_WIDTH_BELOW_THRESHOLD',
          severity: 'warning',
          entityType: 'IfcSpace',
          message: `Some corridor or circulation widths are below the generic threshold of ${corridorWidthThreshold} mm.`,
          recommendation:
            'Review corridor and escape route widths; widen or re-classify spaces where necessary according to regional guidance.',
        });
      }
    } else if (anyCorridorLike) {
      issues.push({
        code: 'CORRIDOR_WIDTH_NOT_CHECKED',
        severity: 'info',
        entityType: 'IfcSpace',
        message: 'Corridor / circulation width metadata could not be evaluated.',
        recommendation:
          'Add corridor width properties or quantities so that basic egress-style checks can be performed.',
      });
    }
  }

  // Stair width (heuristic)
  {
    const stairWidthValues: number[] = [];
    const anyStairLike = scanQuantitiesForPattern(dataStore, /stair/i, /width/i, stairWidthValues);

    if (stairWidthValues.length > 0) {
      const tooNarrow = stairWidthValues.filter((w) => w * 1000 < stairWidthThreshold).length;
      if (tooNarrow > 0) {
        issues.push({
          code: 'STAIR_WIDTH_BELOW_THRESHOLD',
          severity: 'critical',
          entityType: 'IfcStair',
          message: `Some stair widths are below the generic threshold of ${stairWidthThreshold} mm.`,
          recommendation:
            'Review stair widths and compare them with regional fire/egress requirements; widen or add additional stairs if needed.',
        });
      }
    } else if (anyStairLike) {
      issues.push({
        code: 'STAIR_WIDTH_NOT_CHECKED',
        severity: 'info',
        entityType: 'IfcStair',
        message: 'Stair width metadata could not be evaluated.',
        recommendation:
          'Add stair width properties or quantities (e.g. minimum clear width) to support egress checks.',
      });
    }
  }

  // Fire rating metadata presence for key elements (walls/doors)
  {
    const hasFireRating = scanPropertiesForPattern(dataStore, /(wall|door)/i, /fire.?rating|fireresistance/i);
    if (!hasFireRating) {
      issues.push({
        code: 'MISSING_FIRE_RATING_METADATA',
        severity: 'warning',
        message: 'Key walls or doors appear to lack fire-rating-related properties.',
        recommendation:
          'Add fire rating metadata (e.g. FireRating, FireResistanceRating) for fire compartments, escape routes, and protected elements.',
      });
    }
  }

  // Exit count heuristic – for MVP we only check if any exit-like classification or property exists
  {
    const hasExitMetadata =
      scanPropertiesForPattern(dataStore, /(door|exit)/i, /exit|egress|emergency/i) ||
      scanClassificationsForPattern(dataStore, /exit|egress|escape/i);

    if (!hasExitMetadata) {
      issues.push({
        code: 'MISSING_EXIT_METADATA',
        severity: 'warning',
        message: 'The model lacks clear exit / egress metadata.',
        recommendation:
          'Classify exit doors and escape routes explicitly so that exit counts and coverage can be evaluated for each storey.',
      });
    }
  }

  // Compute a simple compliance score based on issue severities
  let complianceScore = 100;
  for (const issue of issues) {
    if (issue.severity === 'info') complianceScore -= 2;
    else if (issue.severity === 'warning') complianceScore -= 8;
    else if (issue.severity === 'critical') complianceScore -= 20;
  }

  // If schema is unknown, force a low compliance score (cannot reliably interpret rules)
  const schemaVersion = (dataStore as any).schemaVersion as string | undefined;
  if (!schemaVersion) {
    complianceScore = Math.min(complianceScore, 40);
  }

  // Slightly adjust for region presets (reserved for future rules)
  if (region !== 'Generic') {
    complianceScore = Math.max(0, complianceScore - 2);
  }

  complianceScore = Math.max(0, complianceScore);

  return { issues, complianceScore };
}

/**
 * Heuristic helper: scan all quantity sets for entities whose type or quantity names
 * roughly match the given patterns (e.g. doors with Width quantities).
 *
 * NOTE: This intentionally works on internal maps via `any` to avoid pulling in
 * parser-specific helpers. It is read-only and safe for analysis-only use.
 */
function scanQuantitiesForPattern(
  dataStore: IfcDataStore,
  entityTypePattern: RegExp,
  quantityNamePattern: RegExp,
  outValues: number[],
): boolean {
  const anyEntityIndex = (dataStore as any).entityIndex;
  const anyQuantities = (dataStore as any).quantities;
  const entities = (dataStore as any).entities;

  if (!anyEntityIndex || !anyQuantities || !entities) return false;

  const byType: Map<string, number[]> | undefined = anyEntityIndex.byType;
  if (!byType) return false;

  let foundAny = false;

  for (const [typeName, ids] of byType.entries()) {
    if (!entityTypePattern.test(typeName)) continue;
    for (const id of ids) {
      const qtos = anyQuantities.getForEntity?.(id) ?? [];
      if (!qtos || qtos.length === 0) continue;
      foundAny = true;
      for (const qset of qtos) {
        for (const q of qset.quantities ?? []) {
          if (quantityNamePattern.test(String(q.name))) {
            const raw = typeof q.value === 'number' ? q.value : parseFloat(String(q.value));
            if (Number.isFinite(raw)) {
              // Quantities are assumed to be in metres; convert to metres if scale info is missing later.
              outValues.push(raw);
            }
          }
        }
      }
    }
  }

  return foundAny;
}

function scanPropertiesForPattern(
  dataStore: IfcDataStore,
  entityTypePattern: RegExp,
  propertyNamePattern: RegExp,
): boolean {
  const anyEntityIndex = (dataStore as any).entityIndex;
  const anyProperties = (dataStore as any).properties;

  if (!anyEntityIndex || !anyProperties) return false;

  const byType: Map<string, number[]> | undefined = anyEntityIndex.byType;
  if (!byType) return false;

  for (const [typeName, ids] of byType.entries()) {
    if (!entityTypePattern.test(typeName)) continue;
    for (const id of ids) {
      const psets = anyProperties.getForEntity?.(id) ?? [];
      if (!psets || psets.length === 0) continue;
      for (const pset of psets) {
        for (const prop of pset.properties ?? []) {
          if (propertyNamePattern.test(String(prop.name))) {
            return true;
          }
        }
      }
    }
  }

  return false;
}

function scanClassificationsForPattern(dataStore: IfcDataStore, labelPattern: RegExp): boolean {
  const anyClassifications = (dataStore as any).classifications;
  if (!anyClassifications) return false;

  const byEntity: Map<number, any[]> | undefined = anyClassifications.byEntity;
  if (!byEntity) return false;

  for (const classList of byEntity.values()) {
    for (const cls of classList) {
      const id = String(cls.identification ?? '');
      const name = String(cls.name ?? '');
      const desc = String(cls.description ?? '');
      if (labelPattern.test(id) || labelPattern.test(name) || labelPattern.test(desc)) {
        return true;
      }
    }
  }

  return false;
}

