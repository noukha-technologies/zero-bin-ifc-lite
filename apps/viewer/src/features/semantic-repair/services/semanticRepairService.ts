/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import type { FederatedModel } from '@/store/types';
import type { SemanticHealthResult, SemanticRegion } from '../types/semanticRepair.types';
import { extractSemanticMetadata } from '../utils/extractMetadata';
import { evaluateImprovementRules } from './improvementRules';
import { evaluateComplianceRules } from './complianceRules';
import { computeHealthResult } from './scoring';

export interface SemanticRepairOptions {
  region: SemanticRegion;
}

export function runSemanticRepairAnalysis(
  model: FederatedModel | null,
  options: SemanticRepairOptions,
): SemanticHealthResult {
  const metadata = extractSemanticMetadata(model);
  const dataStore = model?.ifcDataStore ?? null;

  const improvement = evaluateImprovementRules(dataStore as any);
  const compliance = evaluateComplianceRules(dataStore as any, {
    region: options.region,
  });

  const allIssues = [...improvement.issues, ...compliance.issues];

  return computeHealthResult({
    sourceVersion: metadata.sourceVersion,
    projectName: metadata.projectName,
    totalEntities: metadata.totalEntities,
    issues: allIssues,
    completenessScore: improvement.completenessScore,
    connectivityScore: improvement.connectivityScore,
    complianceScore: compliance.complianceScore,
  });
}

