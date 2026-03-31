/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { useMemo } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useViewerStore } from '@/store';
import { cn } from '@/lib/utils';

/** Key element types to show in the main chart with fixed colors and labels. Include common subtypes so we aggregate correctly. */
const KEY_TYPES: { types: string[]; label: string; color: string }[] = [
  { types: ['IfcWall', 'IfcWallStandardCase', 'IfcWallElementedCase'], label: 'Walls', color: '#e11d48' },
  { types: ['IfcSpace'], label: 'Rooms / Spaces', color: '#2563eb' },
  { types: ['IfcDoor', 'IfcDoorStandardCase'], label: 'Doors', color: '#ca8a04' },
  { types: ['IfcWindow', 'IfcWindowStandardCase'], label: 'Windows', color: '#059669' },
  { types: ['IfcSlab', 'IfcSlabStandardCase', 'IfcSlabElementedCase'], label: 'Slabs', color: '#7c3aed' },
  { types: ['IfcBeam', 'IfcBeamStandardCase'], label: 'Beams', color: '#ea580c' },
  { types: ['IfcColumn', 'IfcColumnStandardCase'], label: 'Columns', color: '#dc2626' },
  { types: ['IfcCovering'], label: 'Coverings', color: '#65a30d' },
  { types: ['IfcStair', 'IfcStairFlight', 'IfcStairFlightType'], label: 'Stairs', color: '#0891b2' },
  { types: ['IfcRamp', 'IfcRampFlight'], label: 'Ramps', color: '#4f46e5' },
  { types: ['IfcRoof'], label: 'Roofs', color: '#b45309' },
  { types: ['IfcPlate', 'IfcPlateStandardCase'], label: 'Plates', color: '#be185d' },
  { types: ['IfcMember', 'IfcMemberStandardCase'], label: 'Members', color: '#0d9488' },
  { types: ['IfcFurnishingElement'], label: 'Furniture', color: '#a16207' },
  { types: ['IfcFlowTerminal'], label: 'Flow Terminals', color: '#0369a1' },
  { types: ['IfcBuildingElementProxy'], label: 'Proxies', color: '#64748b' },
];

/** Fallback color for "Other" types in the chart */
const OTHER_COLOR = '#94a3b8';

function computeTypeCounts(): { typeCounts: Record<string, number>; total: number; modelCount: number } {
  const state = useViewerStore.getState();
  const typeCounts: Record<string, number> = {};
  let total = 0;

  if (state.models.size > 0) {
    for (const [, model] of state.models) {
      const store = model.ifcDataStore;
      if (!store?.entities) continue;
      const n = store.entities.count;
      for (let i = 0; i < n; i++) {
        const id = store.entities.expressId[i];
        const typeName = store.entities.getTypeName(id);
        if (typeName) {
          typeCounts[typeName] = (typeCounts[typeName] ?? 0) + 1;
          total++;
        }
      }
    }
    return { typeCounts, total, modelCount: state.models.size };
  }

  const store = state.ifcDataStore;
  if (store?.entities) {
    const n = store.entities.count;
    for (let i = 0; i < n; i++) {
      const id = store.entities.expressId[i];
      const typeName = store.entities.getTypeName(id);
      if (typeName) {
        typeCounts[typeName] = (typeCounts[typeName] ?? 0) + 1;
        total++;
      }
    }
  }
  return { typeCounts, total, modelCount: store ? 1 : 0 };
}

