/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { useState } from 'react';

/**
 * Version Bridge MVP
 *
 * Lightweight, client-side schema compatibility assistant.
 * This does NOT perform real IFC conversion — it only:
 * - reads the current model's schema version
 * - lets the user choose a target schema (IFC4, IFC4X3, IFC5)
 * - shows a heuristic compatibility score + status
 * - surfaces warnings and migration recommendations
 *
 * The logic is intentionally simple and rule-based so we can refine it later
 * without changing the UI contract.
 */

import type { SchemaVersion, FederatedModel } from '@/store/types';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

type TargetSchema = Extract<SchemaVersion, 'IFC4' | 'IFC4X3' | 'IFC5'>;

interface CompatibilityResult {
  score: number; // 0-100
  status: 'Excellent' | 'Good' | 'Moderate' | 'Risky';
  summary: string;
  warnings: string[];
  recommendations: string[];
}

function computeCompatibility(source: SchemaVersion, target: TargetSchema): CompatibilityResult {
  // Baseline: identical schema → best compatibility
  if (source === target) {
    return {
      score: 100,
      status: 'Excellent',
      summary: 'Source and target schemas are identical. No structural migration is required.',
      warnings: [],
      recommendations: [
        'Focus on data quality checks (properties, classifications, units) rather than schema mapping.',
      ],
    };
  }

  const isUpgrade =
    (source === 'IFC4' && (target === 'IFC4X3' || target === 'IFC5')) ||
    (source === 'IFC4X3' && target === 'IFC5');

  // IFC5 is explicitly treated as experimental in the MVP
  const targetIsExperimental = target === 'IFC5';

  // Heuristic scoring table
  let score = 70;
  const warnings: string[] = [];
  const recommendations: string[] = [];

  if (source === 'IFC4' && target === 'IFC4X3') {
    score = 90;
    warnings.push(
      'Certain IFC4 element/relationship patterns have been reorganized in IFC4X3 (especially infrastructure and facility-related entities).',
    );
    recommendations.push(
      'Validate spatial structure (IfcFacility / IfcFacilityPart) and re-map custom element types where needed.',
      'Review alignment, georeferencing, and civil/infrastructure entities for updated semantics.',
    );
  } else if (source === 'IFC4X3' && target === 'IFC4') {
    score = 65;
    warnings.push(
      'Downgrading from IFC4X3 to IFC4 can lose infrastructure-specific semantics (roads, rail, bridges, facilities).',
    );
    recommendations.push(
      'Identify IFC4X3-only entities and properties and decide how to flatten or approximate them in IFC4.',
      'Expect some relationships and classification structures to be collapsed or removed.',
    );
  } else if (source === 'IFC4' && target === 'IFC5') {
    score = 60;
    warnings.push(
      'IFC5 is experimental in this viewer and the schema is still evolving.',
      'Many libraries and downstream tools do not yet support IFC5 natively.',
    );
    recommendations.push(
      'Plan for an intermediate validation step to verify that downstream tooling accepts the resulting model.',
      'Budget time for updating custom property sets and classifications to IFC5 conventions.',
    );
  } else if (source === 'IFC4X3' && target === 'IFC5') {
    score = 70;
    warnings.push(
      'IFC5 support is experimental and the upgrade path from IFC4X3 is not finalized.',
    );
    recommendations.push(
      'Focus on validating infrastructure and facility entities that may gain new attributes or relationships in IFC5.',
    );
  } else if (source === 'IFC2X3' && (target === 'IFC4' || target === 'IFC4X3')) {
    score = target === 'IFC4' ? 75 : 60;
    warnings.push(
      'Upgrading from IFC2X3 can require significant mapping work for deprecated or renamed entities.',
    );
    recommendations.push(
      'Identify deprecated IFC2X3 entity/attribute names and plan explicit mappings to IFC4/IFC4X3 equivalents.',
      'Pay special attention to property sets whose schemas changed between IFC2X3 and the target version.',
    );
  } else {
    // Fallback for uncommon paths
    score = isUpgrade ? 70 : 55;
    warnings.push(
      'This schema path is less common. Expect to review entity and property mappings carefully.',
    );
    recommendations.push(
      'Start with a pilot model and run targeted validation on critical elements (load-bearing structure, MEP, core spaces).',
    );
  }

  if (targetIsExperimental) {
    warnings.push('Target schema IFC5 is treated as experimental in this Version Bridge MVP.');
  }

  const status: CompatibilityResult['status'] =
    score >= 90 ? 'Excellent' : score >= 75 ? 'Good' : score >= 60 ? 'Moderate' : 'Risky';

  const summary = isUpgrade
    ? 'This is an upgrade path. Most core geometry and spatial structure should migrate, but schema details may need review.'
    : 'This path may involve structural or semantic changes. Plan for careful review of entities, properties, and relationships.';

  return { score, status, summary, warnings, recommendations };
}

