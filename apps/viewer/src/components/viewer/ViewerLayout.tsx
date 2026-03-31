/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { useEffect, useRef, useState } from 'react';
import { Panel, Group as PanelGroup, Separator as PanelResizeHandle } from 'react-resizable-panels';
import type { PanelImperativeHandle } from 'react-resizable-panels';
import { TooltipProvider } from '@/components/ui/tooltip';
import { MainToolbar } from './MainToolbar';
import { DashboardSidebar } from './DashboardSidebar';
import { HierarchyPanel } from './HierarchyPanel';
import { PropertiesPanel } from './PropertiesPanel';
import { StatusBar } from './StatusBar';
import { ViewportContainer } from './ViewportContainer';
import { KeyboardShortcutsDialog, useKeyboardShortcutsDialog } from './KeyboardShortcutsDialog';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useViewerStore } from '@/store';
import { EntityContextMenu } from './EntityContextMenu';
import { HoverTooltip } from './HoverTooltip';
import { BCFPanel } from './BCFPanel';
import { IDSPanel } from './IDSPanel';
import { LensPanel } from './LensPanel';
import { ListPanel } from './lists/ListPanel';
import { ScriptPanel } from './ScriptPanel';
import { AnalyticsPanel } from './AnalyticsPanel';
import { CommandPalette } from './CommandPalette';

