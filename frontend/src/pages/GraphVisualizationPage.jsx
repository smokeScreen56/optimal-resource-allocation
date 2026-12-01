import { useEffect, useMemo, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  MarkerType
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  FastForward,
  Eye,
  EyeOff
} from 'lucide-react';
import { allocationApi, extractErrorMessage } from '../api/client.js';
import { useAllocation } from '../context/AllocationContext.jsx';
import { FlowNetworkNode } from '../components/GraphNodes.jsx';
import { EmptyState, ErrorAlert, LoadingSpinner } from '../components/StateFeedback.jsx';

const NODE_TYPES = {
  flowNode: FlowNetworkNode
};

export function GraphVisualizationPage({ refreshKey }) {
  const { activeAllocation, selectAllocationById } = useAllocation();
  const [runs, setRuns] = useState([]);
  const [selectedRunId, setSelectedRunId] = useState(activeAllocation?._id || '');
  const [allocation, setAllocation] = useState(activeAllocation);
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showResidualEdges, setShowResidualEdges] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    allocationApi
      .list()
      .then(async (list) => {
        if (!active) return;
        setRuns(list);

        const targetId = activeAllocation?._id || list[0]?._id;
        if (!targetId) {
          setAllocation(null);
          return;
        }
        setSelectedRunId(targetId);

        if (activeAllocation && activeAllocation._id === targetId && activeAllocation.graph) {
          setAllocation(activeAllocation);
          setStepIndex(Math.max(0, (activeAllocation.steps?.length || 1) - 1));
        } else {
          const full = await selectAllocationById(targetId);
          if (active) {
            setAllocation(full);
            setStepIndex(Math.max(0, (full.steps?.length || 1) - 1));
          }
        }
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Failed to load graph visualization data'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshKey]);

  async function handleRunChange(runId) {
    setSelectedRunId(runId);
    setIsPlaying(false);
    setLoading(true);
    setError('');
    try {
      const full = await selectAllocationById(runId);
      setAllocation(full);
      setStepIndex(0);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load selected allocation run'));
    } finally {
      setLoading(false);
    }
  }

  const steps = allocation?.steps || [];
  const currentStep = steps[stepIndex] || null;
  const isFinalStep = steps.length > 0 && stepIndex === steps.length - 1;

  useEffect(() => {
    if (!isPlaying || steps.length === 0) return;
    if (stepIndex >= steps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      setStepIndex((idx) => Math.min(steps.length - 1, idx + 1));
    }, 1100);
    return () => clearTimeout(timer);
  }, [isPlaying, stepIndex, steps.length]);

  const { flowNodes, flowEdges } = useMemo(() => {
    if (!allocation?.graph) return { flowNodes: [], flowEdges: [] };

    const rawNodes = allocation.graph.nodes || [];
    const rawEdges = allocation.graph.edges || [];

    const pathEdgeSet = new Set(currentStep?.augmentingPathEdges || []);
    const matchedEdgeSet = new Set(currentStep?.matchedEdgeIds || []);
    const activeNodeSet = new Set(currentStep?.pathNodes || []);

    // Also mark nodes from dfsTraversal if pathNodes wasn't provided (Kuhn)
    if (currentStep?.dfsTraversal && activeNodeSet.size === 0) {
      for (const nid of currentStep.dfsTraversal) activeNodeSet.add(nid);
    }

    const matchedNodeIds = new Set();
    for (const eid of matchedEdgeSet) {
      const edgeObj = rawEdges.find((e) => e.id === eid);
      if (edgeObj) {
        matchedNodeIds.add(edgeObj.source);
        matchedNodeIds.add(edgeObj.target);
      }
    }

    // Group nodes by layer for crisp layered layout
    const layers = new Map();
    for (const n of rawNodes) {
      const layer = n.layer ?? 1;
      if (!layers.has(layer)) layers.set(layer, []);
      layers.get(layer).push(n);
    }

    const layerKeys = [...layers.keys()].sort((a, b) => a - b);
    const maxCount = Math.max(1, ...layerKeys.map((k) => layers.get(k).length));
    const verticalGap = maxCount > 15 ? 72 : 95;
    const totalHeight = Math.max(360, maxCount * verticalGap);

    const xPositions =
      layerKeys.length === 2
        ? { 1: 120, 2: 560 }
        : { 0: 40, 1: 280, 2: 560, 3: 840 };

    const nodes = [];
    for (const layerKey of layerKeys) {
      const list = layers.get(layerKey);
      const layerHeight = list.length * verticalGap;
      const startY = Math.max(20, (totalHeight - layerHeight) / 2);

      list.forEach((n, idx) => {
        let title = n.label;
        let subtitle = '';
        let badge = '';

        if (n.type === 'source') {
          title = 'SOURCE (S)';
          subtitle = 'Supply Pool';
        } else if (n.type === 'sink') {
          title = 'SINK (T)';
          subtitle = `Demand: ${allocation.totalCapacity}`;
        } else if (n.type === 'student') {
          title = n.studentId;
          subtitle = n.name;
          badge = matchedNodeIds.has(n.id) ? 'Matched' : 'Free';
        } else if (n.type === 'professor') {
          title = n.professorId;
          subtitle = n.name;
          badge =
            allocation.algorithm === 'kuhn'
              ? 'Cap 1'
              : `Cap ${n.capacity}`;
        }

        nodes.push({
          id: n.id,
          type: 'flowNode',
          position: {
            x: xPositions[layerKey] ?? layerKey * 240,
            y: startY + idx * verticalGap
          },
          data: {
            nodeType: n.type,
            title,
            subtitle,
            badge,
            activeInPath: activeNodeSet.has(n.id),
            matched: matchedNodeIds.has(n.id)
          }
        });
      });
    }

    const forwardFlows = currentStep?.residualState?.forwardFlows || {};
    const residualCaps = currentStep?.residualState?.residualCaps || {};

    const edges = rawEdges.map((e) => {
      const inAugmentingPath = pathEdgeSet.has(e.id);
      const isMatched = matchedEdgeSet.has(e.id);
      const flowVal = forwardFlows[e.id] ?? (isMatched ? 1 : 0);
      const capVal = e.capacity ?? 1;
      const remVal = residualCaps[e.id] ?? Math.max(0, capVal - flowVal);

      let stroke = '#cbd5e1'; // unused slate
      let strokeWidth = 1.5;
      let animated = false;
      let strokeDasharray = '4 4';
      let labelColor = '#64748b';

      if (inAugmentingPath) {
        stroke = '#f59e0b'; // amber augmenting path
        strokeWidth = 3.2;
        animated = true;
        strokeDasharray = undefined;
        labelColor = '#b45309';
      } else if (isMatched || flowVal > 0) {
        stroke = '#10b981'; // emerald active allocation/flow
        strokeWidth = 2.6;
        strokeDasharray = undefined;
        labelColor = '#047857';
      }

      const costTag =
        e.edgeType === 'student-professor' && allocation.algorithm === 'min-cost-max-flow'
          ? ` · c:${e.cost}`
          : '';
      const label =
        allocation.algorithm === 'kuhn'
          ? `${e.preferenceRank ? `#${e.preferenceRank}` : 'Elig'}${isMatched ? ' ✓' : ''}`
          : `${flowVal}/${capVal} (res:${remVal})${costTag}`;

      return {
        id: e.id,
        source: e.source,
        target: e.target,
        type: 'smoothstep',
        animated,
        label,
        labelStyle: { fontSize: 10, fontWeight: 600, fill: labelColor },
        labelBgStyle: { fill: '#ffffff', fillOpacity: 0.88 },
        style: {
          stroke,
          strokeWidth,
          strokeDasharray
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: stroke,
          width: 14,
          height: 14
        }
      };
    });

    // Add active reverse residual edges from current step when enabled
    if (showResidualEdges && currentStep?.residualState?.activeReverseEdges) {
      for (const rev of currentStep.residualState.activeReverseEdges) {
        const inPath = pathEdgeSet.has(rev.id);
        edges.push({
          id: rev.id,
          source: rev.source,
          target: rev.target,
          type: 'default',
          animated: inPath,
          label: `rev cap:${rev.residualCap}${rev.cost !== 0 ? ` c:${rev.cost}` : ''}`,
          labelStyle: { fontSize: 10, fontWeight: 600, fill: '#7c3aed' },
          labelBgStyle: { fill: '#f5f3ff', fillOpacity: 0.9 },
          style: {
            stroke: inPath ? '#f59e0b' : '#8b5cf6',
            strokeWidth: inPath ? 2.8 : 1.5,
            strokeDasharray: '6 3'
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: inPath ? '#f59e0b' : '#8b5cf6',
            width: 13,
            height: 13
          }
        });
      }
    }

    return { flowNodes: nodes, flowEdges: edges };
  }, [allocation, currentStep, showResidualEdges]);

  if (loading) return <LoadingSpinner label="Building interactive flow graph..." />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Graph &amp; Residual Network Visualization</h2>
          <p className="text-sm text-slate-500 mt-1">
            Step-by-step replay of actual algorithm executions, augmenting paths, bottlenecks, and residual updates.
          </p>
        </div>

        {runs.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedRunId}
              onChange={(e) => handleRunChange(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              {runs.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.algorithmLabel} — {r.allocatedCount}/{r.totalStudents} allocated (Cost: {r.totalCost})
                </option>
              ))}
            </select>

            {allocation?.algorithm !== 'kuhn' && (
              <button
                type="button"
                onClick={() => setShowResidualEdges((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  showResidualEdges
                    ? 'border-violet-300 bg-violet-50 text-violet-700'
                    : 'border-slate-300 bg-white text-slate-600'
                }`}
              >
                {showResidualEdges ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                Residual Edges
              </button>
            )}
          </div>
        )}
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {!allocation ? (
        <EmptyState
          title="No graph execution to visualize"
          description="Run Kuhn's, Ford-Fulkerson, or Min-Cost Max-Flow in the Allocation Engine first."
        />
      ) : (
        <>
          {/* Playback Controls + Legend */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex(0);
                }}
                disabled={stepIndex === 0}
                className="rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                title="Reset to Step 1"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex((i) => Math.max(0, i - 1));
                }}
                disabled={stepIndex === 0}
                className="rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                title="Previous Step"
              >
                <SkipBack className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (stepIndex >= steps.length - 1) setStepIndex(0);
                  setIsPlaying((p) => !p);
                }}
                disabled={steps.length <= 1}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {isPlaying ? 'Pause' : 'Play Steps'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex((i) => Math.min(steps.length - 1, i + 1));
                }}
                disabled={stepIndex >= steps.length - 1}
                className="rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                title="Next Step"
              >
                <SkipForward className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex(Math.max(0, steps.length - 1));
                }}
                disabled={isFinalStep || steps.length === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <FastForward className="h-3.5 w-3.5" />
                Final State
              </button>
              <span className="ml-2 font-mono text-xs font-semibold text-slate-700">
                Step {steps.length > 0 ? stepIndex + 1 : 0} / {steps.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-5 rounded-full bg-slate-300" />
                Unused
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-5 rounded-full bg-amber-500" />
                Augmenting Path
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-5 rounded-full bg-emerald-500" />
                Allocated / Flow
              </span>
              {allocation.algorithm !== 'kuhn' && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-5 rounded-full bg-violet-500" />
                  Residual Reverse
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-4 gap-5">
            {/* React Flow Canvas */}
            <div className="xl:col-span-3 h-[560px] rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <ReactFlow
                nodes={flowNodes}
                edges={flowEdges}
                nodeTypes={NODE_TYPES}
                fitView
                fitViewOptions={{ padding: 0.2 }}
                minZoom={0.2}
                maxZoom={2}
              >
                <Background color="#e2e8f0" gap={20} />
                <Controls />
                <MiniMap zoomable pannable className="!bg-slate-50" />
              </ReactFlow>
            </div>

            {/* Real-Time Step Execution Inspector */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div>
                  <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                    {isFinalStep ? 'Final State' : 'Execution Trace'}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 mt-2">
                    {currentStep?.type || 'Execution Summary'}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {currentStep?.description || 'Ready to inspect algorithm steps.'}
                  </p>
                </div>

                {steps.length > 1 && (
                  <div>
                    <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                      Step Scrubber
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={steps.length - 1}
                      value={stepIndex}
                      onChange={(e) => {
                        setIsPlaying(false);
                        setStepIndex(Number(e.target.value));
                      }}
                      className="w-full accent-indigo-600"
                    />
                  </div>
                )}

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Bottleneck Cap</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {currentStep?.bottleneckCapacity ?? 0}
                    </span>
                  </div>
                  {currentStep?.pathCost !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Path Unit Cost</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {currentStep.pathCost}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-500">Flow / Matches</span>
                    <span className="font-mono font-semibold text-emerald-700">
                      {currentStep?.totalFlowSoFar ?? currentStep?.matchedCount ?? allocation.totalFlow}
                    </span>
                  </div>
                  {currentStep?.totalCostSoFar !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Total Cost So Far</span>
                      <span className="font-mono font-semibold text-indigo-700">
                        {currentStep.totalCostSoFar}
                      </span>
                    </div>
                  )}
                </div>

                {currentStep?.pathNodes?.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-slate-500 mb-1">
                      Current Augmenting Path
                    </p>
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 font-mono text-[11px] text-amber-900 break-words">
                      {currentStep.pathNodes.join(' → ')}
                    </div>
                  </div>
                )}

                {currentStep?.dfsTraversal?.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-slate-500 mb-1">
                      DFS Traversal Order
                    </p>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 font-mono text-[11px] text-slate-700 max-h-28 overflow-y-auto break-words">
                      {currentStep.dfsTraversal.join(' → ')}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-500">
                Visualizing {allocation.totalStudents} students and {allocation.totalProfessors} professors ({flowEdges.length} rendered edges).
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

