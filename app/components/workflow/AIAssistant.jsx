'use client';

import { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, Loader2 } from 'lucide-react';

export default function AIAssistant({ onWorkflowGenerated }) {
    const [messages, setMessages] = useState([
        {
            role: 'assistant',
            content: `Hi there,

Thank you for signing up! We're excited to have you on board. You can expect to receive the latest updates, tips, and exclusive deals directly to your inbox.

If you have any questions, feel free to reply to this email. We're here to help!

Best regards,
The Team`,
        },
    ]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const messagesEndRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const handleSend = async () => {
        if (!input.trim() || loading) return;

        const userMessage = input.trim();
        setInput('');
        setMessages((prev) => [...prev, { role: 'user', content: userMessage }]);
        setLoading(true);

        try {
            const token = localStorage.getItem('auth_token');
            const res = await fetch('/api/ai/workflow-assistant', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ message: userMessage }),
            });

            if (res.ok) {
                const data = await res.json();
                setMessages((prev) => [
                    ...prev,
                    { role: 'assistant', content: data.message, workflow: data.workflow },
                ]);
            } else {
                setMessages((prev) => [
                    ...prev,
                    {
                        role: 'assistant',
                        content: 'Sorry, I encountered an error processing your request. Please try again.',
                    },
                ]);
            }
        } catch (error) {
            setMessages((prev) => [
                ...prev,
                {
                    role: 'assistant',
                    content: 'Sorry, I encountered an error. Please check your connection and try again.',
                },
            ]);
        } finally {
            setLoading(false);
        }
    };

    const handleApplyWorkflow = (workflow) => {
        if (onWorkflowGenerated) {
            onWorkflowGenerated(workflow);
        }
    };

    return (
        <div className="flex flex-col h-full bg-white border-l border-gray-200">
            {/* Header */}
            <div className="px-6 py-4 border-b border-gray-200">
                <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="h-5 w-5 text-blue-500" />
                    <h2 className="text-lg font-semibold text-gray-900">AI Assistant</h2>
                </div>
                <p className="text-sm text-gray-500">
                    Describe your workflow in plain English
                </p>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
                {messages.map((message, index) => (
                    <div
                        key={index}
                        className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                        <div
                            className={`max-w-[85%] rounded-2xl px-4 py-3 ${message.role === 'user'
                                    ? 'bg-blue-500 text-white'
                                    : 'bg-gray-100 text-gray-900'
                                }`}
                        >
                            {message.role === 'assistant' && (
                                <div className="flex items-center gap-2 mb-2">
                                    <div className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center">
                                        <Sparkles className="h-3 w-3 text-white" />
                                    </div>
                                    <span className="text-xs font-medium text-gray-500">AI</span>
                                </div>
                            )}
                            <p className="text-sm whitespace-pre-wrap">{message.content}</p>

                            {/* Show Create Workflow button if workflow data is present */}
                            {message.workflow && (
                                <button
                                    onClick={() => handleApplyWorkflow(message.workflow)}
                                    className="mt-3 w-full px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-medium transition-colors"
                                >
                                    Create Workflow
                                </button>
                            )}
                        </div>
                    </div>
                ))}

                {loading && (
                    <div className="flex justify-start">
                        <div className="bg-gray-100 rounded-2xl px-4 py-3">
                            <Loader2 className="h-5 w-5 text-gray-400 animate-spin" />
                        </div>
                    </div>
                )}

                <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="px-6 py-4 border-t border-gray-200">
                <div className="flex items-end gap-2">
                    <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleSend();
                            }
                        }}
                        placeholder="Type here..."
                        rows={3}
                        className="flex-1 px-4 py-3 border border-gray-200 rounded-xl resize-none focus:outline-none focus:border-blue-500 text-sm"
                        disabled={loading}
                    />
                    <button
                        onClick={handleSend}
                        disabled={!input.trim() || loading}
                        className="p-3 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-xl transition-colors"
                    >
                        <Send className="h-5 w-5" />
                    </button>
                </div>
                <p className="text-xs text-gray-400 mt-2">Team here</p>
            </div>
        </div>
    );
}
