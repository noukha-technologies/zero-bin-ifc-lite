/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import type React from 'react';
import { useMemo, useState } from 'react';
import { AlertTriangle, Activity, Globe2 } from 'lucide-react';
import type { FederatedModel } from '@/store/types';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { useSemanticRepair } from '../hooks/useSemanticRepair';
import type { SemanticIssue, SemanticStatus, SemanticRegion } from '../types/semanticRepair.types';

type SemanticTab = 'improvements' | 'compliance';

interface RuleDefinition {
  code: string;
  title: string;
  category: string;
}

const IMPROVEMENT_RULES: RuleDefinition[] = [
  { code: 'MISSING_IFCPROJECT', title: 'Missing IfcProject', category: 'Structure' },
  { code: 'MISSING_PROJECT_NAME', title: 'Missing Project Name', category: 'Metadata' },
  { code: 'MISSING_UNITS', title: 'Missing Units Definition', category: 'Units' },
  { code: 'BROKEN_SPATIAL_HIERARCHY', title: 'Broken Spatial Hierarchy', category: 'Structure' },
  { code: 'ORPHAN_ELEMENTS', title: 'Orphan Elements', category: 'Containment' },
  { code: 'ORPHAN_ELEMENTS_POSSIBLE', title: 'Possible Orphan Elements', category: 'Containment' },
];

const COMPLIANCE_RULES: RuleDefinition[] = [
  { code: 'DOOR_WIDTH_BELOW_THRESHOLD', title: 'Door Width Check', category: 'Doors' },
  { code: 'CORRIDOR_WIDTH_BELOW_THRESHOLD', title: 'Corridor Width Check', category: 'Circulation' },
  { code: 'STAIR_WIDTH_BELOW_THRESHOLD', title: 'Stair Width Check', category: 'Stairs' },
  { code: 'MISSING_FIRE_RATING_METADATA', title: 'Fire Rating Metadata', category: 'Fire Safety' },
  { code: 'MISSING_EXIT_METADATA', title: 'Exit Metadata', category: 'Egress' },
];

interface SemanticRepairPanelProps {
  model: FederatedModel | null;
}

export const SemanticRepairPanel: React.FC<SemanticRepairPanelProps> = ({ model }) => {
  const { result, loading, error, region, setRegion } = useSemanticRepair(model);
  const [activeTab, setActiveTab] = useState<SemanticTab>('improvements');

  const statusColor = useMemo(() => {
    if (!result) return 'bg-zinc-200 text-zinc-800';
    return getStatusColor(result.status);
  }, [result]);

  const ruleMap = useMemo(() => {
    const map = new Map<string, SemanticIssue>();
    if (result) {
      for (const issue of result.issues) {
        map.set(issue.code, issue);
      }
    }
    return map;
  }, [result]);

  const activeRules = activeTab === 'improvements' ? IMPROVEMENT_RULES : COMPLIANCE_RULES;

  const { passingCount, issueCount } = useMemo(() => {
    let passing = 0;
    let issues = 0;
    for (const def of activeRules) {
      const issue = ruleMap.get(def.code);
      if (!issue || issue.severity === 'info') {
        passing += 1;
      } else {
        issues += 1;
      }
    }
    return { passingCount: passing, issueCount: issues };
  }, [activeRules, ruleMap, activeTab]);

  if (!model) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center text-sm text-zinc-600 dark:text-zinc-400">
        <p className="font-semibold text-zinc-800 dark:text-zinc-100 mb-1">Semantic Health</p>
        <p>Load an IFC model to analyze semantic quality.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div className="space-y-1">
          <h3 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Semantic Health
          </h3>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Model improvement suggestions and lightweight legal-compliance hints. Advisory only, not a certified check.
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <RegionSelector value={region} onChange={setRegion} />
          {result && (
            <span
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono font-bold uppercase shadow-sm',
                statusColor,
              )}
            >
              <Activity className="h-3.5 w-3.5" />
              {result.status} • {result.healthScore.toFixed(0)}%
            </span>
          )}
        </div>
      </div>

      {/* Tabs + summary chips */}
      <div className="flex items-center justify-between gap-4 pt-3 pb-2 border-b border-zinc-200 dark:border-zinc-800">
        <div className="inline-flex rounded-full bg-zinc-100 dark:bg-zinc-900 p-1">
          <button
            type="button"
            className={cn(
              'px-4 py-1.5 text-xs font-medium rounded-full transition-colors',
              activeTab === 'improvements'
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-sm'
                : 'text-zinc-500 dark:text-zinc-400',
            )}
            onClick={() => setActiveTab('improvements')}
          >
            General Improvements
          </button>
          <button
            type="button"
            className={cn(
              'px-4 py-1.5 text-xs font-medium rounded-full transition-colors',
              activeTab === 'compliance'
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-sm'
                : 'text-zinc-500 dark:text-zinc-400',
            )}
            onClick={() => setActiveTab('compliance')}
          >
            Legal Compliance
          </button>
        </div>

        <div className="flex items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-200 dark:border-emerald-800">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {passingCount} passing
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-100 dark:bg-rose-900/30 dark:text-rose-200 dark:border-rose-800">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            {issueCount} issues
          </span>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)] gap-6 pt-4">
        {/* Left: score card + high-level metrics */}
        <div className="space-y-4">
          {loading && (
            <div className="text-sm text-zinc-600 dark:text-zinc-400">
              Running semantic analysis…
            </div>
          )}
          {error && (
            <div className="text-sm text-rose-100 bg-rose-900/80 border border-rose-700 px-3 py-2 rounded-md flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <HealthScoreCard
              status={result.status}
              score={result.healthScore}
              sourceVersion={result.sourceVersion}
              projectName={result.projectName}
              metrics={result.metrics}
            />
          )}

          {!loading && !error && !result && (
            <div className="text-sm text-zinc-600 dark:text-zinc-400">
              Semantic health analysis is available once the model is fully loaded.
            </div>
          )}
        </div>

        {/* Right: rule summary list */}
        {result && (
          <div className="flex flex-col min-h-0 space-y-4">
            <div className="flex-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
              <ScrollArea className="h-full">
                <div className="p-3 space-y-2">
                  <RuleList rules={activeRules} ruleMap={ruleMap} tab={activeTab} />
                </div>
              </ScrollArea>
            </div>

            {result.recommendations.length > 0 && (
              <RecommendationsPanel recommendations={result.recommendations} />
            )}
          </div>
        )}
      </div>
    </div>
  );
};

