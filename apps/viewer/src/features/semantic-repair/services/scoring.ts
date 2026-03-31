/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import type { SemanticIssue, SemanticHealthResult, SemanticMetrics } from '../types/semanticRepair.types';

export interface HealthScoreInput {
  sourceVersion: string;
  projectName?: string;
  totalEntities: number;
  issues: SemanticIssue[];
  completenessScore: number;
  connectivityScore: number;
  complianceScore: number;
}

export function computeHealthResult(input: HealthScoreInput): SemanticHealthResult {
  const { sourceVersion, projectName, totalEntities, issues, completenessScore, connectivityScore, complianceScore } =
    input;

  let score = 100;

  for (const issue of issues) {
    if (issue.severity === 'info') score -= 1;
    else if (issue.severity === 'warning') score -= 4;
    else if (issue.severity === 'critical') score -= 12;
  }

  // Blend in sub-metrics with modest weight to avoid double-counting issues too hard
  const metrics: SemanticMetrics = {
    completeness: clamp01(completenessScore / 100) * 100,
    connectivity: clamp01(connectivityScore / 100) * 100,
    compliance: clamp01(complianceScore / 100) * 100,
  };

  const metricAverage = (metrics.completeness + metrics.connectivity + metrics.compliance) / 3;
  score = (score * 0.6) + (metricAverage * 0.4);

  // Hard floor for unknown schema or obviously broken models
  if (!sourceVersion || !totalEntities) {
    score = Math.min(score, 40);
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  let status: SemanticHealthResult['status'];
  if (score >= 85) status = 'good';
  else if (score >= 60) status = 'warning';
  else status = 'fail';

  // Flatten recommendations out of all issues (deduplicated)
  const recommendationSet = new Set<string>();
  for (const issue of issues) {
    if (issue.recommendation) recommendationSet.add(issue.recommendation);
  }

  return {
    sourceVersion,
    projectName,
    totalEntities,
    healthScore: score,
    status,
    issues,
    recommendations: Array.from(recommendationSet),
    metrics,
  };
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  if (v < 0) return 0;
  if (v > 1) return 1;
  return v;
}

