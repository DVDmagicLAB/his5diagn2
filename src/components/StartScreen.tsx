/* © 2026 Автор освітнього проєкту «Історичний хронотоп» (dvdaydenko@gmail.com). Усі права захищено. */
import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  CloudCheck,
  Compass,
  Hourglass,
  Lock,
  LogIn,
  ShieldCheck,
  Shuffle,
} from 'lucide-react';
import {
  formatDuration,
  formatScoreUa,
  VARIANTS,
  type SubmissionRecord,
} from '../data/variants';
import type { UserProfileData } from '../lib/firebase';

const HERO_BANNER_SRC = `${import.meta.env.BASE_URL}src/assets/images/hero_historical_atlas_1796849282247.jpg`;

export interface ActiveDraftSummary {
  studentName: string;
  studentClass: string;
  variantId: 1 | 2 | 3;
  remainingSeconds: number;
  answeredCount: number;
}

interface StartScreenProps {
  studentName: string;
  studentClass: string;
  onChangeStudentName: (val: string) => void;
  onChangeStudentClass: (val: string) => void;
  onStartExam: () => void;
  activeDraft: ActiveDraftSummary | null;
  onResumeDraft: () => void;
  userProfile: UserProfileData | null;
  authLoading: boolean;
  onGoogleSignIn: () => void;
  mySubmissions: SubmissionRecord[];
  loadingSubmissions: boolean;
  onViewSubmission: (sub: SubmissionRecord) => void;
  hasLocalGuestResult: boolean;
  onViewLocalGuestResult: () => void;
  isLockedByAttemptLimit: boolean;
  usedAttemptsCount: number;
  maxAttemptsAllowed: number;
  nextAttemptNumber: number;
}