export function AnalyticsPanel() {
  const models = useViewerStore((s) => s.models);
  const ifcDataStore = useViewerStore((s) => s.ifcDataStore);

  const { typeCounts, total, modelCount } = useMemo(() => computeTypeCounts(), [models, ifcDataStore]);

  const chartData = useMemo(() => {
    const keyTypesSet = new Set<string>();
    KEY_TYPES.forEach((k) => k.types.forEach((t) => keyTypesSet.add(t)));
    const keyBars = KEY_TYPES.map((k) => {
      const count = k.types.reduce((sum, t) => sum + (typeCounts[t] ?? 0), 0);
      return {
        type: k.types[0],
        label: k.label,
        color: k.color,
        count,
        pct: total > 0 ? (count / total) * 100 : 0,
        widthPct: 0, // set below
      };
    }).filter((b) => b.count > 0);
    const maxCount = Math.max(1, ...keyBars.map((b) => b.count));
    keyBars.forEach((b) => { b.widthPct = (b.count / maxCount) * 100; });

    let otherCount = 0;
    for (const [typeName, count] of Object.entries(typeCounts)) {
      if (!keyTypesSet.has(typeName)) otherCount += count;
    }
    if (otherCount > 0) {
      keyBars.push({
        type: 'Other',
        label: 'Other types',
        color: OTHER_COLOR,
        count: otherCount,
        pct: (otherCount / total) * 100,
        widthPct: maxCount > 0 ? (otherCount / maxCount) * 100 : 0,
      });
    }
    return keyBars.sort((a, b) => b.count - a.count);
  }, [typeCounts, total]);

  const otherTypesList = useMemo(() => {
    const keySet = new Set<string>();
    KEY_TYPES.forEach((k) => k.types.forEach((t) => keySet.add(t)));
    keySet.add('Other');
    return Object.entries(typeCounts)
      .filter(([t]) => !keySet.has(t))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 30);
  }, [typeCounts]);

  const hasData = total > 0;

  return (
    <div className="flex flex-col h-full">
      <div className="shrink-0 border-b px-3 py-2">
        <h2 className="font-semibold text-sm text-foreground">Analytics &amp; insights</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Entity counts and distribution across the loaded model(s).
        </p>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-3 space-y-5">
          {/* Summary cards */}
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border bg-card px-3 py-2.5 text-card-foreground shadow-sm">
              <div className="text-xs font-medium text-muted-foreground">Total entities</div>
              <div className="text-2xl font-bold tabular-nums text-foreground">{total.toLocaleString()}</div>
            </div>
            <div className="rounded-lg border bg-card px-3 py-2.5 text-card-foreground shadow-sm">
              <div className="text-xs font-medium text-muted-foreground">Models</div>
              <div className="text-2xl font-bold tabular-nums text-foreground">{modelCount}</div>
            </div>
          </div>

          {!hasData && (
            <p className="text-sm text-muted-foreground">Load an IFC model to see analytics.</p>
          )}

          {hasData && (
            <>
              {/* Bar chart by type */}
              <div>
                <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider mb-3">
                  Elements by type
                </h3>
                <div className="space-y-2">
                  {chartData.map((bar) => (
                    <div key={bar.type} className="flex items-center gap-2">
                      <div
                        className="shrink-0 w-2 h-2 rounded-full"
                        style={{ backgroundColor: bar.color }}
                        aria-hidden
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between text-xs gap-2">
                          <span className="font-medium text-foreground truncate">{bar.label}</span>
                          <span className="tabular-nums text-muted-foreground shrink-0">
                            {bar.count.toLocaleString()}
                            {total > 0 && (
                              <span className="ml-1 text-muted-foreground/80">
                                ({bar.pct.toFixed(1)}%)
                              </span>
                            )}
                          </span>
                        </div>
                        <div
                          className="mt-1 h-2 rounded-full overflow-hidden bg-muted"
                          role="presentation"
                        >
                          <div
                            className={cn('h-full rounded-full transition-all')}
                            style={{
                              width: `${Math.max(2, bar.widthPct)}%`,
                              backgroundColor: bar.color,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Insights list */}
              <div>
                <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider mb-2">
                  Insights
                </h3>
                <ul className="text-sm space-y-1.5 text-muted-foreground">
                  {chartData.filter((b) => b.label !== 'Other types').map((bar) => (
                    <li key={bar.type}><strong className="text-foreground">{bar.count.toLocaleString()}</strong> {bar.label.toLowerCase()}</li>
                  ))}
                  {(() => { const otherBar = chartData.find((b) => b.type === 'Other'); return otherBar && otherBar.count > 0 ? <li><strong className="text-foreground">{otherBar.count.toLocaleString()}</strong> entities in other types</li> : null; })()}
                  {Object.keys(typeCounts).length > 0 && (
                    <li><strong className="text-foreground">{Object.keys(typeCounts).length}</strong> distinct IFC types total</li>
                  )}
                </ul>
              </div>

              {/* Other types (expandable list) */}
              {otherTypesList.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider mb-2">
                    Other types
                  </h3>
                  <ul className="text-xs space-y-1 text-muted-foreground">
                    {otherTypesList.map(([typeName, count]) => (
                      <li key={typeName} className="flex justify-between gap-2">
                        <span className="truncate">{typeName}</span>
                        <span className="tabular-nums shrink-0">{count.toLocaleString()}</span>
                      </li>
                    ))}
                    {otherTypesList.length >= 30 && (
                      <li className="italic">… and more</li>
                    )}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
