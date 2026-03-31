/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import type { IfcDataStore } from '@ifc-lite/parser';
import { extractLengthUnitScale } from '@ifc-lite/parser';
import type { SemanticIssue } from '../types/semanticRepair.types';

export interface ImprovementRuleResult {
  issues: SemanticIssue[];
  completenessScore: number;
  connectivityScore: number;
}

export function evaluateImprovementRules(dataStore: IfcDataStore | null): ImprovementRuleResult {
  if (!dataStore) {
    return {
      issues: [
        {
          code: 'NO_MODEL',
          severity: 'critical',
          message: 'No IFC model is loaded.',
          recommendation: 'Load an IFC model to run semantic health analysis.',
        },
      ],
      completenessScore: 0,
      connectivityScore: 0,
    };
  }

  const issues: SemanticIssue[] = [];

  const spatial = dataStore.spatialHierarchy ?? null;
  const entities = dataStore.entities;
  const totalEntities = (dataStore as any).entityCount ?? 0;

  // Missing IfcProject
  if (!spatial?.project) {
    issues.push({
      code: 'MISSING_IFCPROJECT',
      severity: 'critical',
      entityType: 'IfcProject',
      message: 'The model has no IfcProject in the spatial hierarchy.',
      recommendation:
        'Ensure the model contains a valid IfcProject root with a proper spatial structure (Site / Building / Storey).',
    });
  }

  // Missing Project Name
  if (spatial?.project) {
    const projectId = spatial.project.expressId;
    const name = entities.getName(projectId);
    if (!name || String(name).trim() === '') {
      issues.push({
        code: 'MISSING_PROJECT_NAME',
        severity: 'warning',
        entityType: 'IfcProject',
        message: 'IfcProject.Name is empty.',
        recommendation: 'Set a meaningful IfcProject.Name to identify the project in downstream tools.',
      });
    }
  }

  // Missing Units Definition (heuristic: unable to extract length unit scale)
  let hasUnits = false;
  try {
    if (dataStore.source?.length && dataStore.entityIndex) {
      const scale = extractLengthUnitScale(dataStore.source, dataStore.entityIndex);
      hasUnits = Number.isFinite(scale) && scale > 0;
    }
  } catch {
    hasUnits = false;
  }
  if (!hasUnits) {
    issues.push({
      code: 'MISSING_UNITS',
      severity: 'critical',
      message: 'Model length units could not be determined.',
      recommendation:
        'Define project units (IfcUnitAssignment) so that distances, areas, and quantities are unambiguous.',
    });
  }

  // Broken Spatial Hierarchy (missing building/storeys despite having many entities)
  if (spatial) {
    const hasBuildings = spatial.byBuilding && spatial.byBuilding.size > 0;
    const hasStoreys = spatial.byStorey && spatial.byStorey.size > 0;

    if (totalEntities > 0 && (!hasBuildings || !hasStoreys)) {
      issues.push({
        code: 'BROKEN_SPATIAL_HIERARCHY',
        severity: 'critical',
        message: 'The spatial hierarchy (IfcBuilding / IfcBuildingStorey) appears to be incomplete or missing.',
        recommendation:
          'Ensure building and storey levels are modeled using IfcBuilding / IfcBuildingStorey and that elements are assigned correctly.',
      });
    }
  }

  // Orphan elements (not contained in any spatial structure) – heuristic
  if (spatial && totalEntities > 0) {
    const elementToStorey = spatial.elementToStorey as Map<number, number> | undefined;

    // We approximate the number of elements with geometry by summing byStorey maps
    let containedCount = 0;
    if (spatial.byStorey) {
      for (const elements of spatial.byStorey.values()) {
        containedCount += (elements as number[]).length;
      }
    }

    const mappedCount = elementToStorey ? elementToStorey.size : containedCount;
    const orphanEstimate = mappedCount > 0 ? Math.max(0, mappedCount - containedCount) : 0;

    if (mappedCount === 0 && totalEntities > 0) {
      issues.push({
        code: 'ORPHAN_ELEMENTS_POSSIBLE',
        severity: 'warning',
        message: 'No spatial containment information could be derived for elements.',
        recommendation:
          'Check that physical elements are assigned to storeys or spaces via containment relationships like IfcRelContainedInSpatialStructure.',
      });
    } else if (orphanEstimate > 0) {
      issues.push({
        code: 'ORPHAN_ELEMENTS',
        severity: 'warning',
        message: 'Some physical elements appear to be outside the spatial hierarchy.',
        recommendation:
          'Ensure all load-bearing and core elements are contained in a proper spatial structure for coordination and analysis.',
      });
    }
  }

  // Very simple metrics for MVP – will be refined later
  let completenessScore = 100;
  let connectivityScore = 100;

  for (const issue of issues) {
    if (issue.code === 'MISSING_IFCPROJECT' || issue.code === 'MISSING_UNITS') {
      completenessScore -= issue.severity === 'critical' ? 30 : 10;
    }
    if (issue.code === 'BROKEN_SPATIAL_HIERARCHY' || issue.code.startsWith('ORPHAN_ELEMENTS')) {
      connectivityScore -= issue.severity === 'critical' ? 30 : 15;
    }
    if (issue.code === 'MISSING_PROJECT_NAME') {
      completenessScore -= 5;
    }
  }

  completenessScore = Math.max(0, completenessScore);
  connectivityScore = Math.max(0, connectivityScore);

  return {
    issues,
    completenessScore,
    connectivityScore,
  };
}

