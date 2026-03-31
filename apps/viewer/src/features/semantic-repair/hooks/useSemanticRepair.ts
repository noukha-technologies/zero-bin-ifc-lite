/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { useEffect, useMemo, useState } from 'react';
import type { FederatedModel } from '@/store/types';
import type { SemanticHealthResult, SemanticRegion } from '../types/semanticRepair.types';
import { runSemanticRepairAnalysis } from '../services/semanticRepairService';

interface UseSemanticRepairResult {
  result: SemanticHealthResult | null;
  loading: boolean;
  error: string | null;
  region: SemanticRegion;
  setRegion: (region: SemanticRegion) => void;
}

export function useSemanticRepair(model: FederatedModel | null): UseSemanticRepairResult {
  const [region, setRegion] = useState<SemanticRegion>('Generic');
  const [result, setResult] = useState<SemanticHealthResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stableModel = useMemo(() => model, [model?.id, model?.schemaVersion]);

  useEffect(() => {
    if (!stableModel) {
      setResult(null);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const analysis = runSemanticRepairAnalysis(stableModel, { region });
      setResult(analysis);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Unknown error during semantic analysis.';
      setError(message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, [stableModel, region]);

  return {
    result,
    loading,
    error,
    region,
    setRegion,
  };
}

