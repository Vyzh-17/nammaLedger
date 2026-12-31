import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, CheckCircle2 } from 'lucide-react';
import { authApi } from '../api/endpoints';
import { Button, Card } from '../components/ui/Primitives';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.forgotPassword(email);
      setSubmitted(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#141416] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-stone-900 dark:text-stone-100">Reset your password</h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            We&apos;ll send a single-use reset link if your email is registered.
          </p>
        </div>

        <Card className="p-6 sm:p-8">
          {submitted ? (
            <div className="text-center space-y-4">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
              <p className="text-sm text-stone-700 dark:text-stone-300">
                If an account exists for <strong>{email}</strong>, a password reset link has been sent.
              </p>
              <Link to="/login" className="inline-block">
                <Button variant="secondary">Back to Sign in</Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 pl-10 pr-4 py-2.5 text-sm text-stone-900 dark:text-stone-100 focus:border-[#8B1E3F] focus:outline-none focus:ring-2 focus:ring-[#8B1E3F]/20"
                  />
                </div>
              </div>
              <Button type="submit" disabled={loading} className="w-full py-2.5">
                {loading ? 'Sending link...' : 'Send Reset Link'}
              </Button>
            </form>
          )}
        </Card>

        <p className="text-center text-xs text-stone-500">
          Remembered your password?{' '}
          <Link to="/login" className="font-medium text-[#8B1E3F] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
