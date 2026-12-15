import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, ShieldAlert, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export function UserLoginPage() {
  const { t } = useLanguage();
  const { loginUser } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError(t('requiredFieldsError'));
      return;
    }

    setSubmitting(true);
    try {
      await loginUser(identifier.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errorGeneric'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="rounded-3xl bg-white border border-[#DCE5D8] p-7 sm:p-8 shadow-md">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EBF5EC] text-[#2E7D32]">
          <User className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-2xl font-extrabold text-[#12372A]">{t('userLoginTitle')}</h1>
        <p className="mt-1.5 text-sm text-[#436850] leading-relaxed">{t('userLoginSubtitle')}</p>

        {error && (
          <div className="mt-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="user-identifier" className="block text-xs font-bold text-[#12372A] mb-1">
              {t('usernameOrEmail')}
            </label>
            <input
              id="user-identifier"
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={t('usernamePlaceholder')}
              required
              className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3.5 py-2.5 text-sm text-[#12372A] focus:border-[#2E7D32] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="user-password" className="block text-xs font-bold text-[#12372A] mb-1">
              {t('passwordLabel')}
            </label>
            <input
              id="user-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('passwordPlaceholder')}
              required
              className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3.5 py-2.5 text-sm text-[#12372A] focus:border-[#2E7D32] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2E7D32] hover:bg-[#236327] py-3 text-sm font-bold text-white shadow-sm transition disabled:opacity-60 cursor-pointer"
          >
            <LogIn className="h-4 w-4" />
            <span>{submitting ? t('loading') : t('loginButton')}</span>
          </button>
        </form>

        <div className="mt-5 rounded-xl bg-[#FAF8F2] border border-[#E1E8DD] p-3 text-xs text-[#436850] flex items-start gap-2">
          <ShieldAlert className="h-4 w-4 text-[#2E7D32] shrink-0 mt-0.5" />
          <span>{t('userLoginNote')}</span>
        </div>

        <div className="mt-4 text-center text-xs text-[#55705D]">
          <Link to="/admin/login" className="font-semibold text-[#12372A] hover:underline">
            {t('navAdminLogin')} →
          </Link>
        </div>
      </div>
    </div>
  );
}