export function ViewerLayout() {
  // Initialize keyboard shortcuts
  useKeyboardShortcuts();
  const shortcutsDialog = useKeyboardShortcutsDialog();

  // Command palette state
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  // Ctrl+K / Cmd+K to open command palette
  useEffect(() => {
    const handler = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Initialize theme on mount
  const theme = useViewerStore((s) => s.theme);
  const isMobile = useViewerStore((s) => s.isMobile);
  const setIsMobile = useViewerStore((s) => s.setIsMobile);
  const rightPanelCollapsed = useViewerStore((s) => s.rightPanelCollapsed);
  const setRightPanelCollapsed = useViewerStore((s) => s.setRightPanelCollapsed);
  const setActiveDashboardPanel = useViewerStore((s) => s.setActiveDashboardPanel);
  const activeDashboardPanel = useViewerStore((s) => s.activeDashboardPanel);
  const bcfPanelVisible = useViewerStore((s) => s.bcfPanelVisible);
  const setBcfPanelVisible = useViewerStore((s) => s.setBcfPanelVisible);
  const idsPanelVisible = useViewerStore((s) => s.idsPanelVisible);
  const setIdsPanelVisible = useViewerStore((s) => s.setIdsPanelVisible);
  const listPanelVisible = useViewerStore((s) => s.listPanelVisible);
  const setListPanelVisible = useViewerStore((s) => s.setListPanelVisible);
  const lensPanelVisible = useViewerStore((s) => s.lensPanelVisible);
  const setLensPanelVisible = useViewerStore((s) => s.setLensPanelVisible);
  const scriptPanelVisible = useViewerStore((s) => s.scriptPanelVisible);
  const setScriptPanelVisible = useViewerStore((s) => s.setScriptPanelVisible);

  const rightPanelRef = useRef<PanelImperativeHandle>(null);

  // Sync store state → right Panel collapse/expand on desktop
  useEffect(() => {
    const panel = rightPanelRef.current;
    if (!panel) return;
    if (rightPanelCollapsed && !panel.isCollapsed()) panel.collapse();
    else if (!rightPanelCollapsed && panel.isCollapsed()) panel.expand();
  }, [rightPanelCollapsed]);

  const containerRef = useRef<HTMLDivElement>(null);

  // Detect mobile viewport
  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (mobile) setRightPanelCollapsed(true);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, [setIsMobile, setRightPanelCollapsed]);

  // Keep DOM class in sync when theme changes (initial class is set by inline script in index.html)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);


  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex flex-col h-screen w-screen overflow-hidden bg-background text-foreground">
        {/* Keyboard Shortcuts Dialog */}
        <KeyboardShortcutsDialog open={shortcutsDialog.open} onClose={shortcutsDialog.close} />

        {/* Global Overlays */}
        <EntityContextMenu />
        <HoverTooltip />
        <CommandPalette open={commandPaletteOpen} onOpenChange={setCommandPaletteOpen} />

        {/* Main Toolbar */}
        <MainToolbar onShowShortcuts={shortcutsDialog.toggle} />

        {/* Main Content Area - Desktop Layout */}
        {!isMobile && (
          <div ref={containerRef} className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 min-h-0 flex">
              <DashboardSidebar />

              {/* Analytics = separate full page (no viewer) */}
              {activeDashboardPanel === 'analytics' ? (
                <div className="flex-1 min-h-0 min-w-0 overflow-hidden">
                  <AnalyticsPanel />
                </div>
              ) : (
                /* Sidebar | viewport (top) | content panel (bottom) */
                <div className="flex-1 min-h-0 min-w-0">
                  <PanelGroup orientation="vertical" className="h-full">
                    <Panel id="viewport-panel" defaultSize={50} minSize={10} maxSize={90}>
                      <div className="h-full w-full overflow-hidden">
                        <ViewportContainer />
                      </div>
                    </Panel>
                    <PanelResizeHandle className="h-1.5 bg-border hover:bg-primary/50 active:bg-primary/70 transition-colors cursor-row-resize" />
                    <Panel
                      id="right-panel"
                      defaultSize={50}
                      minSize={10}
                      maxSize={90}
                      collapsible
                      collapsedSize={0}
                      panelRef={rightPanelRef}
                      onResize={() => {
                        const collapsed = rightPanelRef.current?.isCollapsed() ?? false;
                        if (collapsed !== rightPanelCollapsed) setRightPanelCollapsed(collapsed);
                      }}
                    >
                      <div className="h-full w-full min-h-0 overflow-auto panel-container">
                        {activeDashboardPanel === 'hierarchy' && <HierarchyPanel />}
                        {activeDashboardPanel === 'properties' && <PropertiesPanel />}
                        {activeDashboardPanel === 'bcf' && <BCFPanel onClose={() => setBcfPanelVisible(false)} />}
                        {activeDashboardPanel === 'ids' && <IDSPanel onClose={() => setIdsPanelVisible(false)} />}
                        {activeDashboardPanel === 'list' && <ListPanel onClose={() => setListPanelVisible(false)} />}
                        {activeDashboardPanel === 'script' && <ScriptPanel onClose={() => setScriptPanelVisible(false)} />}
                        {activeDashboardPanel === 'lens' && <LensPanel onClose={() => setLensPanelVisible(false)} />}
                      </div>
                    </Panel>
                  </PanelGroup>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Main Content Area - Mobile Layout */}
        {isMobile && (
          <div className="flex-1 min-h-0 relative">
            {/* Analytics = full page (no viewer) */}
            {activeDashboardPanel === 'analytics' ? (
              <div className="h-full w-full overflow-auto">
                <AnalyticsPanel />
              </div>
            ) : (
              <>
                <div className="h-full w-full">
                  <ViewportContainer />
                </div>
                {!rightPanelCollapsed && (
                  <div className="absolute inset-x-0 bottom-0 h-[50vh] bg-background border-t rounded-t-xl shadow-xl z-40 animate-in slide-in-from-bottom">
                    <div className="flex items-center justify-between p-2 border-b">
                      <span className="font-medium text-sm">
                        {activeDashboardPanel === 'hierarchy' && 'Hierarchy'}
                        {activeDashboardPanel === 'properties' && 'Properties'}
                        {activeDashboardPanel === 'bcf' && 'BCF Issues'}
                        {activeDashboardPanel === 'ids' && 'IDS Validation'}
                        {activeDashboardPanel === 'list' && 'Lists'}
                        {activeDashboardPanel === 'script' && 'Script'}
                        {activeDashboardPanel === 'lens' && 'Lens'}
                      </span>
                      <button
                        className="p-1 hover:bg-muted rounded"
                        onClick={() => setRightPanelCollapsed(true)}
                      >
                        <span className="sr-only">Close</span>
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                    <div className="h-[calc(50vh-48px)] overflow-auto">
                      {activeDashboardPanel === 'hierarchy' && <HierarchyPanel />}
                      {activeDashboardPanel === 'properties' && <PropertiesPanel />}
                      {activeDashboardPanel === 'bcf' && <BCFPanel onClose={() => setBcfPanelVisible(false)} />}
                      {activeDashboardPanel === 'ids' && <IDSPanel onClose={() => setIdsPanelVisible(false)} />}
                      {activeDashboardPanel === 'list' && <ListPanel onClose={() => setListPanelVisible(false)} />}
                      {activeDashboardPanel === 'script' && <ScriptPanel onClose={() => setScriptPanelVisible(false)} />}
                      {activeDashboardPanel === 'lens' && <LensPanel onClose={() => setLensPanelVisible(false)} />}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Mobile dashboard buttons */}
            <div className="absolute bottom-4 left-4 right-4 flex justify-center gap-2 z-30 flex-wrap">
              {(['hierarchy', 'properties', 'analytics', 'bcf', 'ids', 'list', 'script', 'lens'] as const).map((panel) => (
                <button
                  key={panel}
                  className="px-3 py-1.5 bg-primary text-primary-foreground rounded-full shadow-lg text-xs font-medium capitalize"
                  onClick={() => {
                    setActiveDashboardPanel(panel);
                    setRightPanelCollapsed(false);
                    setBcfPanelVisible(panel === 'bcf');
                    setIdsPanelVisible(panel === 'ids');
                    setListPanelVisible(panel === 'list');
                    setLensPanelVisible(panel === 'lens');
                    setScriptPanelVisible(panel === 'script');
                  }}
                >
                  {panel === 'hierarchy' ? 'Tree' : panel === 'properties' ? 'Props' : panel === 'analytics' ? 'Stats' : panel === 'list' ? 'Lists' : panel.charAt(0).toUpperCase() + panel.slice(1)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Status Bar */}
        <StatusBar />
      </div>
    </TooltipProvider>
  );
}
