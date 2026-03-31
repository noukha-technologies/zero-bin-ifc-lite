/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import type { FederatedModel } from '@/store/types';
import type { IfcDataStore } from '@ifc-lite/parser';

export interface SemanticMetadata {
  sourceVersion: string;
  projectName?: string;
  totalEntities: number;
}

export function extractSemanticMetadata(model: FederatedModel | null): SemanticMetadata {
  if (!model) {
    return {
      sourceVersion: 'Unknown',
      projectName: undefined,
      totalEntities: 0,
    };
  }

  const dataStore = model.ifcDataStore as IfcDataStore | null;
  const sourceVersion = model.schemaVersion ?? (dataStore as any)?.schemaVersion ?? 'Unknown';

  let projectName: string | undefined;
  let totalEntities = (dataStore as any)?.entityCount ?? model.maxExpressId ?? 0;

  if (dataStore?.spatialHierarchy?.project) {
    const projectId = dataStore.spatialHierarchy.project.expressId;
    const name = dataStore.entities.getName(projectId);
    if (name && String(name).trim() !== '') {
      projectName = String(name);
    }
  }

  return {
    sourceVersion: sourceVersion || 'Unknown',
    projectName,
    totalEntities: typeof totalEntities === 'number' && Number.isFinite(totalEntities) ? totalEntities : 0,
  };
}

