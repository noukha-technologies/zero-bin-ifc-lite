/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import {
  Layers,
  FileText,
  MessageSquare,
  ClipboardCheck,
  List,
  FileCode2,
  ScanSearch,
  BarChart3,
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useViewerStore } from '@/store';
import type { DashboardPanelId } from '@/store';

const DASHBOARD_ITEMS: { id: DashboardPanelId; icon: React.ElementType; label: string }[] = [
  { id: 'hierarchy', icon: Layers, label: 'Hierarchy' },
  { id: 'properties', icon: FileText, label: 'Properties' },
  { id: 'analytics', icon: BarChart3, label: 'Analytics' },
  { id: 'bcf', icon: MessageSquare, label: 'BCF Issues' },
  { id: 'ids', icon: ClipboardCheck, label: 'IDS Validation' },
  { id: 'list', icon: List, label: 'Lists' },
  { id: 'script', icon: FileCode2, label: 'Script' },
  { id: 'lens', icon: ScanSearch, label: 'Lens' },
];

export function DashboardSidebar() {
  const activeDashboardPanel = useViewerStore((s) => s.activeDashboardPanel);
  const setActiveDashboardPanel = useViewerStore((s) => s.setActiveDashboardPanel);
  const setRightPanelCollapsed = useViewerStore((s) => s.setRightPanelCollapsed);
  const setBcfPanelVisible = useViewerStore((s) => s.setBcfPanelVisible);
  const setIdsPanelVisible = useViewerStore((s) => s.setIdsPanelVisible);
  const setListPanelVisible = useViewerStore((s) => s.setListPanelVisible);
  const setLensPanelVisible = useViewerStore((s) => s.setLensPanelVisible);
  const setScriptPanelVisible = useViewerStore((s) => s.setScriptPanelVisible);

  const handleSelect = (id: DashboardPanelId) => {
    setActiveDashboardPanel(id);
    setRightPanelCollapsed(false);
    setBcfPanelVisible(id === 'bcf');
    setIdsPanelVisible(id === 'ids');
    setListPanelVisible(id === 'list');
    setLensPanelVisible(id === 'lens');
    setScriptPanelVisible(id === 'script');
  };

  return (
    <aside
      className="flex flex-col w-14 shrink-0 border-r bg-muted/40 border-border"
      aria-label="Dashboard navigation"
    >
      <nav className="flex flex-col gap-1 p-2">
        {DASHBOARD_ITEMS.map(({ id, icon: Icon, label }) => (
          <Tooltip key={id}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => handleSelect(id)}
                className={cn(
                  'flex items-center justify-center w-10 h-10 rounded-md transition-colors',
                  activeDashboardPanel === id
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
                aria-current={activeDashboardPanel === id ? 'page' : undefined}
                aria-label={label}
              >
                <Icon className="h-5 w-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={8}>
              {label}
            </TooltipContent>
          </Tooltip>
        ))}
      </nav>
    </aside>
  );
}
