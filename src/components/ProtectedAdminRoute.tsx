import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export function ProtectedAdminRoute({ children }: { children: React.ReactNode }) {
  const { admin, adminLoading } = useAuth();
  const { t } = useLanguage();

  if (adminLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm font-semibold text-[#436850]">
        {t('loading')}
      </div>
    );
  }

  if (!admin) {
    return <Navigate to="/admin/login" replace />;
  }

  return <>{children}</>;
}
