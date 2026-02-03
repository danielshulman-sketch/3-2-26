'use client';

import { useState } from 'react';
import { Search, Zap, Mail, Table, Calendar, MessageSquare, FileText } from 'lucide-react';

const NODE_TEMPLATES = [
    {
        category: 'Triggers',
        nodes: [
            {
                id: 'form_submitted',
                type: 'trigger',
                icon: '📝',
                label: 'Form Launched',
                description: 'When a contact form is submitted',
                data: { triggerType: 'form_submitted' },
            },
            {
                id: 'email_received',
                type: 'trigger',
                icon: '📧',
                label: 'Email Received',
                description: 'When an email arrives',
                data: { triggerType: 'email_received' },
            },
            {
                id: 'schedule',
                type: 'trigger',
                icon: '⏰',
                label: 'Schedule',
                description: 'Run at specific times',
                data: { triggerType: 'schedule' },
            },
        ],
    },
    {
        category: 'Actions',
        nodes: [
            {
                id: 'send_email',
                type: 'action',
                icon: '✉️',
                label: 'Welcome email sent',
                description: 'Send an email',
                data: { actionType: 'send_email' },
            },
            {
                id: 'add_to_sheet',
                type: 'action',
                icon: '📊',
                label: 'Logged to Google Sheets',
                description: 'Add row to spreadsheet',
                data: { actionType: 'add_to_sheet' },
            },
            {
                id: 'slack_notification',
                type: 'action',
                icon: '💬',
                label: 'Send notification',
                description: 'Post to Slack channel',
                data: { actionType: 'slack_notification' },
            },
            {
                id: 'create_task',
                type: 'action',
                icon: '✅',
                label: 'Create Task',
                description: 'Add a new task',
                data: { actionType: 'create_task' },
            },
        ],
    },
    {
        category: 'Conditions',
        nodes: [
            {
                id: 'if_condition',
                type: 'condition',
                icon: '🔀',
                label: 'If/Then',
                description: 'Conditional branching',
                data: { conditionType: 'if_then' },
            },
        ],
    },
];

export default function NodePalette({ onNodeAdd }) {
    const [searchTerm, setSearchTerm] = useState('');
    const [expandedCategories, setExpandedCategories] = useState(['Triggers', 'Actions']);

    const toggleCategory = (category) => {
        setExpandedCategories((prev) =>
            prev.includes(category)
                ? prev.filter((c) => c !== category)
                : [...prev, category]
        );
    };

    const filteredTemplates = NODE_TEMPLATES.map((category) => ({
        ...category,
        nodes: category.nodes.filter(
            (node) =>
                node.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
                node.description.toLowerCase().includes(searchTerm.toLowerCase())
        ),
    })).filter((category) => category.nodes.length > 0);

    const handleDragStart = (event, nodeTemplate) => {
        event.dataTransfer.setData('application/reactflow', JSON.stringify(nodeTemplate));
        event.dataTransfer.effectAllowed = 'move';
    };

    return (
        <div className="w-64 bg-white border-r border-gray-200 flex flex-col h-full">
            {/* Header */}
            <div className="px-4 py-4 border-b border-gray-200">
                <h3 className="text-sm font-semibold text-gray-900 mb-3">Add Nodes</h3>
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-500"
                    />
                </div>
            </div>

            {/* Node Categories */}
            <div className="flex-1 overflow-y-auto px-4 py-2">
                {filteredTemplates.map((category) => (
                    <div key={category.category} className="mb-4">
                        <button
                            onClick={() => toggleCategory(category.category)}
                            className="w-full flex items-center justify-between px-2 py-2 hover:bg-gray-50 rounded-lg transition-colors"
                        >
                            <span className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                                {category.category}
                            </span>
                            <svg
                                className={`h-4 w-4 text-gray-400 transition-transform ${expandedCategories.includes(category.category) ? 'rotate-180' : ''
                                    }`}
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                        </button>

                        {expandedCategories.includes(category.category) && (
                            <div className="mt-2 space-y-2">
                                {category.nodes.map((node) => (
                                    <div
                                        key={node.id}
                                        draggable
                                        onDragStart={(e) => handleDragStart(e, node)}
                                        onClick={() => onNodeAdd && onNodeAdd(node)}
                                        className="flex items-start gap-3 p-3 border border-gray-200 rounded-lg cursor-move hover:border-blue-300 hover:bg-blue-50 transition-all group"
                                    >
                                        <span className="text-2xl">{node.icon}</span>
                                        <div className="flex-1 min-w-0">
                                            <h4 className="text-sm font-medium text-gray-900 truncate">
                                                {node.label}
                                            </h4>
                                            <p className="text-xs text-gray-500 line-clamp-2">
                                                {node.description}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}
