import { useState, type FormEvent } from 'react';
import { CheckCircle2, Mail, MapPin, Send } from 'lucide-react';
import { api } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';

export function ContactPage() {
  const { t } = useLanguage();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    if (!name.trim() || !email.trim() || !message.trim()) {
      setError(t('requiredFieldsError'));
      return;
    }

    setSubmitting(true);
    try {
      await api.submitContact({
        name: name.trim(),
        email: email.trim(),
        subject: 'Contact Page Inquiry',
        message: message.trim(),
      });
      setSuccess(true);
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errorGeneric'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-2">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#2B4C34] tracking-tight">
          {t('contactTitle')}
        </h1>
        <p className="text-sm sm:text-base text-[#4B6350]">{t('contactSubtitle')}</p>
      </div>

      <div className="mt-6 space-y-2.5 text-sm sm:text-base text-[#1F3524]">
        <div className="flex items-center gap-2.5">
          <Mail className="h-4 w-4 text-[#436850] shrink-0" />
          <a href="mailto:support@farm2price.in" className="font-medium hover:underline">
            {t('contactEmailValue')}
          </a>
        </div>
        <div className="flex items-center gap-2.5">
          <MapPin className="h-4 w-4 text-[#436850] shrink-0" />
          <span className="font-medium">{t('contactLocationValue')}</span>
        </div>
      </div>

      <div className="mt-8 rounded-2xl bg-white border border-[#E1E8DD] p-6 sm:p-8 shadow-xs">
        {success && (
          <div className="mb-5 flex items-center gap-2 rounded-xl bg-[#E8F5E9] border border-[#A5D6A7] px-4 py-3 text-sm font-semibold text-[#1B5E20]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{t('contactSuccess')}</span>
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-semibold text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="contact-name" className="block text-sm font-semibold text-[#16291C] mb-1.5">
              {t('contactName')}
            </label>
            <input
              id="contact-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded-xl border border-[#DCE4D7] bg-[#FAF8F2] px-4 py-2.5 text-sm text-[#12372A] focus:border-[#2E7D32] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="contact-email" className="block text-sm font-semibold text-[#16291C] mb-1.5">
              {t('contactEmail')}
            </label>
            <input
              id="contact-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded-xl border border-[#DCE4D7] bg-[#FAF8F2] px-4 py-2.5 text-sm text-[#12372A] focus:border-[#2E7D32] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="contact-message" className="block text-sm font-semibold text-[#16291C] mb-1.5">
              {t('contactMessage')}
            </label>
            <textarea
              id="contact-message"
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              className="w-full rounded-xl border border-[#DCE4D7] bg-[#FAF8F2] px-4 py-2.5 text-sm text-[#12372A] focus:border-[#2E7D32] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2E7D32] hover:bg-[#236327] px-6 py-2.5 text-sm font-bold text-white shadow-xs transition disabled:opacity-60 cursor-pointer"
          >
            <Send className="h-4 w-4" />
            <span>{submitting ? t('loading') : t('contactSubmit')}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