export function StartScreen({
  studentName,
  studentClass,
  onChangeStudentName,
  onChangeStudentClass,
  onStartExam,
  activeDraft,
  onResumeDraft,
  userProfile,
  authLoading,
  onGoogleSignIn,
  mySubmissions,
  loadingSubmissions,
  onViewSubmission,
  hasLocalGuestResult,
  onViewLocalGuestResult,
  isLockedByAttemptLimit,
  usedAttemptsCount,
  maxAttemptsAllowed,
  nextAttemptNumber,
}: StartScreenProps) {
  const [bannerImgError, setBannerImgError] = useState(false);
  const [pledgeAccepted, setPledgeAccepted] = useState(false);
  const [pledgeReminder, setPledgeReminder] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pledgeAccepted) {
      setPledgeReminder(true);
      return;
    }
    setPledgeReminder(false);
    onStartExam();
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
      {/* Panoramic Historical Atlas Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-[#2B3440] bg-[#0E1116] aspect-[16/9] sm:aspect-[21/9] max-h-[320px] w-full">
        {!bannerImgError ? (
          <img
            src={HERO_BANNER_SRC}
            alt="Ілюстрація історичного атласу України: старовинна карта з Дніпром, Карпатами, Чорним морем та латунним компасом"
            referrerPolicy="no-referrer"
            onError={() => setBannerImgError(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div
            aria-hidden="true"
            className="w-full h-full bg-gradient-to-br from-[#3730A3] via-[#1E1B4B] to-[#0E1116] relative overflow-hidden"
          >
            <svg
              viewBox="0 0 800 320"
              className="w-full h-full opacity-25 text-[#E0A83B]"
              fill="none"
            >
              <circle cx="640" cy="145" r="110" stroke="currentColor" strokeWidth="1.2" strokeDasharray="4 5" />
              <circle cx="640" cy="145" r="76" stroke="currentColor" strokeWidth="1" />
              <path d="M640 35 L655 130 L750 145 L655 160 L640 255 L625 160 L530 145 L625 130 Z" fill="currentColor" opacity="0.45" />
              <path d="M0 240 Q 220 175 420 220 T 800 185" stroke="currentColor" strokeWidth="1.2" />
            </svg>
          </div>
        )}

        {/* Measured Contrast Scrim */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0E1116]/92 via-[#0E1116]/50 to-[#0E1116]/15"
        />

        <div className="absolute inset-0 p-5 sm:p-8 flex flex-col justify-end">
          <div className="max-w-3xl space-y-2">
            <p className="text-xs font-semibold text-[#F0B94E] tracking-wide">
              5 клас НУШ · Розділ ІІ · Підручник І. Щупака · Опорний рік 2026
            </p>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-[2.3rem] font-bold text-white leading-[1.15]">
              Діагностувальна робота № 2: Історичний час і простір
            </h1>
          </div>
        </div>
      </section>

      {/* Main 2-Column Compact Action Plan & Registration */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Compact 4-Step Action Plan */}
          <div className="bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F3F4F6]">
              Короткий план дій
            </h2>
            <ol className="space-y-2.5 text-sm text-[#475569] dark:text-[#9CA3AF]">
              <li className="flex items-start gap-3">
                <span className="font-mono-tabular text-xs font-semibold text-[#4338CA] dark:text-[#E0A83B] mt-0.5 shrink-0">
                  01
                </span>
                <span>
                  Увійди через шкільний Google-акаунт (для автоматичної здачі в журнал учителя) або заповни ПІБ і клас для локального проходження.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-mono-tabular text-xs font-semibold text-[#4338CA] dark:text-[#E0A83B] mt-0.5 shrink-0">
                  02
                </span>
                <span>
                  Підтвердь обіцянку чесної роботи та натисни «Розпочати роботу» — система автоматично призначить випадковий варіант (1, 2 або 3).
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-mono-tabular text-xs font-semibold text-[#4338CA] dark:text-[#E0A83B] mt-0.5 shrink-0">
                  03
                </span>
                <span>
                  Виконай 12 завдань чотирьох рівнів (завд. 1–11 перевіряються автоматично до 9 б., завд. № 12 оцінює вчитель до 3 б.).
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-mono-tabular text-xs font-semibold text-[#4338CA] dark:text-[#E0A83B] mt-0.5 shrink-0">
                  04
                </span>
                <span>
                  Натисни «Завершити та здати роботу». За потреби в будь-який момент можна зберегти резервну копію JSON.
                </span>
              </li>
            </ol>
          </div>

          {/* Exam Memo & Core Conditions */}
          <div className="bg-[#EEF2FF]/65 dark:bg-[#1C232D] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-[#F3F4F6] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#4338CA] dark:text-[#E0A83B]" />
              Пам’ятка та основні умови
            </h2>
            <ul className="space-y-2 text-sm text-[#0F172A]/90 dark:text-[#F3F4F6]/90 leading-relaxed">
              <li>
                Опорний рік для всіх хронологічних задач —{' '}
                <strong className="font-mono-tabular font-semibold text-[#4338CA] dark:text-[#E0A83B]">
                  2026
                </strong>
                .
              </li>
              <li>
                Між 1 р. до н.е. та 1 р. н.е. <strong>немає нульового року</strong> (формула:{' '}
                <span className="font-mono-tabular text-xs bg-white dark:bg-[#161B22] px-1.5 py-0.5 rounded border border-[#E2E8F0] dark:border-[#2B3440]">
                  рік до н.е. + рік н.е. − 1
                </span>
                ).
              </li>
              <li>
                Століття записуй <strong>римськими цифрами</strong> (I, V, X, XII, XVI, XVII, XVIII).
              </li>
            </ul>
            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#2B3440] flex flex-col gap-2 text-xs text-[#475569] dark:text-[#9CA3AF]">
              <span className="inline-flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-[#D97706] dark:text-[#E0A83B] shrink-0" />
                Суворий регламент: 40 хвилин без паузи (чернетка зберігається локально)
              </span>
              <span className="inline-flex items-center gap-2">
                <Shuffle className="w-3.5 h-3.5 text-[#4338CA] dark:text-[#E0A83B] shrink-0" />
                Варіант призначається автоматично, а відповіді в № 1–6 перемішуються
              </span>
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-[#059669] dark:text-[#34D399] shrink-0" />
                1 спроба на акаунт · фіксуються виходи з вкладки · копіювання та вставка в № 12 вимкнені
              </span>
            </div>
          </div>
        </div>

        {/* Right: Registration Card */}
        <div className="lg:col-span-5 bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-6 sm:p-7 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#4338CA] dark:text-[#E0A83B]">
                <Compass className="w-3.5 h-3.5" />
                <span>Реєстрація на роботу</span>
              </div>
              <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-[#F3F4F6]">
                Введи свої дані
              </h2>
            </div>

            {activeDraft ? (
              <div className="bg-[#EEF2FF]/70 dark:bg-[#1C232D] border border-[#4338CA]/30 dark:border-[#E0A83B]/40 rounded-lg p-4 space-y-3">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#0F172A] dark:text-[#F3F4F6]">
                    Знайдено незавершену роботу
                  </p>
                  <p className="text-xs text-[#475569] dark:text-[#9CA3AF]">
                    {activeDraft.studentName} ({activeDraft.studentClass}) · {VARIANTS[activeDraft.variantId].name} · Відповідей: {activeDraft.answeredCount}/12
                  </p>
                  <p className="text-xs font-mono-tabular font-semibold text-[#D97706] dark:text-[#E0A83B]">
                    Залишилось часу: {formatDuration(activeDraft.remainingSeconds)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onResumeDraft}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#4338CA] dark:bg-[#E0A83B] text-white dark:text-[#0E1116] text-sm font-semibold rounded-lg hover:bg-[#3730A3] dark:hover:bg-[#F0B94E] transition-colors cursor-pointer"
                >
                  Продовжити роботу
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : isLockedByAttemptLimit ? (
              <div className="bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#E2E8F0] dark:border-[#2B3440] rounded-lg p-5 space-y-3.5">
                <div className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#4338CA] dark:text-[#E0A83B] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-[#0F172A] dark:text-[#F3F4F6]">
                      Діагностувальну роботу вже завершено
                    </p>
                    <p className="text-xs text-[#475569] dark:text-[#9CA3AF] leading-relaxed">
                      Використано спроб:{' '}
                      <span className="font-mono-tabular font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                        {usedAttemptsCount} із {maxAttemptsAllowed}
                      </span>
                      . Повторне проходження можливе лише після дозволу вчителя в кабінеті.
                    </p>
                  </div>
                </div>
                {mySubmissions[0] ? (
                  <button
                    type="button"
                    onClick={() => onViewSubmission(mySubmissions[0])}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#4338CA] dark:bg-[#E0A83B] text-white dark:text-[#0E1116] text-sm font-semibold rounded-lg hover:bg-[#3730A3] dark:hover:bg-[#F0B94E] transition-colors cursor-pointer"
                  >
                    Переглянути мій результат
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : hasLocalGuestResult ? (
                  <button
                    type="button"
                    onClick={onViewLocalGuestResult}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#4338CA] dark:bg-[#E0A83B] text-white dark:text-[#0E1116] text-sm font-semibold rounded-lg hover:bg-[#3730A3] dark:hover:bg-[#F0B94E] transition-colors cursor-pointer"
                  >
                    Переглянути мій результат (PDF / JSON)
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : null}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {nextAttemptNumber > 1 && (
                  <div className="bg-[#059669]/10 border border-[#059669]/30 rounded-lg px-3.5 py-2.5 text-xs text-[#059669] dark:text-[#34D399] font-semibold">
                    Учитель дозволив перездачу — відкрито спробу № {nextAttemptNumber}.
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="studentName"
                    className="block text-sm font-semibold text-[#0F172A] dark:text-[#F3F4F6]"
                  >
                    Прізвище та ім’я
                  </label>
                  <input
                    id="studentName"
                    type="text"
                    required
                    maxLength={120}
                    value={studentName}
                    onChange={(e) => onChangeStudentName(e.target.value)}
                    placeholder="Наприклад: Коваленко Софія"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#E2E8F0] dark:border-[#2B3440] rounded-lg text-[#0F172A] dark:text-[#F3F4F6] placeholder:text-[#64748B] dark:placeholder:text-[#9CA3AF]/70 focus:outline-none focus:border-[#4338CA] dark:focus:border-[#E0A83B] focus:bg-white dark:focus:bg-[#161B22] transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="studentClass"
                    className="block text-sm font-semibold text-[#0F172A] dark:text-[#F3F4F6]"
                  >
                    Клас
                  </label>
                  <input
                    id="studentClass"
                    type="text"
                    required
                    maxLength={30}
                    value={studentClass}
                    onChange={(e) => onChangeStudentClass(e.target.value)}
                    placeholder="5-А"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#E2E8F0] dark:border-[#2B3440] rounded-lg text-[#0F172A] dark:text-[#F3F4F6] placeholder:text-[#64748B] dark:placeholder:text-[#9CA3AF]/70 focus:outline-none focus:border-[#4338CA] dark:focus:border-[#E0A83B] focus:bg-white dark:focus:bg-[#161B22] transition-colors"
                  />
                </div>

                {/* Honor Pledge — Academic Integrity */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="honorPledge"
                    className={`flex items-start gap-2.5 p-3 rounded-lg border text-xs leading-relaxed cursor-pointer transition-colors ${
                      pledgeReminder && !pledgeAccepted
                        ? 'bg-[#DC2626]/[0.07] border-[#DC2626]/50 text-[#DC2626] dark:text-[#F87171]'
                        : pledgeAccepted
                          ? 'bg-[#059669]/[0.08] border-[#059669]/40 text-[#0F172A] dark:text-[#F3F4F6]'
                          : 'bg-[#F8FAFC] dark:bg-[#1C232D] border-[#E2E8F0] dark:border-[#2B3440] text-[#475569] dark:text-[#9CA3AF] hover:border-[#4338CA]/50 dark:hover:border-[#E0A83B]/50'
                    }`}
                  >
                    <input
                      id="honorPledge"
                      type="checkbox"
                      checked={pledgeAccepted}
                      onChange={(e) => {
                        setPledgeAccepted(e.target.checked);
                        if (e.target.checked) setPledgeReminder(false);
                      }}
                      className="w-4 h-4 mt-0.5 accent-[#4338CA] dark:accent-[#E0A83B] shrink-0"
                    />
                    <span>
                      <strong className="font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                        Обіцянка чесної роботи:
                      </strong>{' '}
                      зобов’язуюсь виконувати роботу самостійно, без підказок, копіювання тексту та перемикання вкладок.
                    </span>
                  </label>
                  {pledgeReminder && !pledgeAccepted && (
                    <p className="text-xs text-[#DC2626] dark:text-[#F87171]">
                      Підтвердь обіцянку чесної роботи перед початком тесту.
                    </p>
                  )}
                </div>

                <p className="text-xs text-[#475569] dark:text-[#9CA3AF] leading-relaxed">
                  Після натискання кнопки система автоматично обере випадковий варіант (1, 2 або 3) і запустить таймер на 40 хвилин.
                </p>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#4338CA] dark:bg-[#E0A83B] text-white dark:text-[#0E1116] text-sm font-semibold rounded-lg hover:bg-[#3730A3] dark:hover:bg-[#F0B94E] transition-colors cursor-pointer"
                >
                  {nextAttemptNumber > 1
                    ? `Розпочати перездачу (Спроба № ${nextAttemptNumber})`
                    : 'Розпочати роботу'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>

          {/* Cloud Gradebook Connection Status */}
          <div className="mt-6 pt-4 border-t border-[#E2E8F0] dark:border-[#2B3440]">
            {userProfile ? (
              <div className="flex items-start gap-2.5 text-xs text-[#059669] dark:text-[#34D399]">
                <CloudCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Підключено до хмарного журналу</p>
                  <p className="text-[#475569] dark:text-[#9CA3AF] mt-0.5">
                    {userProfile.displayName} ({userProfile.email}) — результат автоматично надішлеться вчителю.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-[#475569] dark:text-[#9CA3AF] leading-relaxed">
                  Увійди через шкільний Google-акаунт, щоб робота автоматично потрапила в журнал учителя, або проходь без входу (результат можна зберегти у PDF або JSON).
                </p>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={onGoogleSignIn}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#4338CA] dark:text-[#E0A83B] bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#E2E8F0] dark:border-[#2B3440] rounded-lg hover:bg-[#EEF2FF] dark:hover:bg-[#252E3B] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  {authLoading ? 'Підключення...' : 'Увійти через Google для здачі в журнал'}
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Student's Previous Cloud Submissions (if signed in) */}
      {userProfile && (
        <section className="space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#2B3440] pb-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-[#F3F4F6]">
                Мої здані роботи
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#9CA3AF] mt-0.5">
                Тут з’явиться фінальна оцінка, щойно вчитель перевірить завдання № 12.
              </p>
            </div>
          </div>

          {loadingSubmissions ? (
            <p className="text-sm text-[#475569] dark:text-[#9CA3AF] py-4">
              Завантаження ваших результатів...
            </p>
          ) : mySubmissions.length === 0 ? (
            <div className="bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-6 text-sm text-[#475569] dark:text-[#9CA3AF]">
              Ви ще не здавали діагностувальну роботу № 2 з цього акаунта.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {mySubmissions.map((sub) => {
                const isGraded = sub.status === 'graded';
                return (
                  <div
                    key={sub.id}
                    className="bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#475569] dark:text-[#9CA3AF]">
                        <span>
                          {VARIANTS[sub.variantId].name} · Спроба № {sub.attemptNumber} · {sub.studentClass}
                        </span>
                        <span className="font-mono-tabular">
                          {sub.submittedAt
                            ? sub.submittedAt.toLocaleDateString('uk-UA', {
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                              })
                            : ''}
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between gap-3">
                        <p className="font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                          {sub.studentName}
                        </p>
                        <p className="font-mono-tabular text-lg font-bold text-[#4338CA] dark:text-[#E0A83B]">
                          {isGraded
                            ? `${formatScoreUa(sub.totalScore)} / 12 б.`
                            : `${formatScoreUa(sub.autoScore)} / 9 б.`}
                        </p>
                      </div>

                      <div
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          isGraded
                            ? 'text-[#059669] dark:text-[#34D399]'
                            : 'text-[#D97706] dark:text-[#E0A83B]'
                        }`}
                      >
                        {isGraded ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              Перевірено вчителем (завд. № 12: +{formatScoreUa(sub.q12Score)} б.)
                            </span>
                          </>
                        ) : (
                          <>
                            <Hourglass className="w-3.5 h-3.5" />
                            <span>Завдання № 12 очікує перевірки вчителя</span>
                          </>
                        )}
                      </div>

                      {sub.teacherComment && (
                        <p className="text-xs text-[#0F172A] dark:text-[#F3F4F6] bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#E2E8F0] dark:border-[#2B3440] rounded-lg p-2.5 leading-relaxed">
                          <span className="font-semibold">Коментар учителя:</span> {sub.teacherComment}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onViewSubmission(sub)}
                      className="self-start text-xs font-semibold text-[#4338CA] dark:text-[#E0A83B] hover:underline cursor-pointer"
                    >
                      Переглянути розбір відповідей →
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
