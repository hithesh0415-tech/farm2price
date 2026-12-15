import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export function AdminLoginPage() {
  const { t } = useLanguage();
  const { admin, adminLoading, loginAdmin } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!adminLoading && admin) {
      navigate('/admin', { replace: true });
    }
  }, [admin, adminLoading, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError(t('requiredFieldsError'));
      return;
    }
    setSubmitting(true);
    try {
      await loginAdmin(email.trim(), password);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errorGeneric'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="rounded-3xl bg-white border border-[#D4DFD0] p-7 sm:p-8 shadow-lg">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#12372A] text-[#F4C430]">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-2xl font-extrabold text-[#12372A]">{t('adminLoginTitle')}</h1>
        <p className="mt-1.5 text-sm text-[#436850] leading-relaxed">{t('adminLoginSubtitle')}</p>

        {error && (
          <div className="mt-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="admin-email" className="block text-xs font-bold text-[#12372A] mb-1">
              {t('adminEmailLabel')}
            </label>
            <input
              id="admin-email"
              type="text"
              inputMode="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter administrator login"
              required
              className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3.5 py-2.5 text-sm text-[#12372A] focus:border-[#12372A] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-xs font-bold text-[#12372A] mb-1">
              {t('adminPasswordLabel')}
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              required
              className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3.5 py-2.5 text-sm text-[#12372A] focus:border-[#12372A] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#12372A] hover:bg-[#1E4D3B] py-3 text-sm font-bold text-white shadow-sm transition disabled:opacity-60 cursor-pointer"
          >
            <Lock className="h-4 w-4 text-[#F4C430]" />
            <span>{submitting ? t('loading') : t('adminSignInBtn')}</span>
          </button>
        </form>

        <p className="mt-5 rounded-xl bg-[#FAF8F2] border border-[#E1E8DD] p-3 text-xs text-[#436850]">
          {t('adminProtectedNotice')}
        </p>
      </div>
    </div>
  );
}
