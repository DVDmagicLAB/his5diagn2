import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Clock,
  CloudCheck,
  Compass,
  LogIn,
  Lock,
  ShieldCheck,
  Shuffle,
  CheckCircle2,
  Hourglass,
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
      <section className="relative rounded-2xl overflow-hidden border border-[#E2D9C8] bg-[#1E2433] aspect-[16/9] sm:aspect-[21/9] max-h-[340px] w-full">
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
            className="w-full h-full bg-gradient-to-br from-[#223A6E] via-[#1B2E58] to-[#1E2433] relative overflow-hidden"
          >
            <svg
              viewBox="0 0 800 320"
              className="w-full h-full opacity-25 text-[#E8CFA0]"
              fill="none"
            >
              <circle cx="640" cy="145" r="110" stroke="currentColor" strokeWidth="1.2" strokeDasharray="4 5" />
              <circle cx="640" cy="145" r="76" stroke="currentColor" strokeWidth="1" />
              <path d="M640 35 L655 130 L750 145 L655 160 L640 255 L625 160 L530 145 L625 130 Z" fill="currentColor" opacity="0.45" />
              <path d="M0 240 Q 220 175 420 220 T 800 185" stroke="currentColor" strokeWidth="1.2" />
              <path d="M0 275 Q 250 225 460 260 T 800 230" stroke="currentColor" strokeWidth="0.9" strokeDasharray="3 4" />
            </svg>
          </div>
        )}

        {/* Measured Contrast Scrim for WCAG AA+ Text Readability */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#161C29]/92 via-[#161C29]/48 to-[#161C29]/15"
        />

        <div className="absolute inset-0 p-5 sm:p-8 flex flex-col justify-end">
          <div className="max-w-3xl space-y-2">
            <p className="text-xs font-medium text-[#F3DFBA] tracking-wide">
              5 клас НУШ · Розділ ІІ · Підручник І. Щупака · Опорний рік 2026
            </p>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-[2.35rem] font-bold text-white leading-[1.15]">
              Діагностувальна робота № 2: Історичний час і простір
            </h1>
          </div>
        </div>
      </section>

      {/* Main 2-Column Overview & Registration */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <p className="text-[15px] sm:text-base text-[#5B6478] leading-relaxed">
            Робота містить 12 завдань чотирьох рівнів (максимум 12 балів). Завдання 1–11 перевіряються автоматично (до 9 балів), а розгорнуту відповідь № 12 оцінює вчитель (до 3 балів).
          </p>

          {/* Exam Memo — Clean subtle surface, no thick left accent border */}
          <div className="bg-[#F3EDE0]/75 border border-[#E2D9C8] rounded-xl p-5 sm:p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[#1E2433] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#223A6E]" />
              Пам’ятка перед початком
            </h2>
            <ul className="space-y-2 text-sm text-[#1E2433]/85 leading-relaxed">
              <li>
                Опорний рік для всіх хронологічних задач — <strong className="font-mono-tabular font-semibold">2026</strong>.
              </li>
              <li>
                Між 1 р. до н.е. та 1 р. н.е. <strong>немає нульового року</strong> (формула: <span className="font-mono-tabular text-xs bg-white/80 px-1.5 py-0.5 rounded border border-[#E2D9C8]">рік до н.е. + рік н.е. − 1</span>).
              </li>
              <li>
                Століття записуй <strong>римськими цифрами</strong> (I, V, X, XII, XVI, XVII, XVIII).
              </li>
            </ul>
            <div className="pt-3 border-t border-[#E2D9C8] flex flex-col gap-2 text-xs text-[#5B6478]">
              <span className="inline-flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-[#B87A28] shrink-0" />
                Регламент: 40 хвилин без паузи
              </span>
              <span className="inline-flex items-center gap-2">
                <Shuffle className="w-3.5 h-3.5 text-[#223A6E] shrink-0" />
                Варіант призначається автоматично, а відповіді в № 1–6 перемішуються
              </span>
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                1 спроба на акаунт · фіксуються виходи з вкладки · копіювання та вставка в № 12 вимкнені
              </span>
            </div>
          </div>
        </div>

        {/* Right: Start Form Card with Subtle Cartographic SVG Motif */}
        <div className="lg:col-span-5 bg-white border border-[#E2D9C8] rounded-xl p-6 sm:p-7 flex flex-col justify-between relative overflow-hidden">
          {/* Subtle decorative cartographic compass rose in corner */}
          <svg
            aria-hidden="true"
            viewBox="0 0 160 160"
            className="w-36 h-36 absolute -top-8 -right-8 text-[#B87A28]/[0.09] pointer-events-none"
            fill="none"
          >
            <circle cx="80" cy="80" r="66" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 4" />
            <circle cx="80" cy="80" r="46" stroke="currentColor" strokeWidth="1" />
            <path d="M80 6 L92 68 L154 80 L92 92 L80 154 L68 92 L6 80 L68 68 Z" fill="currentColor" />
          </svg>

          <div className="relative space-y-5">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-[#B87A28]">
                <Compass className="w-3.5 h-3.5" />
                <span>Реєстрація на роботу</span>
              </div>
              <h2 className="font-display text-xl font-bold text-[#1E2433]">
                Введи свої дані
              </h2>
            </div>

            {activeDraft ? (
              <div className="bg-[#F7EFE0] border border-[#B87A28]/35 rounded-lg p-4 space-y-3">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#1E2433]">
                    Знайдено незавершену роботу
                  </p>
                  <p className="text-xs text-[#5B6478]">
                    {activeDraft.studentName} ({activeDraft.studentClass}) · {VARIANTS[activeDraft.variantId].name} · Відповідей: {activeDraft.answeredCount}/12
                  </p>
                  <p className="text-xs font-mono-tabular font-medium text-[#B87A28]">
                    Залишилось часу: {formatDuration(activeDraft.remainingSeconds)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onResumeDraft}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#223A6E] text-white text-sm font-semibold rounded-lg hover:bg-[#1A2D57] transition-colors cursor-pointer"
                >
                  Продовжити роботу
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : isLockedByAttemptLimit ? (
              <div className="bg-[#FBF8F1] border border-[#E2D9C8] rounded-lg p-5 space-y-3.5">
                <div className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#223A6E] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#1E2433]">
                      Діагностувальну роботу вже завершено
                    </p>
                    <p className="text-xs text-[#5B6478] leading-relaxed">
                      Використано спроб:{' '}
                      <span className="font-mono-tabular font-semibold text-[#1E2433]">
                        {usedAttemptsCount} із {maxAttemptsAllowed}
                      </span>
                      . Повторне проходження можливе лише після дозволу вчителя в кабінеті.
                    </p>
                  </div>
                </div>
                {mySubmissions[0] && (
                  <button
                    type="button"
                    onClick={() => onViewSubmission(mySubmissions[0])}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#223A6E] text-white text-sm font-semibold rounded-lg hover:bg-[#1A2D57] transition-colors cursor-pointer"
                  >
                    Переглянути мій результат
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {nextAttemptNumber > 1 && (
                  <div className="bg-[#15803D]/[0.08] border border-[#15803D]/30 rounded-lg px-3.5 py-2.5 text-xs text-[#14532D] font-medium">
                    Учитель дозволив перездачу — відкрито спробу № {nextAttemptNumber}.
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="studentName"
                    className="block text-sm font-semibold text-[#1E2433]"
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
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FBF8F1]/60 border border-[#D8CEBC] rounded-lg text-[#1E2433] placeholder:text-[#5B6478]/70 focus:outline-none focus:border-[#223A6E] focus:bg-white transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="studentClass"
                    className="block text-sm font-semibold text-[#1E2433]"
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
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FBF8F1]/60 border border-[#D8CEBC] rounded-lg text-[#1E2433] placeholder:text-[#5B6478]/70 focus:outline-none focus:border-[#223A6E] focus:bg-white transition-colors"
                  />
                </div>

                {/* Honor Pledge — Academic Integrity */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="honorPledge"
                    className={`flex items-start gap-2.5 p-3 rounded-lg border text-xs leading-relaxed cursor-pointer transition-colors ${
                      pledgeReminder && !pledgeAccepted
                        ? 'bg-[#B91C1C]/[0.06] border-[#B91C1C]/50 text-[#7F1D1D]'
                        : pledgeAccepted
                          ? 'bg-[#15803D]/[0.06] border-[#15803D]/35 text-[#1E2433]'
                          : 'bg-[#FBF8F1] border-[#E2D9C8] text-[#1E2433]/90 hover:border-[#223A6E]/45'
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
                      className="w-4 h-4 mt-0.5 accent-[#223A6E] shrink-0"
                    />
                    <span>
                      <strong className="font-semibold text-[#1E2433]">Обіцянка чесної роботи:</strong>{' '}
                      зобов’язуюсь виконувати роботу самостійно, без підказок, копіювання тексту та перемикання вкладок.
                    </span>
                  </label>
                  {pledgeReminder && !pledgeAccepted && (
                    <p className="text-xs text-[#B91C1C]">
                      Підтвердь обіцянку чесної роботи перед початком тесту.
                    </p>
                  )}
                </div>

                <p className="text-xs text-[#5B6478] leading-relaxed">
                  Після натискання кнопки система автоматично обере випадковий варіант (1, 2 або 3) і запустить таймер на 40 хвилин.
                </p>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#223A6E] text-white text-sm font-semibold rounded-lg hover:bg-[#1A2D57] transition-colors cursor-pointer"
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
          <div className="relative mt-6 pt-4 border-t border-[#E2D9C8]">
            {userProfile ? (
              <div className="flex items-start gap-2.5 text-xs text-[#15803D]">
                <CloudCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    Підключено до хмарного журналу
                  </p>
                  <p className="text-[#5B6478] mt-0.5">
                    {userProfile.displayName} ({userProfile.email}) — результат автоматично надішлеться вчителю.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-[#5B6478] leading-relaxed">
                  Увійди через шкільний Google-акаунт, щоб робота автоматично потрапила в журнал учителя, або проходь без входу (звіт можна скопіювати чи зберегти у PDF).
                </p>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={onGoogleSignIn}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#223A6E] bg-[#FBF8F1] border border-[#D8CEBC] rounded-lg hover:bg-[#F3EDE0] disabled:opacity-60 transition-colors cursor-pointer"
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
          <div className="flex items-center justify-between border-b border-[#E2D9C8] pb-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[#1E2433]">
                Мої здані роботи
              </h2>
              <p className="text-xs text-[#5B6478] mt-0.5">
                Тут з’явиться фінальна оцінка, щойно вчитель перевірить завдання № 12.
              </p>
            </div>
          </div>

          {loadingSubmissions ? (
            <p className="text-sm text-[#5B6478] py-4">Завантаження ваших результатів...</p>
          ) : mySubmissions.length === 0 ? (
            <div className="bg-white border border-[#E2D9C8] rounded-xl p-6 text-sm text-[#5B6478]">
              Ви ще не здавали діагностувальну роботу № 2 з цього акаунта.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {mySubmissions.map((sub) => {
                const isGraded = sub.status === 'graded';
                return (
                  <div
                    key={sub.id}
                    className="bg-white border border-[#E2D9C8] rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#5B6478]">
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
                        <p className="font-semibold text-[#1E2433]">{sub.studentName}</p>
                        <p className="font-mono-tabular text-lg font-bold text-[#223A6E]">
                          {isGraded
                            ? `${formatScoreUa(sub.totalScore)} / 12 б.`
                            : `${formatScoreUa(sub.autoScore)} / 9 б.`}
                        </p>
                      </div>

                      <div
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          isGraded ? 'text-[#15803D]' : 'text-[#B45309]'
                        }`}
                      >
                        {isGraded ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Перевірено вчителем (завд. № 12: +{formatScoreUa(sub.q12Score)} б.)</span>
                          </>
                        ) : (
                          <>
                            <Hourglass className="w-3.5 h-3.5" />
                            <span>Завдання № 12 очікує перевірки вчителя</span>
                          </>
                        )}
                      </div>

                      {sub.teacherComment && (
                        <p className="text-xs text-[#1E2433]/85 bg-[#FBF8F1] border border-[#E2D9C8] rounded-lg p-2.5 leading-relaxed">
                          <span className="font-semibold">Коментар учителя:</span> {sub.teacherComment}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onViewSubmission(sub)}
                      className="self-start text-xs font-semibold text-[#223A6E] hover:underline cursor-pointer"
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