interface VersionBridgePanelProps {
  model: FederatedModel;
}

export function VersionBridgePanel({ model }: VersionBridgePanelProps) {
  const source = model.schemaVersion;

  // Clamp to supported targets for this MVP
  const supportedTargets: TargetSchema[] = ['IFC4', 'IFC4X3', 'IFC5'];
  const initialTarget: TargetSchema =
    source === 'IFC4' || source === 'IFC4X3' || source === 'IFC5' ? source : 'IFC4';

  const [target, setTarget] = useState<TargetSchema>(initialTarget);

  const result = computeCompatibility(source, target);

  const statusColor =
    result.status === 'Excellent'
      ? 'bg-emerald-500 text-emerald-950'
      : result.status === 'Good'
        ? 'bg-sky-500 text-sky-950'
        : result.status === 'Moderate'
          ? 'bg-amber-500 text-amber-950'
          : 'bg-rose-500 text-rose-950';

  const isExperimentalTarget = target === 'IFC5';

  return (
    <div className="flex flex-col h-80">
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div className="space-y-1">
          <h3 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Version Bridge
          </h3>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Explore source vs target IFC versions and understand migration implications before changing schema.
          </p>
        </div>
        <div className={cn('px-4 py-1.5 rounded-full text-xs font-mono font-bold uppercase shadow-sm', statusColor)}>
          {result.status} • {result.score.toFixed(0)}%
        </div>
      </div>

      {/* Top: source/target selectors */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Source Version (detected)
          </div>
          <div className="h-10 flex items-center px-3 rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900">
            <span className="font-mono text-sm text-zinc-900 dark:text-zinc-50">{source}</span>
          </div>
        </div>
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Target Version
          </div>
          <select
            value={target}
            onChange={(e) => setTarget(e.target.value as TargetSchema)}
            className="h-10 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-sm font-mono text-zinc-900 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-primary/70"
          >
            {supportedTargets.map((t) => (
              <option key={t} value={t}>
                {t}
                {t === 'IFC5' ? ' (experimental)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Middle: version cards row */}
      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {renderVersionCard('IFC2X3', '2006', 'Released 2006. Widely supported in traditional building projects.', [
          'Legacy projects',
          'Building models',
          'Compliance checking',
        ], source, target)}
        {renderVersionCard('IFC4', '2013', 'Released 2013. Improved geometry, materials and property sets.', [
          'Modern BIM',
          'Analysis',
          'Code checking',
        ], source, target)}
        {renderVersionCard('IFC4X3', '2022', 'Released 2022. Infrastructure extensions for roads, bridges, railways.', [
          'Infrastructure',
          'Rail / road',
          'Bridges / tunnels',
        ], source, target)}
        {renderVersionCard(
          'IFC5',
          'Future',
          'Next-generation schema. Experimental in this viewer and still evolving.',
          ['Research', 'Pilot projects', 'Early adopters'],
          source,
          target,
          true,
        )}
      </div>

      {/* Bottom banner: path summary + warnings/recommendations hint */}
      <div className="mt-6">
        <div className="rounded-md bg-zinc-100 dark:bg-zinc-900/80 border border-zinc-200 dark:border-zinc-800 px-4 py-3 text-sm text-zinc-800 dark:text-zinc-100">
          {result.summary}
        </div>
        {isExperimentalTarget && (
          <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
            IFC5 support is experimental. Always validate against downstream tools and project-specific requirements.
          </p>
        )}
      </div>
    </div>
  );
}

function renderVersionCard(
  version: TargetSchema | 'IFC2X3',
  year: string,
  blurb: string,
  tags: string[],
  source: SchemaVersion,
  target: TargetSchema,
  experimental = false,
) {
  const isSource = source === version;
  const isTarget = target === version;
  const isSelected = isSource || isTarget;

  const baseClass =
    'flex flex-col justify-between rounded-xl border px-3 py-3 text-xs transition-colors bg-white dark:bg-zinc-950';

  const selectedClass = isSelected
    ? 'border-primary/60 bg-primary/5 shadow-sm'
    : 'border-zinc-200 dark:border-zinc-800 hover:border-primary/30 hover:bg-primary/5';

  return (
    <div className={cn(baseClass, selectedClass)}>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">{version}</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
              {year}
            </span>
          </div>
          <div className="flex gap-1">
            {isSource && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-sky-100 text-sky-800 dark:bg-sky-900/60 dark:text-sky-200">
                Source
              </span>
            )}
            {isTarget && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200">
                Target
              </span>
            )}
            {experimental && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
                Experimental
              </span>
            )}
          </div>
        </div>
        <p className="text-[11px] leading-snug text-zinc-700 dark:text-zinc-300">
          {blurb}
        </p>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {tags.map((tag) => (
          <span
            key={tag}
            className="px-1.5 py-0.5 rounded-full text-[10px] bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
          >
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
}