interface RegionSelectorProps {
  value: SemanticRegion;
  onChange: (region: SemanticRegion) => void;
}

function RegionSelector({ value, onChange }: RegionSelectorProps) {
  return (
    <label className="flex items-center gap-1 text-[10px] text-zinc-500 dark:text-zinc-400">
      <Globe2 className="h-3 w-3" />
      <span className="uppercase tracking-wide">Region</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as SemanticRegion)}
        className="ml-1 h-5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-1.5 text-[10px] font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-primary"
      >
        <option value="Generic">Generic</option>
        <option value="EU">EU (sample)</option>
        <option value="US">US (sample)</option>
      </select>
    </label>
  );
}

interface HealthScoreCardProps {
  status: SemanticStatus;
  score: number;
  sourceVersion: string;
  projectName?: string;
  metrics: {
    completeness: number;
    connectivity: number;
    compliance: number;
  };
}

function HealthScoreCard({ status, score, sourceVersion, projectName, metrics }: HealthScoreCardProps) {
  return (
    <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 py-3 text-sm space-y-2 bg-zinc-50/70 dark:bg-zinc-900/50 shadow-sm">
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col min-w-0">
          <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Overall Model Health
          </span>
          <span className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
            {score.toFixed(0)}%{' '}
            <span className="ml-1 text-xs font-semibold uppercase font-mono text-zinc-500 dark:text-zinc-400">
              {status}
            </span>
          </span>
        </div>
        <div className="text-right text-xs text-zinc-500 dark:text-zinc-400">
          <div>Schema: {sourceVersion || 'Unknown'}</div>
          {projectName && <div className="truncate max-w-[140px]">Project: {projectName}</div>}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 pt-2">
        <MetricPill label="Completeness" value={metrics.completeness} />
        <MetricPill label="Connectivity" value={metrics.connectivity} />
        <MetricPill label="Compliance" value={metrics.compliance} />
      </div>
    </div>
  );
}

function MetricPill({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 px-3 py-2">
      <span className="text-[10px] uppercase tracking-wide text-zinc-500 dark:text-zinc-400">{label}</span>
      <span className="text-sm font-mono font-semibold text-zinc-900 dark:text-zinc-100">{value.toFixed(0)}%</span>
    </div>
  );
}

