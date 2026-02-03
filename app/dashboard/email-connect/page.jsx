'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Mail, ArrowLeft, Loader2 } from 'lucide-react';

export default function EmailConnectPage() {
    const router = useRouter();
    const [provider, setProvider] = useState('gmail');
    const [formData, setFormData] = useState({
        email: '',
        password: '',
        imapHost: '',
        imapPort: '993',
        smtpHost: '',
        smtpPort: '587',
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const providers = {
        gmail: {
            name: 'Gmail',
            note: 'Connect your Gmail account securely with Google Sign-In.',
            isOAuth: true,
        },
        outlook: {
            name: 'Outlook/Hotmail',
            imapHost: 'outlook.office365.com',
            imapPort: '993',
            smtpHost: 'smtp.office365.com',
            smtpPort: '587',
        },
        yahoo: {
            name: 'Yahoo Mail',
            imapHost: 'imap.mail.yahoo.com',
            imapPort: '993',
            smtpHost: 'smtp.mail.yahoo.com',
            smtpPort: '587',
            note: 'You need to generate an "App Password" in Yahoo Account Security',
        },
        custom: {
            name: 'Custom IMAP/SMTP',
            imapHost: '',
            imapPort: '993',
            smtpHost: '',
            smtpPort: '587',
        },
    };

    const handleProviderChange = (newProvider) => {
        setProvider(newProvider);
        const config = providers[newProvider];
        if (!config.isOAuth) {
            setFormData({
                ...formData,
                imapHost: config.imapHost || '',
                imapPort: config.imapPort || '993',
                smtpHost: config.smtpHost || '',
                smtpPort: config.smtpPort || '587',
            });
        }
    };

    const handleGoogleConnect = async () => {
        setError('');
        setLoading(true);
        try {
            const token = localStorage.getItem('auth_token');
            const res = await fetch('/api/email/oauth/google', {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const data = await res.json();

            if (res.ok && data.authUrl) {
                window.location.href = data.authUrl;
            } else {
                setError(data.error || 'Failed to start Google connection');
                setLoading(false);
            }
        } catch (err) {
            setError('Failed to connect to Google');
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const token = localStorage.getItem('auth_token');
            const res = await fetch('/api/email/connect', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    provider,
                    ...formData,
                }),
            });

            const data = await res.json();

            if (res.ok) {
                router.push('/dashboard/email-stream?success=connected');
            } else {
                setError(data.error || 'Failed to connect email');
            }
        } catch (err) {
            setError('Failed to connect email');
        } finally {
            setLoading(false);
        }
    };

    const currentProvider = providers[provider];

    return (
        <div className="min-h-screen bg-black p-6">
            <div className="max-w-2xl mx-auto">
                {/* Header */}
                <div className="mb-8">
                    <button
                        onClick={() => router.back()}
                        className="flex items-center gap-2 text-gray-400 hover:text-white mb-4"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Back
                    </button>
                    <h1 className="text-3xl font-bold text-white mb-2">Connect Your Email</h1>
                    <p className="text-gray-400">
                        Connect your email account to start managing your inbox with AI
                    </p>
                </div>

                {/* Provider Selection */}
                <div className="bg-[#1a1a1a] rounded-2xl p-6 border border-gray-800 mb-6">
                    <h2 className="text-lg font-semibold text-white mb-4">Select Email Provider</h2>
                    <div className="grid grid-cols-2 gap-3">
                        {Object.entries(providers).map(([key, config]) => (
                            <button
                                key={key}
                                onClick={() => handleProviderChange(key)}
                                className={`p-4 rounded-xl border-2 transition-all ${provider === key
                                    ? 'border-blue-500 bg-blue-500/10'
                                    : 'border-gray-700 hover:border-gray-600'
                                    }`}
                            >
                                <div className="flex items-center gap-3">
                                    <Mail className="h-5 w-5 text-white" />
                                    <span className="text-white font-medium">{config.name}</span>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Connection Area */}
                <div className="bg-[#1a1a1a] rounded-2xl p-6 border border-gray-800">
                    <h2 className="text-lg font-semibold text-white mb-4">Credentials</h2>

                    {currentProvider.note && (
                        <div className="mb-4 p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                            <p className="text-blue-400 text-sm">{currentProvider.note}</p>
                        </div>
                    )}

                    {error && (
                        <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
                            <p className="text-red-400 text-sm">{error}</p>
                        </div>
                    )}

                    {currentProvider.isOAuth ? (
                        <div className="flex flex-col items-center justify-center py-8">
                            <button
                                onClick={handleGoogleConnect}
                                disabled={loading}
                                className="flex items-center gap-3 px-8 py-4 bg-white text-black rounded-xl font-bold text-lg hover:bg-gray-100 transition-all transform hover:scale-[1.02] shadow-xl disabled:opacity-70 disabled:cursor-not-allowed"
                            >
                                {loading ? (
                                    <Loader2 className="h-6 w-6 animate-spin" />
                                ) : (
                                    <svg className="w-6 h-6" viewBox="0 0 24 24">
                                        <path
                                            fill="#4285F4"
                                            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                                        />
                                        <path
                                            fill="#34A853"
                                            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                                        />
                                        <path
                                            fill="#FBBC05"
                                            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.84z"
                                        />
                                        <path
                                            fill="#EA4335"
                                            d="M12 4.61c1.61 0 3.09.56 4.23 1.64l3.18-3.18C17.45 1.19 14.97 0 12 0 7.7 0 3.99 2.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                                        />
                                    </svg>
                                )}
                                {loading ? 'Connecting...' : 'Sign in with Google'}
                            </button>
                            <p className="mt-4 text-sm text-gray-500">
                                You'll be redirected to Google to authorize access securely.
                            </p>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-4">
                            {/* Email */}
                            <div>
                                <label className="block text-gray-400 text-sm mb-2">Email Address</label>
                                <input
                                    type="email"
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    className="w-full px-4 py-3 bg-[#0d0d0d] border border-gray-700 rounded-xl text-white focus:border-blue-500 focus:outline-none"
                                    placeholder="your-email@example.com"
                                    required
                                />
                            </div>

                            {/* Password */}
                            <div>
                                <label className="block text-gray-400 text-sm mb-2">
                                    Password {provider !== 'custom' && '(App Password)'}
                                </label>
                                <input
                                    type="password"
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                    className="w-full px-4 py-3 bg-[#0d0d0d] border border-gray-700 rounded-xl text-white focus:border-blue-500 focus:outline-none"
                                    placeholder="••••••••"
                                    required
                                />
                            </div>

                            {/* IMAP Settings */}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-gray-400 text-sm mb-2">IMAP Host</label>
                                    <input
                                        type="text"
                                        value={formData.imapHost}
                                        onChange={(e) => setFormData({ ...formData, imapHost: e.target.value })}
                                        className="w-full px-4 py-3 bg-[#0d0d0d] border border-gray-700 rounded-xl text-white focus:border-blue-500 focus:outline-none"
                                        placeholder="imap.example.com"
                                        required
                                        disabled={provider !== 'custom'}
                                    />
                                </div>
                                <div>
                                    <label className="block text-gray-400 text-sm mb-2">IMAP Port</label>
                                    <input
                                        type="number"
                                        value={formData.imapPort}
                                        onChange={(e) => setFormData({ ...formData, imapPort: e.target.value })}
                                        className="w-full px-4 py-3 bg-[#0d0d0d] border border-gray-700 rounded-xl text-white focus:border-blue-500 focus:outline-none"
                                        required
                                        disabled={provider !== 'custom'}
                                    />
                                </div>
                            </div>

                            {/* SMTP Settings */}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-gray-400 text-sm mb-2">SMTP Host</label>
                                    <input
                                        type="text"
                                        value={formData.smtpHost}
                                        onChange={(e) => setFormData({ ...formData, smtpHost: e.target.value })}
                                        className="w-full px-4 py-3 bg-[#0d0d0d] border border-gray-700 rounded-xl text-white focus:border-blue-500 focus:outline-none"
                                        placeholder="smtp.example.com"
                                        required
                                        disabled={provider !== 'custom'}
                                    />
                                </div>
                                <div>
                                    <label className="block text-gray-400 text-sm mb-2">SMTP Port</label>
                                    <input
                                        type="number"
                                        value={formData.smtpPort}
                                        onChange={(e) => setFormData({ ...formData, smtpPort: e.target.value })}
                                        className="w-full px-4 py-3 bg-[#0d0d0d] border border-gray-700 rounded-xl text-white focus:border-blue-500 focus:outline-none"
                                        required
                                        disabled={provider !== 'custom'}
                                    />
                                </div>
                            </div>

                            {/* Submit Button */}
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full py-3 bg-white text-black rounded-xl font-semibold hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {loading ? 'Connecting...' : 'Connect Email Account'}
                            </button>
                        </form>
                    )}

                </div>

                {/* Help Text */}
                <div className="mt-6 p-4 bg-[#1a1a1a] rounded-xl border border-gray-800">
                    <h3 className="text-white font-semibold mb-2">Need Help?</h3>
                    <ul className="text-gray-400 text-sm space-y-1">
                        <li>• Gmail: Simply click "Sign in with Google" to connect securely</li>
                        <li>• Outlook: Use your regular password or App Password</li>
                        <li>• Yahoo: Generate an App Password in Account Security</li>
                        <li>• Custom: Enter your IMAP/SMTP server details</li>
                    </ul>
                </div>
            </div>
        </div>
    );
}
