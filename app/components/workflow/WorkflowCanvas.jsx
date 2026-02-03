'use client';

import { useCallback, useState, useRef } from 'react';
import ReactFlow, {
    MiniMap,
    Controls,
    Background,
    useNodesState,
    useEdgesState,
    addEdge,
    Panel,
    useReactFlow,
} from 'reactflow';
import 'reactflow/dist/style.css';
import TriggerNode from './TriggerNode';
import ActionNode from './ActionNode';
import ConditionNode from './ConditionNode';

const nodeTypes = {
    trigger: TriggerNode,
    action: ActionNode,
    condition: ConditionNode,
};

export default function WorkflowCanvas({ initialNodes = [], initialEdges = [], onWorkflowChange }) {
    const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
    const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
    const [selectedNode, setSelectedNode] = useState(null);
    const reactFlowWrapper = useRef(null);
    const { screenToFlowPosition } = useReactFlow();

    const onConnect = useCallback(
        (params) => {
            const newEdges = addEdge({ ...params, animated: true, style: { stroke: '#94A3B8', strokeWidth: 2 } }, edges);
            setEdges(newEdges);
            if (onWorkflowChange) {
                onWorkflowChange({ nodes, edges: newEdges });
            }
        },
        [edges, nodes, onWorkflowChange, setEdges]
    );

    const onNodeClick = useCallback((event, node) => {
        setSelectedNode(node);
    }, []);

    const onPaneClick = useCallback(() => {
        setSelectedNode(null);
    }, []);

    const onNodesChangeHandler = useCallback((changes) => {
        onNodesChange(changes);
        if (onWorkflowChange) {
            // Delay to ensure state is updated
            setTimeout(() => {
                onWorkflowChange({ nodes, edges });
            }, 0);
        }
    }, [onNodesChange, nodes, edges, onWorkflowChange]);

    const onEdgesChangeHandler = useCallback((changes) => {
        onEdgesChange(changes);
        if (onWorkflowChange) {
            setTimeout(() => {
                onWorkflowChange({ nodes, edges });
            }, 0);
        }
    }, [onEdgesChange, nodes, edges, onWorkflowChange]);

    const onDragOver = useCallback((event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
    }, []);

    const onDrop = useCallback(
        (event) => {
            event.preventDefault();

            const type = event.dataTransfer.getData('application/reactflow');

            // check if the dropped element is valid
            if (typeof type === 'undefined' || !type) {
                return;
            }

            const data = JSON.parse(type);
            const position = screenToFlowPosition({
                x: event.clientX,
                y: event.clientY,
            });

            const newNode = {
                id: `node-${data.type}-${Date.now()}`,
                type: data.type,
                position,
                data: {
                    ...data.data,
                    label: data.label,
                    description: data.description,
                    icon: data.icon,
                },
            };

            const newNodes = nodes.concat(newNode);
            setNodes(newNodes);

            if (onWorkflowChange) {
                onWorkflowChange({ nodes: newNodes, edges });
            }
        },
        [screenToFlowPosition, nodes, setNodes, onWorkflowChange, edges]
    );

    return (
        <div className="w-full h-full" ref={reactFlowWrapper}>
            <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChangeHandler}
                onEdgesChange={onEdgesChangeHandler}
                onConnect={onConnect}
                onNodeClick={onNodeClick}
                onPaneClick={onPaneClick}
                onDrop={onDrop}
                onDragOver={onDragOver}
                nodeTypes={nodeTypes}
                fitView
                className="bg-gray-50"
                defaultEdgeOptions={{
                    animated: true,
                    style: { stroke: '#94A3B8', strokeWidth: 2 },
                }}
            >
                <Background color="#E5E7EB" gap={16} />
                <Controls className="bg-white border border-gray-200 rounded-lg shadow-sm" />
                <MiniMap
                    className="bg-white border border-gray-200 rounded-lg"
                    nodeColor={(node) => {
                        switch (node.type) {
                            case 'trigger':
                                return '#3B82F6';
                            case 'action':
                                return '#10B981';
                            case 'condition':
                                return '#F59E0B';
                            default:
                                return '#6B7280';
                        }
                    }}
                />
                <Panel position="top-left" className="bg-white border border-gray-200 rounded-lg px-4 py-2 shadow-sm">
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                        <span className="font-medium">{nodes.length}</span> nodes
                        <span className="text-gray-300">•</span>
                        <span className="font-medium">{edges.length}</span> connections
                    </div>
                </Panel>
            </ReactFlow>
        </div>
    );
}
