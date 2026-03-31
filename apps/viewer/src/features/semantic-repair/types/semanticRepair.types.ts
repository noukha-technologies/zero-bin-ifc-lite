/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

export type SemanticIssueSeverity = 'info' | 'warning' | 'critical';

export type SemanticStatus = 'good' | 'warning' | 'fail';

export type SemanticRegion = 'Generic' | 'EU' | 'US';

export interface SemanticIssue {
  code: string;
  severity: SemanticIssueSeverity;
  entityType?: string;
  message: string;
  recommendation: string;
}

export interface SemanticMetrics {
  completeness: number;
  connectivity: number;
  compliance: number;
}

export interface SemanticHealthResult {
  sourceVersion: string;
  projectName?: string;
  totalEntities: number;
  healthScore: number;
  status: SemanticStatus;
  issues: SemanticIssue[];
  recommendations: string[];
  metrics: SemanticMetrics;
}

