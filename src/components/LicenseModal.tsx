/* © 2026 Автор освітнього проєкту «Історичний хронотоп» (dvdaydenko@gmail.com). Усі права захищено. */
import React, { useEffect } from 'react';
import { BookOpen, Copyright, Mail, ShieldAlert, X } from 'lucide-react';
import { LICENSE_INFO } from '../data/licenseInfo';

interface LicenseModalProps {
  open: boolean;
  onClose: () => void;
}

export function LicenseModal({ open, onClose }: LicenseModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="license-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#0F172A]/60 dark:bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-lg w-full bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-6 sm:p-7 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#2B3440] pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#EEF2FF] dark:bg-[#1C232D] text-[#4338CA] dark:text-[#E0A83B] flex items-center justify-center shrink-0">
              <Copyright className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs font-medium text-[#475569] dark:text-[#9CA3AF]">
                {LICENSE_INFO.regimeEn} · {LICENSE_INFO.year}
              </p>
              <h2
                id="license-modal-title"
                className="font-display text-xl font-bold text-[#0F172A] dark:text-[#F3F4F6]"
              >
                Авторське право та умови використання
              </h2>
            </div>
          </div>
          <button
            type="button"
            aria-label="Закрити вікно ліцензії"
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-lg text-[#475569] dark:text-[#9CA3AF] hover:bg-[#F8FAFC] dark:hover:bg-[#1C232D] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 text-sm text-[#0F172A] dark:text-[#F3F4F6] leading-relaxed">
          <p className="text-[#475569] dark:text-[#9CA3AF]">
            Усі матеріали цього освітнього вебзастосунку — включно з вихідним кодом, візуальним оформленням, інтерактивними завданнями, критеріями оцінювання та друкованими бланками — захищено авторським правом у режимі{' '}
            <strong className="text-[#0F172A] dark:text-[#F3F4F6]">
              «{LICENSE_INFO.regimeUk} ({LICENSE_INFO.regimeEn})»
            </strong>
            .
          </p>

          <div className="bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#E2E8F0] dark:border-[#2B3440] rounded-lg p-4 space-y-2.5 text-xs sm:text-sm">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-[#D97706] dark:text-[#E0A83B] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                  Заборонено без письмової згоди правовласника
                </p>
                <ul className="list-disc list-inside space-y-1 text-[#475569] dark:text-[#9CA3AF]">
                  <li>копіювання, тиражування або публікація коду, дизайну чи методичних матеріалів третіми особами;</li>
                  <li>комерційне використання, перепродаж або включення в платні курси чи збірники;</li>
                  <li>видалення повідомлень про авторське право та колонтитулів протоколів.</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="bg-[#EEF2FF]/70 dark:bg-[#1C232D] border border-[#E2E8F0] dark:border-[#2B3440] rounded-lg p-4 space-y-2 text-xs text-[#475569] dark:text-[#9CA3AF]">
            <p className="font-semibold text-[#0F172A] dark:text-[#F3F4F6] flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-[#4338CA] dark:text-[#E0A83B]" />
              Правовласник і методична основа
            </p>
            <p>
              <strong className="text-[#0F172A] dark:text-[#F3F4F6]">{LICENSE_INFO.owner}</strong> ({LICENSE_INFO.year}).
            </p>
            <p>{LICENSE_INFO.curriculumAttribution}</p>
            <p className="inline-flex items-center gap-1.5 pt-1 text-[#4338CA] dark:text-[#E0A83B] font-medium">
              <Mail className="w-3.5 h-3.5" />
              <span>{LICENSE_INFO.contactEmail}</span>
            </p>
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-[#E2E8F0] dark:border-[#2B3440]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-white dark:text-[#0E1116] bg-[#4338CA] dark:bg-[#E0A83B] rounded-lg hover:bg-[#3730A3] dark:hover:bg-[#F0B94E] transition-colors cursor-pointer"
          >
            Зрозуміло
          </button>
        </div>
      </div>
    </div>
  );
}
