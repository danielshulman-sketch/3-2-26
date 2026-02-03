'use client';

import { useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { ReactFlowProvider } from 'reactflow';
import { ArrowLeft, Save, Eye, Code } from 'lucide-react';
import WorkflowCanvas from '@/components/workflow/WorkflowCanvas';
import NodePalette from '@/components/workflow/NodePalette';
import AIAssistant from '@/components/workflow/AIAssistant';

export default function WorkflowBuilderPage() {
    const router = useRouter();
    const [workflowName, setWorkflowName] = useState('New workflow');
    const [nodes, setNodes] = useState([]);
    const [edges, setEdges] = useState([]);
    const [saving, setSaving] = useState(false);
    const reactFlowInstance = useRef(null);
    let nodeIdCounter = useRef(1);

    const handleWorkflowChange = useCallback((workflowData) => {
        setNodes(workflowData.nodes);
        setEdges(workflowData.edges);
    }, []);

    const handleNodeAdd = useCallback((nodeTemplate) => {
        const id = `node-${nodeIdCounter.current++}`;
        const newNode = {
            id,
            type: nodeTemplate.type,
            position: { x: 250, y: nodes.length * 150 + 100 },
            data: {
                ...nodeTemplate.data,
                label: nodeTemplate.label,
                description: nodeTemplate.description,
                icon: nodeTemplate.icon,
            },
        };
        setNodes((nds) => [...nds, newNode]);
    }, [nodes.length]);

    const handleAIWorkflowGenerated = useCallback((workflow) => {
        if (workflow && workflow.nodes) {
            setNodes(workflow.nodes);
            setEdges(workflow.edges || []);
        }
    }, []);

    const handleSave = async () => {
        if (!workflowName.trim()) {
            alert('Please enter a workflow name');
            return;
        }

        if (nodes.length === 0) {
            alert('Please add at least one node to your workflow');
            return;
        }

        setSaving(true);
        try {
            const token = localStorage.getItem('auth_token');
            if (!token || token === 'null' || token === 'undefined') {
                alert('Please sign in to save workflows.');
                return;
            }

            // Convert visual workflow to automation format
            const automation = {
                name: workflowName,
                description: 'Created with visual workflow builder',
                triggerType: 'manual', // Default, can be enhanced
                triggerConfig: {},
                steps: nodes.map((node) => ({
                    type: node.data.actionType || node.data.triggerType || 'custom',
                    config: node.data.config || {},
                })),
                visualWorkflow: {
                    nodes,
                    edges,
                },
            };

            const res = await fetch('/api/automations', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(automation),
            });

            if (res.ok) {
                router.push('/dashboard/automations');
            } else {
                const error = await res.json();
                alert(error.error || 'Failed to save workflow');
            }
        } catch (error) {
            alert('Failed to save workflow');
        } finally {
            setSaving(false);
        }
    };

    return (
        <ReactFlowProvider>
            <div className="h-screen flex flex-col bg-gray-50">
                {/* Header */}
                <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => router.push('/dashboard/automations')}
                            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                        >
                            <ArrowLeft className="h-5 w-5 text-gray-600" />
                        </button>
                        <input
                            type="text"
                            value={workflowName}
                            onChange={(e) => setWorkflowName(e.target.value)}
                            className="text-xl font-semibold text-gray-900 bg-transparent border-none focus:outline-none focus:ring-0 px-2 py-1 rounded hover:bg-gray-50 transition-colors"
                            placeholder="Workflow name..."
                        />
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 rounded-lg text-sm text-gray-600">
                            <span className="font-medium">{nodes.length}</span> nodes
                        </div>
                        <button
                            onClick={handleSave}
                            disabled={saving}
                            className="px-6 py-2.5 bg-black text-white rounded-lg font-medium hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                        >
                            <Save className="h-4 w-4" />
                            {saving ? 'Saving...' : 'Save'}
                        </button>
                    </div>
                </div>

                {/* Main Content */}
                <div className="flex-1 flex overflow-hidden">
                    {/* Left Sidebar - Node Palette */}
                    <NodePalette onNodeAdd={handleNodeAdd} />

                    {/* Center - Canvas */}
                    <div className="flex-1 relative">
                        <WorkflowCanvas
                            initialNodes={nodes}
                            initialEdges={edges}
                            onWorkflowChange={handleWorkflowChange}
                        />
                    </div>

                    {/* Right Sidebar - AI Assistant */}
                    <div className="w-96">
                        <AIAssistant onWorkflowGenerated={handleAIWorkflowGenerated} />
                    </div>
                </div>
            </div>
        </ReactFlowProvider>
    );
}
