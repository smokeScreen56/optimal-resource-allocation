import { Handle, Position } from '@xyflow/react';

export function FlowNetworkNode({ data }) {
  const { nodeType, title, subtitle, badge, activeInPath, matched } = data;

  const palette = {
    source: 'border-indigo-600 bg-indigo-600 text-white shadow-md',
    sink: 'border-emerald-700 bg-emerald-700 text-white shadow-md',
    student: matched
      ? 'border-emerald-500 bg-emerald-50 text-slate-900'
      : 'border-slate-300 bg-white text-slate-900',
    professor: matched
      ? 'border-indigo-500 bg-indigo-50 text-slate-900'
      : 'border-slate-300 bg-white text-slate-900'
  };

  const ringClass = activeInPath ? 'ring-4 ring-amber-400/60 border-amber-500' : '';

  return (
    <div
      className={`min-w-[148px] max-w-[185px] rounded-xl border-2 px-3 py-2 text-xs transition-all ${
        palette[nodeType] || palette.student
      } ${ringClass}`}
    >
      {nodeType !== 'source' && (
        <Handle type="target" position={Position.Left} className="!w-2.5 !h-2.5 !bg-slate-400" />
      )}
      <div className="flex items-center justify-between gap-1.5">
        <span className="font-mono font-bold truncate">{title}</span>
        {badge && (
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold shrink-0 ${
              nodeType === 'source' || nodeType === 'sink'
                ? 'bg-white/20 text-white'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {badge}
          </span>
        )}
      </div>
      {subtitle && (
        <p
          className={`mt-0.5 text-[11px] truncate ${
            nodeType === 'source' || nodeType === 'sink' ? 'text-white/85' : 'text-slate-500'
          }`}
        >
          {subtitle}
        </p>
      )}
      {nodeType !== 'sink' && (
        <Handle type="source" position={Position.Right} className="!w-2.5 !h-2.5 !bg-slate-400" />
      )}
    </div>
  );
}