interface IssuesListProps {
  issues: SemanticIssue[];
}

function IssuesList({ issues }: IssuesListProps) {
  if (!issues.length) {
    return (
      <div className="px-2 py-2 text-[11px] text-emerald-700 dark:text-emerald-300">
        No semantic issues detected in this model for the current rule set.
      </div>
    );
  }

  return (
    <ul className="divide-y divide-zinc-100 dark:divide-zinc-900">
      {issues.map((issue, idx) => (
        <li key={`${issue.code}-${idx}`} className="px-2 py-1.5 text-[11px] space-y-0.5">
          <div className="flex items-center gap-1">
            <span className={cn('px-1.5 py-0.5 rounded text-[9px] font-mono uppercase', issueSeverityColor(issue))}>
              {issue.severity}
            </span>
            <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">{issue.code}</span>
            {issue.entityType && (
              <span className="ml-auto text-[10px] text-zinc-500 dark:text-zinc-400">{issue.entityType}</span>
            )}
          </div>
          <div className="text-zinc-900 dark:text-zinc-100 leading-snug">{issue.message}</div>
          {issue.recommendation && (
            <div className="text-[10px] text-zinc-600 dark:text-zinc-400">
              Recommendation: {issue.recommendation}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

interface RecommendationsPanelProps {
  recommendations: string[];
}

function RecommendationsPanel({ recommendations }: RecommendationsPanelProps) {
  if (!recommendations.length) return null;

  return (
    <div className="border border-zinc-200 dark:border-zinc-800 rounded p-2 space-y-1.5 bg-white dark:bg-zinc-950">
      <div className="text-[10px] font-bold uppercase tracking-wide text-zinc-600 dark:text-zinc-300">
        Recommendations
      </div>
      <ul className="list-disc list-inside space-y-0.5">
        {recommendations.map((rec, idx) => (
          <li key={idx} className="text-[11px] text-zinc-800 dark:text-zinc-200">
            {rec}
          </li>
        ))}
      </ul>
    </div>
  );
}

function getStatusColor(status: SemanticStatus): string {
  switch (status) {
    case 'good':
      return 'bg-emerald-500 text-emerald-950';
    case 'warning':
      return 'bg-amber-500 text-amber-950';
    case 'fail':
      return 'bg-rose-500 text-rose-950';
    default:
      return 'bg-zinc-200 text-zinc-800';
  }
}

function issueSeverityColor(issue: SemanticIssue): string {
  switch (issue.severity) {
    case 'info':
      return 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200';
    case 'warning':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200';
    case 'critical':
      return 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200';
    default:
      return 'bg-zinc-100 text-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-200';
  }
}

interface RuleListProps {
  rules: RuleDefinition[];
  ruleMap: Map<string, SemanticIssue>;
  tab: SemanticTab;
}

function RuleList({ rules, ruleMap }: RuleListProps) {
  if (!rules.length) {
    return (
      <div className="px-2 py-2 text-xs text-emerald-700 dark:text-emerald-300">
        No rules configured for this view.
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {rules.map((def) => {
        const issue = ruleMap.get(def.code);
        const statusLabel = !issue || issue.severity === 'info' ? 'PASS' : issue.severity === 'critical' ? 'FAIL' : 'WARN';

        let statusClass =
          'px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100';
        if (statusLabel === 'FAIL') {
          statusClass =
            'px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-100';
        } else if (statusLabel === 'WARN') {
          statusClass =
            'px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-100';
        }

        const subtitle =
          issue && issue.message
            ? issue.message
            : 'All elements pass this check.';

        return (
          <li
            key={def.code}
            className="flex items-center justify-between gap-3 rounded-full bg-zinc-50 hover:bg-zinc-100 dark:bg-zinc-900/70 dark:hover:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-4 py-2 text-xs"
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="font-medium text-zinc-900 dark:text-zinc-50 truncate">
                  {def.title}
                </span>
                <span className={statusClass}>{statusLabel}</span>
                <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                  {def.category}
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {subtitle}
              </p>
            </div>
            <button
              type="button"
              className="text-[11px] text-zinc-400 hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300 whitespace-nowrap"
            >
              details
            </button>
          </li>
        );
      })}
    </ul>
  );
}

