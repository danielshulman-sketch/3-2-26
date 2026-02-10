'use client';

export default function TermsPage() {
    return (
        <div className="max-w-5xl mx-auto px-6 py-12">
            <h1 className="text-4xl font-sora font-bold text-black dark:text-white mb-4">
                Terms of Service
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mb-8">
                <strong>Last Updated:</strong> February 10, 2026
            </p>

            <div className="prose prose-lg dark:prose-invert max-w-none space-y-8">
                {/* 1. Acceptance */}
                <section>
                    <h2 className="text-2xl font-sora font-bold text-black dark:text-white mb-4">1. Acceptance of Terms</h2>
                    <p className="text-gray-700 dark:text-gray-300">
                        By accessing and using Operon ("we," "us," or "our"), you accept and agree to be bound by the terms and provision of this agreement. In addition, when using these particular services, you shall be subject to any posted guidelines or rules applicable to such services.
                    </p>
                    <p className="text-gray-700 dark:text-gray-300 mt-3">
                        If you do not agree to these terms, please do not use our service.
                    </p>
                </section>

                {/* 2. Description of Service */}
                <section>
                    <h2 className="text-2xl font-sora font-bold text-black dark:text-white mb-4">2. Description of Service</h2>
                    <p className="text-gray-700 dark:text-gray-300">
                        Operon is an AI-powered business automation and workflow management platform. We provide tools for automating tasks, managing emails, integrating with third-party services, and enhancing productivity through artificial intelligence.
                    </p>
                </section>

                {/* 3. User Accounts */}
                <section>
                    <h2 className="text-2xl font-sora font-bold text-black dark:text-white mb-4">3. User Accounts</h2>
                    <ul className="list-disc pl-6 space-y-2 text-gray-700 dark:text-gray-300">
                        <li>You must provide accurate and complete information when creating an account.</li>
                        <li>You are solely responsible for the activity that occurs on your account.</li>
                        <li>You must keep your account password secure.</li>
                        <li>You must notify us immediately of any breach of security or unauthorized use of your account.</li>
                    </ul>
                </section>

                {/* 4. Acceptable Use */}
                <section>
                    <h2 className="text-2xl font-sora font-bold text-black dark:text-white mb-4">4. Acceptable Use Policy</h2>
                    <p className="text-gray-700 dark:text-gray-300 mb-3">
                        You agree not to use the Service to:
                    </p>
                    <ul className="list-disc pl-6 space-y-2 text-gray-700 dark:text-gray-300">
                        <li>Violate any local, state, national, or international law or regulation.</li>
                        <li>Transmit any material that is abusive, harassing, tortious, defamatory, vulgar, pornographic, libelous, invasive of another's privacy, hateful, or racially, ethnically, or otherwise objectionable.</li>
                        <li>Transmit any unsolicited or unauthorized advertising, promotional materials, junk mail, spam, chain letters, pyramid schemes, or any other form of solicitation.</li>
                        <li>Transmit any material that contains software viruses or any other computer code, files, or programs designed to interrupt, destroy, or limit the functionality of any computer software or hardware or telecommunications equipment.</li>
                        <li>Interfere with or disrupt the Service or servers or networks connected to the Service.</li>
                    </ul>
                </section>

                {/* 5. Intellectual Property */}
                <section>
                    <h2 className="text-2xl font-sora font-bold text-black dark:text-white mb-4">5. Intellectual Property</h2>
                    <p className="text-gray-700 dark:text-gray-300">
                        The Service and its original content, features, and functionality are and will remain the exclusive property of Operon and its licensors. The Service is protected by copyright, trademark, and other laws of both the United Kingdom and foreign countries. Our trademarks and trade dress may not be used in connection with any product or service without the prior written consent of Operon.
                    </p>
                </section>

                {/* 6. Third-Party Services */}
                <section>
                    <h2 className="text-2xl font-sora font-bold text-black dark:text-white mb-4">6. Third-Party Services</h2>
                    <p className="text-gray-700 dark:text-gray-300">
                        Our Service may contain links to third-party web sites or services that are not owned or controlled by Operon. We have no control over, and assume no responsibility for, the content, privacy policies, or practices of any third-party web sites or services. You further acknowledge and agree that Operon shall not be responsible or liable, directly or indirectly, for any damage or loss caused or alleged to be caused by or in connection with use of or reliance on any such content, goods or services available on or through any such web sites or services.
                    </p>
                </section>

                {/* 7. Termination */}
                <section>
                    <h2 className="text-2xl font-sora font-bold text-black dark:text-white mb-4">7. Termination</h2>
                    <p className="text-gray-700 dark:text-gray-300">
                        We may terminate or suspend your account immediately, without prior notice or liability, for any reason whatsoever, including without limitation if you breach the Terms. Upon termination, your right to use the Service will immediately cease.
                    </p>
                </section>

                {/* 8. Limitation of Liability */}
                <section>
                    <h2 className="text-2xl font-sora font-bold text-black dark:text-white mb-4">8. Limitation of Liability</h2>
                    <p className="text-gray-700 dark:text-gray-300">
                        In no event shall Operon, nor its directors, employees, partners, agents, suppliers, or affiliates, be liable for any indirect, incidental, special, consequential or punitive damages, including without limitation, loss of profits, data, use, goodwill, or other intangible losses, resulting from (i) your access to or use of or inability to access or use the Service; (ii) any conduct or content of any third party on the Service; (iii) any content obtained from the Service; and (iv) unauthorized access, use or alteration of your transmissions or content, whether based on warranty, contract, tort (including negligence) or any other legal theory, whether or not we have been informed of the possibility of such damage, and even if a remedy set forth herein is found to have failed of its essential purpose.
                    </p>
                </section>

                {/* 9. Disclaimer */}
                <section>
                    <h2 className="text-2xl font-sora font-bold text-black dark:text-white mb-4">9. Disclaimer</h2>
                    <p className="text-gray-700 dark:text-gray-300">
                        Your use of the Service is at your sole risk. The Service is provided on an "AS IS" and "AS AVAILABLE" basis. The Service is provided without warranties of any kind, whether express or implied, including, but not limited to, implied warranties of merchantability, fitness for a particular purpose, non-infringement or course of performance.
                    </p>
                </section>

                {/* 10. Governing Law */}
                <section>
                    <h2 className="text-2xl font-sora font-bold text-black dark:text-white mb-4">10. Governing Law</h2>
                    <p className="text-gray-700 dark:text-gray-300">
                        These Terms shall be governed and construed in accordance with the laws of the United Kingdom, without regard to its conflict of law provisions.
                    </p>
                </section>

                {/* 11. Changes */}
                <section>
                    <h2 className="text-2xl font-sora font-bold text-black dark:text-white mb-4">11. Changes to Terms</h2>
                    <p className="text-gray-700 dark:text-gray-300">
                        We reserve the right, at our sole discretion, to modify or replace these Terms at any time. If a revision is material we will try to provide at least 30 days notice prior to any new terms taking effect. What constitutes a material change will be determined at our sole discretion.
                    </p>
                </section>

                {/* 12. Contact Us */}
                <section>
                    <h2 className="text-2xl font-sora font-bold text-black dark:text-white mb-4">12. Contact Us</h2>
                    <p className="text-gray-700 dark:text-gray-300">
                        If you have any questions about these Terms, please contact us at <a href="mailto:support@operon.uk" className="text-blue-600 dark:text-blue-400 underline">support@operon.uk</a>.
                    </p>
                </section>
            </div>
        </div>
    );
}
