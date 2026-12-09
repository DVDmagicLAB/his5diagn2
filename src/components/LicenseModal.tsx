import React, { useEffect } from 'react';
import { BookOpenCheck, Scale, ShieldCheck, X } from 'lucide-react';

interface LicenseModalProps {
  open: boolean;
  onClose: () => void;
}

export function LicenseModal({ open, onClose }: LicenseModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="license-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#1E2433]/55 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-xl w-full bg-white border border-[#E2D9C8] rounded-xl p-6 sm:p-7 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E2D9C8] pb-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#B87A28] inline-flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5" />
              Відкрита освітня ліцензія
            </p>
            <h2
              id="license-modal-title"
              className="font-display text-xl sm:text-2xl font-bold text-[#1E2433]"
            >
              Ліцензія та умови використання
            </h2>
          </div>
          <button
            type="button"
            aria-label="Закрити вікно ліцензії"
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-lg text-[#5B6478] hover:bg-[#F3EDE0] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 text-sm text-[#1E2433] leading-relaxed">
          <div className="bg-[#FBF8F1] border border-[#E2D9C8] rounded-lg p-4 space-y-1.5">
            <p className="font-semibold text-[#223A6E]">
              Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)
            </p>
            <p className="text-xs text-[#5B6478]">
              Навчальні матеріали, завдання та інтерфейс діагностувальної роботи поширюються для вільного некомерційного використання в освітньому процесі закладів загальної середньої освіти України.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5B6478] flex items-center gap-1.5">
              <BookOpenCheck className="w-3.5 h-3.5 text-[#15803D]" />
              Що дозволено вчителям і школам
            </h3>
            <ul className="space-y-1.5 text-sm text-[#1E2433]/90 list-disc list-inside">
              <li>
                <strong>Використовувати на уроках:</strong> проводити діагностувальні роботи очно, дистанційно або в змішаному форматі та друкувати бланки для учнів.
              </li>
              <li>
                <strong>Ділитися з колегами:</strong> передавати посилання й матеріали в межах шкільних методичних об’єднань.
              </li>
              <li>
                <strong>Адаптувати:</strong> змінювати або доповнювати дидактичні матеріали для потреб власного класу на умовах тієї самої ліцензії.
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5B6478] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#223A6E]" />
              Обов’язкові умови та авторство
            </h3>
            <ul className="space-y-1.5 text-sm text-[#1E2433]/90 list-disc list-inside">
              <li>
                <strong>Зазначення авторства (BY):</strong> при повторному поширенні зберігайте посилання на першоджерело та методичну основу.
              </li>
              <li>
                <strong>Некомерційне використання (NC):</strong> заборонено продаж матеріалів або використання застосунку в комерційних платних продуктах без згоди автора.
              </li>
              <li>
                <strong>Поширення на тих самих умовах (SA):</strong> похідні розробки мають поширюватися під ліцензією CC BY-NC-SA 4.0.
              </li>
            </ul>
          </div>

          <div className="pt-3 border-t border-[#E2D9C8] text-xs text-[#5B6478] space-y-1">
            <p>
              <strong>Методична основа:</strong> модельна навчальна програма «Вступ до історії України та громадянської освіти. 5 клас» (НУШ), Розділ ІІ «Історичний час і простір», за підручником І. Щупака (опорний рік: 2026).
            </p>
            <p>
              <strong>Персональні дані:</strong> ПІБ, клас і результати робіт зберігаються виключно для оцінювання вчителем і не передаються стороннім сервісам.
            </p>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-[#223A6E] text-white text-sm font-semibold rounded-lg hover:bg-[#1A2D57] transition-colors cursor-pointer"
          >
            Зрозуміло
          </button>
        </div>
      </div>
    </div>
  );
}
