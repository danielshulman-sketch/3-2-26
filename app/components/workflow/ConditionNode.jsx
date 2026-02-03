'use client';

import { memo } from 'react';
import { Handle, Position } from 'reactflow';
import { CheckCircle2, XCircle, Clock, GitBranch } from 'lucide-react';

function ConditionNode({ data, selected }) {
    const getStatusIcon = () => {
        switch (data.status) {
            case 'success':
                return <CheckCircle2 className="h-4 w-4 text-green-500" />;
            case 'error':
                return <XCircle className="h-4 w-4 text-red-500" />;
            case 'pending':
                return <Clock className="h-4 w-4 text-yellow-500" />;
            default:
                return null;
        }
    };

    return (
        <div
            className={`bg-white rounded-xl border-2 ${selected ? 'border-yellow-500 shadow-lg' : 'border-gray-200'
                } shadow-md min-w-[200px] transition-all hover:shadow-lg`}
        >
            {/* Input Handle */}
            <Handle
                type="target"
                position={Position.Top}
                className="!bg-yellow-500 !w-3 !h-3 !border-2 !border-white"
            />

            {/* Header */}
            <div className="bg-gradient-to-r from-yellow-500 to-yellow-600 text-white px-4 py-2 rounded-t-xl flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <GitBranch className="h-4 w-4" />
                    <span className="text-xs font-semibold uppercase tracking-wide">Condition</span>
                </div>
                {getStatusIcon()}
            </div>

            {/* Body */}
            <div className="px-4 py-3">
                <h3 className="font-semibold text-gray-900 text-sm mb-1">
                    {data.label || 'If/Then'}
                </h3>
                {data.description && (
                    <p className="text-xs text-gray-500">{data.description}</p>
                )}
            </div>

            {/* Output Handles - Multiple for branches */}
            <Handle
                type="source"
                position={Position.Bottom}
                id="true"
                className="!bg-green-500 !w-3 !h-3 !border-2 !border-white !left-[33%]"
            />
            <Handle
                type="source"
                position={Position.Bottom}
                id="false"
                className="!bg-red-500 !w-3 !h-3 !border-2 !border-white !left-[66%]"
            />
        </div>
    );
}

export default memo(ConditionNode);
