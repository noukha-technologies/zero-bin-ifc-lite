/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { X } from 'lucide-react';
import type { FederatedModel } from '@/store/types';
import { Button } from '@/components/ui/button';
import { VersionBridgePanel } from './properties/VersionBridgePanel';

interface VersionBridgeDialogProps {
  open: boolean;
  onClose: () => void;
  model: FederatedModel | null;
}

export function VersionBridgeDialog({ open, onClose, model }: VersionBridgeDialogProps) {
  if (!open || !model) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-[80vw] h-[80vh] max-w-6xl mx-4 bg-card border rounded-xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b bg-muted/40 shrink-0">
          <div>
            <h2 className="text-lg font-semibold">Version Bridge (IFC Migration)</h2>
            <p className="text-xs text-muted-foreground">
              Analyze schema compatibility and migration guidance for the active model.
            </p>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Content */}
        <div className="flex-1 px-6 py-4 bg-background overflow-auto">
          <VersionBridgePanel model={model} />
        </div>
      </div>
    </div>
  );
}

