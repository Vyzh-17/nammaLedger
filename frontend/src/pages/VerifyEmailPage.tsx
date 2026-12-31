import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { authApi } from '../api/endpoints';
import { Button, Card } from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const { refreshUser } = useAuth();
  const token = searchParams.get('token');
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your email address...');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Verification token is missing.');
      return;
    }

    authApi
      .verifyEmail(token)
      .then(async () => {
        setStatus('success');
        setMessage('Your email address has been verified.');
        await refreshUser();
      })
      .catch(() => {
        setStatus('error');
        setMessage('This verification link is invalid or has expired.');
      });
  }, [token, refreshUser]);

  return (
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#141416] flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-8 text-center space-y-4">
        {status === 'success' ? (
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
        ) : status === 'error' ? (
          <AlertCircle className="mx-auto h-12 w-12 text-red-600" />
        ) : (
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-[#8B1E3F] border-t-transparent" />
        )}
        <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">Email Verification</h1>
        <p className="text-sm text-stone-600 dark:text-stone-400">{message}</p>
        <Link to="/" className="inline-block pt-2">
          <Button>Continue to Dashboard</Button>
        </Link>
      </Card>
    </div>
  );
}
