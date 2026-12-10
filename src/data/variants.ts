export interface Level1Question {
  id: string;
  text: string;
  options: [string, string, string, string];
  correct: number;
}

export interface Q7Item {
  label: string;
  answer: string;
}

export interface Q8Item {
  text: string;
  correctPos: number; // 1..4
}

export interface Q9Definition {
  code: 'А' | 'Б' | 'В' | 'Г';
  text: string;
}

export interface Q10Task {
  label: string;
  answer: number;
  formula: string;
}

export interface Q12Data {
  prompt: string;
  modelAnswer: string;
  criteria: [string, string, string];
}

export interface VariantData {
  id: 1 | 2 | 3;
  name: string;
  shortTopics: string;
  level1: Level1Question[];
  q7: {
    prompt: string;
    items: [Q7Item, Q7Item];
  };
  q8: {
    prompt: string;
    items: [Q8Item, Q8Item, Q8Item, Q8Item];
  };
  q9: {
    prompt: string;
    terms: [string, string, string];
    defs: [Q9Definition, Q9Definition, Q9Definition, Q9Definition];
    correct: [string, string, string];
  };
  q10: {
    prompt: string;
    tasks: [Q10Task, Q10Task];
  };
  q11: {
    prompt: string;
    statements: [string, string, string, string, string];
    correctIndices: [number, number, number];
  };
  q12: Q12Data;
}

export type CriterionScore = 0 | 0.5 | 1;

export interface StudentAnswers {
  q1to6: [number, number, number, number, number, number]; // -1 if unanswered, else 0..3
  q7: [string, string];
  q8: [number, number, number, number]; // ordered indices of q8.items
  q8Interacted: boolean;
  q9: [string, string, string]; // '' or 'А'|'Б'|'В'|'Г'
  q10: [string, string]; // raw string input so empty != 0
  q11: number[]; // up to 3 selected indices (0..4)
  q12: string;
}

export interface QuestionFeedbackItem {
  questionNum: number;
  points: number;
  maxPoints: number;
  status: 'ok' | 'partial' | 'err';
  message: string;
}

export interface GradedResult {
  autoScore: number;
  questionScores: number[]; // length 11 (Q1..Q11)
  feedback: QuestionFeedbackItem[];
}

export interface AiEvaluationResponse {
  criteriaScores: [CriterionScore, CriterionScore, CriterionScore];
  criteriaNotes: [string, string, string];
  totalSuggested: number;
  teacherSummary: string;
  studentEncouragement: string;
}

export interface SubmissionRecord {
  id: string;
  studentUid: string;
  studentName: string;
  studentClass: string;
  variantId: 1 | 2 | 3;
  attemptNumber: number;
  tabSwitchCount: number;
  awaySeconds: number;
  pasteAttemptCount: number;
  durationSeconds: number;
  autoScore: number;
  q1to6: number[];
  q7: string[];
  q8: number[];
  q9: string[];
  q10: string[];
  q11: number[];
  questionScores: number[];
  q12Answer: string;
  status: 'pending_q12' | 'graded';
  q12CriteriaScores: [CriterionScore, CriterionScore, CriterionScore];
  q12Score: number;
  totalScore: number;
  teacherComment: string;
  aiFeedback: string;
  aiCriteriaScores: [CriterionScore, CriterionScore, CriterionScore];
  gradedBy: string;
  submittedAt: Date | null;
  gradedAt: Date | null;
  importedFromBackup?: boolean;
  importNote?: string;
}

export const EXAM_DURATION_SECONDS = 40 * 60; // 40 minutes, uninterrupted, no pause
export const OPTION_LETTERS = ['А', 'Б', 'В', 'Г'] as const;

export const VARIANTS: Record<1 | 2 | 3, VariantData> = {
  1: {
    id: 1,
    name: 'Варіант 1',
    shortTopics: 'Хрещення Русі (988), Рим (753 до н.е.), правила контурної карти, зміни довкілля.',
    level1: [
      {
        id: 'q1',
        text: '1. Скільки років становить одне тисячоліття?',
        options: ['10 років', '100 років', '1000 років', '365 років'],
        correct: 2,
      },
      {
        id: 'q2',
        text: '2. Який календар є сучасним міжнародним і використовується сьогодні в Україні?',
        options: ['Юліанський', 'Григоріанський', 'Давньоєгипетський', 'Місячний'],
        correct: 1,
      },
      {
        id: 'q3',
        text: '3. Як називається блок на історичній карті, де пояснено значення всіх умовних позначень і кольорів?',
        options: ['Масштаб', 'Легенда карти', 'Атлас', 'Портолан'],
        correct: 1,
      },
      {
        id: 'q4',
        text: '4. Хто із картографів XVI ст. уперше назвав збірку карт «атласом»?',
        options: ['Геродот', 'Гійом де Боплан', 'Герард Меркатор', 'Клавдій Птолемей'],
        correct: 2,
      },
      {
        id: 'q5',
        text: '5. Що з переліченого є сталим (природним, майже незмінним) об’єктом історичної карти?',
        options: ['Державний кордон', 'Річка Дніпро', 'Напрямок військового походу', 'Межі історичної держави'],
        correct: 1,
      },
      {
        id: 'q6',
        text: '6. Який історико-етнографічний регіон України славиться Карпатськими горами, трембітами та вівчарством?',
        options: ['Полісся', 'Слобожанщина', 'Гуцульщина (Карпати)', 'Таврія'],
        correct: 2,
      },
    ],
    q7: {
      prompt: '7. Визнач століття (запиши РИМСЬКИМИ цифрами, наприклад: X або XVII):',
      items: [
        { label: 'а) 988 р. (Хрещення Русі-України)', answer: 'X' },
        { label: 'б) 1700 р. (увага: граничний рік на 00!)', answer: 'XVII' },
      ],
    },
    q8: {
      prompt: '8. Розташуй події у хронологічній послідовності (1 — найдавніша, 4 — найближча):',
      items: [
        { text: '1991 р. — проголошення незалежності України', correctPos: 4 },
        { text: '753 р. до н.е. — заснування міста Рим', correctPos: 1 },
        { text: '1152 р. — перша літописна згадка міста Глухова', correctPos: 3 },
        { text: '490 р. до н.е. — Марафонська битва у Давній Греції', correctPos: 2 },
      ],
    },
    q9: {
      prompt: '9. Установи відповідність між поняттям та його поясненням:',
      terms: ['1. Лінія часу', '2. Портолан', '3. Контурна карта'],
      defs: [
        { code: 'А', text: 'А) Давня морська навігаційна карта узбережжя та портів' },
        { code: 'Б', text: 'Б) Робоча карта без підписів для самостійного нанесення об’єктів' },
        { code: 'В', text: 'В) Графічне зображення плину історичного часу у вигляді стрілки з датами' },
        { code: 'Г', text: 'Г) Календар для обчислення фаз Місяця' },
      ],
      correct: ['В', 'А', 'Б'],
    },
    q10: {
      prompt: '10. Розв’яжи 2 хронологічні задачі (опорний рік — 2026 р., нульового року немає! Введи лише число):',
      tasks: [
        {
          label: 'А) Скільки років минуло у 2026 р. від Хрещення Русі-України (988 р.)?',
          answer: 1038,
          formula: '2026 − 988 = 1038',
        },
        {
          label: 'Б) Скільки повних років минуло від заснування Рима (753 р. до н.е.) до 2026 р. н.е.?',
          answer: 2778,
          formula: '753 + 2026 − 1 = 2778',
        },
      ],
    },
    q11: {
      prompt: '11. Обери рівно ТРИ правильні правила оформлення контурної карти:',
      statements: [
        '1. Роботу починаємо із заповнення рамки легенди.',
        '2. Області найзручніше зафарбовувати яскравими фломастерами.',
        '3. Назви міст підписуємо друкованими горизонтальними літерами.',
        '4. Назви річок підписуємо уздовж їхньої течії синім кольором.',
        '5. Назви міст можна писати вертикально або догори дригом.',
      ],
      correctIndices: [0, 2, 3],
    },
    q12: {
      prompt:
        '12. Як діяльність людини змінює довкілля та історичний простір? Наведи 1 позитивний приклад, 1 негативний приклад та 1 пораду, як школярі можуть берегти природу свого краю (3–4 речення).',
      modelAnswer:
        'Люди змінюють природу, коли будують міста, дороги та обробляють поля. Позитивний приклад — створення заповідників, висадження лісів і парків, використання сонячної енергії. Негативний приклад — забруднення річок і повітря, вирубування лісів, засмічення. Школярі можуть берегти природу, сортуючи сміття, економлячи воду й висаджуючи дерева.',
      criteria: [
        'Наведено 1 доречний позитивний приклад впливу людини на довкілля (1 б.)',
        'Наведено 1 доречний негативний приклад впливу людини на довкілля (1 б.)',
        'Запропоновано конкретну пораду, як школярі можуть берегти природу свого краю (1 б.)',
      ],
    },
  },

  2: {
    id: 2,
    name: 'Варіант 2',
    shortTopics: 'Назва «Україна» (1187), Олімпійські ігри (776 до н.е.), карта Боплана, «очі історії».',
    level1: [
      {
        id: 'q1',
        text: '1. Скільки років становить одне століття?',
        options: ['10 років', '50 років', '100 років', '1000 років'],
        correct: 2,
      },
      {
        id: 'q2',
        text: '2. Що означає скорочення «до н.е.» на історичній лінії часу?',
        options: [
          'До початку навчання',
          'До нашої ери (до Різдва Христового)',
          'До нашого етапу',
          'До нової епохи',
        ],
        correct: 1,
      },
      {
        id: 'q3',
        text: '3. Як називається збірка різних тематичних карт, об’єднаних у книжку?',
        options: ['Глобус', 'Хронологічна таблиця', 'Атлас', 'Пунсон'],
        correct: 2,
      },
      {
        id: 'q4',
        text: '4. Який французький інженер у XVII ст. створив докладну «Спеціальну карту України» (де південь був угорі)?',
        options: ['Герард Меркатор', 'Гійом Левассер де Боплан', 'Юлій Цезар', 'Нестор Літописець'],
        correct: 1,
      },
      {
        id: 'q5',
        text: '5. Що з переліченого є змінним об’єктом історичної карти?',
        options: ['Чорне море', 'Карпатські гори', 'Кордони держав', 'Річка Дністер'],
        correct: 2,
      },
      {
        id: 'q6',
        text: '6. Який історико-етнографічний регіон України розташований на півночі, багатий на ліси, болота та річки?',
        options: ['Полісся', 'Причорномор’я', 'Крим', 'Буковина'],
        correct: 0,
      },
    ],
    q7: {
      prompt: '7. Визнач століття (запиши РИМСЬКИМИ цифрами, наприклад: XII або XVIII):',
      items: [
        { label: 'а) 1187 р. (перша літописна згадка назви «Україна»)', answer: 'XII' },
        { label: 'б) 1800 р. (увага: граничний рік на 00!)', answer: 'XVIII' },
      ],
    },
    q8: {
      prompt: '8. Розташуй події у хронологічній послідовності (1 — найдавніша, 4 — найближча):',
      items: [
        { text: '1996 р. — ухвалення Конституції України', correctPos: 4 },
        { text: '776 р. до н.е. — перші Олімпійські ігри в Давній Греції', correctPos: 1 },
        { text: '1648 р. — початок війни під проводом Б. Хмельницького', correctPos: 3 },
        { text: '500 р. до н.е. — розквіт скіфського Басівського городища', correctPos: 2 },
      ],
    },
    q9: {
      prompt: '9. Установи відповідність між поняттям та його поясненням:',
      terms: ['1. Ера', '2. Легенда карти', '3. Цифрова карта'],
      defs: [
        { code: 'А', text: 'А) Сучасна електронна карта на смартфоні чи ПК із пошуком і GPS' },
        { code: 'Б', text: 'Б) Початковий момент, від якого ведуть відлік років у літочисленні' },
        { code: 'В', text: 'В) Перелік і пояснення умовних знаків, використаних на карті' },
        { code: 'Г', text: 'Г) Різьблення на бивні мамонта' },
      ],
      correct: ['Б', 'В', 'А'],
    },
    q10: {
      prompt: '10. Розв’яжи 2 хронологічні задачі (опорний рік — 2026 р., нульового року немає! Введи лише число):',
      tasks: [
        {
          label: 'А) Скільки років минуло у 2026 р. від першої згадки назви «Україна» (1187 р.)?',
          answer: 839,
          formula: '2026 − 1187 = 839',
        },
        {
          label: 'Б) Скільки повних років минуло від перших Олімпійських ігор (776 р. до н.е.) до 2026 р. н.е.?',
          answer: 2801,
          formula: '776 + 2026 − 1 = 2801',
        },
      ],
    },
    q11: {
      prompt: '11. Обери рівно ТРИ правильні твердження про історичний час і простір:',
      statements: [
        '1. Між 1 роком до н.е. та 1 роком н.е. немає нульового року.',
        '2. Дати до нашої ери рахують у зворотному порядку (від більшого до меншого).',
        '3. Сонце й Місяць не впливали на створення давніх календарів.',
        '4. На історичній карті події зображають за допомогою умовних знаків.',
        '5. 1800 рік — це початок XIX століття.',
      ],
      correctIndices: [0, 1, 3],
    },
    q12: {
      prompt:
        '12. Чому історичну карту називають «очима історії»? Наведи 2 приклади того, про що ми дізнаємося з історичних карт України, та поясни, чим цифрова карта зручніша за паперову (3–4 речення).',
      modelAnswer:
        'Історичну карту називають «очима історії», бо вона наочно показує, де відбувалися події минулого. З карт України ми дізнаємося, як змінювалися назви наших земель і кордони, де стояли давні міста та якими шляхами відбувалися походи. Цифрова карта зручніша за паперову, бо її можна масштабувати, швидко знаходити об’єкти та прокладати маршрути через GPS.',
      criteria: [
        'Пояснено зміст вислову «очі історії» (наочне відтворення місця подій минулого) (1 б.)',
        'Наведено 2 приклади відомостей, які можна дізнатися з історичних карт України (1 б.)',
        'Названо переваги цифрової карти над паперовою (масштабування, пошук, GPS тощо) (1 б.)',
      ],
    },
  },

  3: {
    id: 3,
    name: 'Варіант 3',
    shortTopics: 'Глухів (1152, 1708), Ольвія (647 до н.е.), Слобожанщина, традиції регіонів.',
    level1: [
      {
        id: 'q1',
        text: '1. Скільки століть уміщує одне тисячоліття?',
        options: ['5 століть', '10 століть', '100 століть', '12 століть'],
        correct: 1,
      },
      {
        id: 'q2',
        text: '2. Який народ створив один із найдавніших сонячних календарів, пов’язаний із розливами річки Ніл?',
        options: ['Давні єгиптяни', 'Вікінги', 'Козаки', 'Римляни'],
        correct: 0,
      },
      {
        id: 'q3',
        text: '3. Яким умовним знаком на історичній карті зазвичай позначають місце важливої битви?',
        options: ['Синьою лінією', 'Перехрещеними мечами', 'Зеленим кружечком', 'Пунктиром'],
        correct: 1,
      },
      {
        id: 'q4',
        text: '4. Яка найдавніша знахідка на території України (Черкащина) вважається прообразом первісної карти місцевості?',
        options: [
          'Портолан Чорного моря',
          'Карта на бивні мамонта з Межиріча',
          'Атлас Меркатора',
          'Глобус Бегайма',
        ],
        correct: 1,
      },
      {
        id: 'q5',
        text: '5. Що з переліченого є сталим (природним) об’єктом на карті України?',
        options: ['Столиця держави', 'Межі області', 'Азовське море', 'Назва вулиці'],
        correct: 2,
      },
      {
        id: 'q6',
        text: '6. Який регіон України розташований на сході/північному сході (Харківщина, частина Сумщини) і походить від назви «слобода»?',
        options: ['Волинь', 'Галичина', 'Слобожанщина', 'Закарпаття'],
        correct: 2,
      },
    ],
    q7: {
      prompt: '7. Визнач століття (запиши РИМСЬКИМИ цифрами, наприклад: XVI або XVIII):',
      items: [
        { label: 'а) 1708 р. (Глухів стає гетьманською столицею)', answer: 'XVIII' },
        { label: 'б) 1600 р. (увага: граничний рік на 00!)', answer: 'XVI' },
      ],
    },
    q8: {
      prompt: '8. Розташуй події у хронологічній послідовності (1 — найдавніша, 4 — найближча):',
      items: [
        { text: '1939 р. — утворення Сумської області', correctPos: 4 },
        { text: '647 р. до н.е. — заснування грецького міста Ольвія', correctPos: 1 },
        { text: '1256 р. — перша згадка міста Львова', correctPos: 3 },
        { text: '44 р. до н.е. — загибель Юлія Цезаря в Римі', correctPos: 2 },
      ],
    },
    q9: {
      prompt: '9. Установи відповідність між поняттям та його поясненням:',
      terms: ['1. Хронологія', '2. Історико-етнографічний регіон', '3. Масштаб'],
      defs: [
        { code: 'А', text: 'А) Число, що показує, у скільки разів зменшено відстані на карті' },
        { code: 'Б', text: 'Б) Наука про вимірювання історичного часу та послідовність подій' },
        { code: 'В', text: 'В) Територія зі схожими природними умовами, побутом і традиціями' },
        { code: 'Г', text: 'Г) Список усіх дат народження правителів' },
      ],
      correct: ['Б', 'В', 'А'],
    },
    q10: {
      prompt: '10. Розв’яжи 2 хронологічні задачі (опорний рік — 2026 р., нульового року немає! Введи лише число):',
      tasks: [
        {
          label: 'А) Скільки років минуло у 2026 р. від першої літописної згадки Глухова (1152 р.)?',
          answer: 874,
          formula: '2026 − 1152 = 874',
        },
        {
          label: 'Б) Скільки повних років минуло від заснування Ольвії (647 р. до н.е.) до 2026 р. н.е.?',
          answer: 2672,
          formula: '647 + 2026 − 1 = 2672',
        },
      ],
    },
    q11: {
      prompt: '11. Обери рівно ТРИ правильні твердження про роботу з картами та часом:',
      statements: [
        '1. На контурній карті території зафарбовуємо кольоровими олівцями блідим тоном.',
        '2. Назви міст підписують друкованими літерами горизонтально праворуч від пунсона.',
        '3. Автомобільний шлях між містами зазвичай довший за пряму лінію на карті.',
        '4. 1600 рік належить до XVII століття.',
        '5. Історична карта показує лише сучасну погоду й температуру повітря.',
      ],
      correctIndices: [0, 1, 2],
    },
    q12: {
      prompt:
        '12. Поясни, чому в різних історико-етнографічних регіонах України (Поділля, Волинь, Слобожанщина, Карпати тощо) склалися свої особливі традиції, і чому важливо поважати традиції свого й інших регіонів (3–4 речення).',
      modelAnswer:
        'У різних регіонах України склалися особливі традиції через різні природні умови (гори, ліси, степи) та історичні події. У Карпатах розвинулося вівчарство й різьблення, а на Слобожанщині — козацькі звичаї та землеробство. Важливо знати й поважати традиції всіх регіонів, бо це розмаїття збагачує українську культуру та об’єднує народ.',
      criteria: [
        'Пояснено причини відмінностей традицій (природні умови, історичний розвиток) (1 б.)',
        'Наведено хоча б один конкретний приклад регіону України та його традиції/занять (1 б.)',
        'Обґрунтовано важливість поваги до традицій свого й інших регіонів для єдності культури (1 б.)',
      ],
    },
  },
};

export function createEmptyAnswers(): StudentAnswers {
  return {
    q1to6: [-1, -1, -1, -1, -1, -1],
    q7: ['', ''],
    q8: [0, 1, 2, 3],
    q8Interacted: false,
    q9: ['', '', ''],
    q10: ['', ''],
    q11: [],
    q12: '',
  };
}

export function pickRandomVariantId(): 1 | 2 | 3 {
  const pool: (1 | 2 | 3)[] = [1, 2, 3];
  return pool[Math.floor(Math.random() * pool.length)];
}

export const DEFAULT_Q1TO6_OPTION_ORDER: number[][] = Array.from({ length: 6 }, () => [0, 1, 2, 3]);

export function generateShuffledOptionMatrix(): number[][] {
  return Array.from({ length: 6 }, () => {
    const arr = [0, 1, 2, 3];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  });
}

export function normalizeRoman(str: string): string {
  return str
    .trim()
    .toUpperCase()
    .replace(/Х/g, 'X')
    .replace(/І/g, 'I')
    .replace(/С/g, 'C')
    .replace(/М/g, 'M')
    .replace(/[^IVXLC]/g, '');
}

export function getUnansweredQuestionNumbers(answers: StudentAnswers): number[] {
  const missing: number[] = [];
  answers.q1to6.forEach((val, idx) => {
    if (val < 0) missing.push(idx + 1);
  });
  if (!answers.q7[0].trim() || !answers.q7[1].trim()) missing.push(7);
  if (!answers.q8Interacted) missing.push(8);
  if (answers.q9.some((v) => !v)) missing.push(9);
  if (!answers.q10[0].trim() || !answers.q10[1].trim()) missing.push(10);
  if (answers.q11.length < 3) missing.push(11);
  if (!answers.q12.trim()) missing.push(12);
  return missing;
}

export function countAnsweredQuestions(answers: StudentAnswers): number {
  return 12 - getUnansweredQuestionNumbers(answers).length;
}

export function gradeAnswers(variant: VariantData, answers: StudentAnswers): GradedResult {
  const feedback: QuestionFeedbackItem[] = [];
  const questionScores: number[] = [];
  let autoScore = 0;

  // Level 1: Q1..Q6 (0.5 pts each = 3 pts)
  variant.level1.forEach((q, idx) => {
    const chosen = answers.q1to6[idx];
    const isCorrect = chosen === q.correct;
    const pts = isCorrect ? 0.5 : 0;
    autoScore += pts;
    questionScores.push(pts);
    feedback.push({
      questionNum: idx + 1,
      points: pts,
      maxPoints: 0.5,
      status: isCorrect ? 'ok' : 'err',
      message: isCorrect
        ? 'Правильно (+0,5 б.)'
        : `Правильна відповідь: ${OPTION_LETTERS[q.correct]}) ${q.options[q.correct]}`,
    });
  });

  // Q7: Roman numerals (2 x 0.5 = 1 pt)
  let q7Pts = 0;
  const q7Parts: string[] = [];
  variant.q7.items.forEach((item, i) => {
    const normalized = normalizeRoman(answers.q7[i] ?? '');
    if (normalized === item.answer) {
      q7Pts += 0.5;
      q7Parts.push(`${item.label.slice(0, 2)} правильно (${item.answer} ст.)`);
    } else {
      q7Parts.push(`${item.label.slice(0, 2)} помилка — правильно: ${item.answer} ст.`);
    }
  });
  autoScore += q7Pts;
  questionScores.push(q7Pts);
  feedback.push({
    questionNum: 7,
    points: q7Pts,
    maxPoints: 1,
    status: q7Pts === 1 ? 'ok' : q7Pts > 0 ? 'partial' : 'err',
    message: `${q7Parts.join(' · ')} (+${q7Pts.toString().replace('.', ',')} б.)`,
  });

  // Q8: Chronology ordering (4 items in order: slot i corresponds to position i+1)
  // Guarantee honest 0 points if student never interacted with Q8 (blank exam invariant)
  let q8Right = 0;
  if (answers.q8Interacted) {
    answers.q8.forEach((itemIndex, slotIdx) => {
      const item = variant.q8.items[itemIndex];
      if (item && item.correctPos === slotIdx + 1) {
        q8Right++;
      }
    });
  }
  const q8Pts = !answers.q8Interacted ? 0 : q8Right === 4 ? 1 : q8Right >= 2 ? 0.5 : 0;
  autoScore += q8Pts;
  questionScores.push(q8Pts);
  const correctOrderText = [...variant.q8.items]
    .sort((a, b) => a.correctPos - b.correctPos)
    .map((x, idx) => `${idx + 1}) ${x.text.split('—')[0].trim()}`)
    .join(' → ');
  feedback.push({
    questionNum: 8,
    points: q8Pts,
    maxPoints: 1,
    status: q8Pts === 1 ? 'ok' : q8Pts > 0 ? 'partial' : 'err',
    message: !answers.q8Interacted
      ? `Завдання не виконано (0 б.). Правильний порядок: ${correctOrderText}`
      : q8Pts === 1
        ? 'Хронологічна послідовність безпомилкова (+1 б.)'
        : `Набрано +${q8Pts.toString().replace('.', ',')} б. Правильний порядок: ${correctOrderText}`,
  });

  // Q9: Matching 3 terms (3/3 = 1 pt, 2/3 = 0.5 pt)
  let q9Right = 0;
  variant.q9.correct.forEach((expectedCode, i) => {
    if (answers.q9[i] === expectedCode) q9Right++;
  });
  const q9Pts = q9Right === 3 ? 1 : q9Right === 2 ? 0.5 : 0;
  autoScore += q9Pts;
  questionScores.push(q9Pts);
  feedback.push({
    questionNum: 9,
    points: q9Pts,
    maxPoints: 1,
    status: q9Pts === 1 ? 'ok' : q9Pts > 0 ? 'partial' : 'err',
    message:
      q9Pts === 1
        ? 'Усі відповідності встановлено правильно (+1 б.)'
        : `Набрано +${q9Pts.toString().replace('.', ',')} б. Ключ: 1–${variant.q9.correct[0]}, 2–${variant.q9.correct[1]}, 3–${variant.q9.correct[2]}`,
  });

  // Q10: 2 chronological math tasks (2 x 0.75 = 1.5 pts; empty input != 0)
  let q10Pts = 0;
  const q10Parts: string[] = [];
  variant.q10.tasks.forEach((task, i) => {
    const raw = (answers.q10[i] ?? '').trim();
    const parsed = raw === '' ? NaN : Number(raw);
    const label = i === 0 ? 'А' : 'Б';
    if (Number.isFinite(parsed) && parsed === task.answer) {
      q10Pts += 0.75;
      q10Parts.push(`${label}) правильно: ${task.formula}`);
    } else {
      q10Parts.push(`${label}) помилка — розв’язання: ${task.formula}`);
    }
  });
  autoScore += q10Pts;
  questionScores.push(q10Pts);
  feedback.push({
    questionNum: 10,
    points: q10Pts,
    maxPoints: 1.5,
    status: q10Pts === 1.5 ? 'ok' : q10Pts > 0 ? 'partial' : 'err',
    message: `${q10Parts.join(' · ')} (+${q10Pts.toString().replace('.', ',')} б.)`,
  });

  // Q11: 3 correct statements out of 5 (0.5 each, -0.5 for wrong extra, clamped [0, 1.5])
  let q11Pts = 0;
  answers.q11.forEach((idx) => {
    if (variant.q11.correctIndices.includes(idx)) q11Pts += 0.5;
    else q11Pts -= 0.5;
  });
  q11Pts = Math.max(0, Math.min(1.5, q11Pts));
  autoScore += q11Pts;
  questionScores.push(q11Pts);
  const correctNums = variant.q11.correctIndices.map((x) => x + 1).join(', ');
  feedback.push({
    questionNum: 11,
    points: q11Pts,
    maxPoints: 1.5,
    status: q11Pts === 1.5 ? 'ok' : q11Pts > 0 ? 'partial' : 'err',
    message:
      q11Pts === 1.5
        ? 'Усі 3 твердження обрано правильно (+1,5 б.)'
        : `Набрано +${q11Pts.toString().replace('.', ',')} б. Правильні номери: ${correctNums}`,
  });

  const roundedAuto = Math.round(autoScore * 100) / 100;
  return {
    autoScore: roundedAuto,
    questionScores,
    feedback,
  };
}

export function formatScoreUa(score: number): string {
  const rounded = Math.round(score * 100) / 100;
  return rounded.toString().replace('.', ',');
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = String(Math.floor(safe / 60)).padStart(2, '0');
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function buildTextReport(params: {
  studentName: string;
  studentClass: string;
  variantName: string;
  autoScore: number;
  q12Answer: string;
  q12Score?: number;
  status?: 'pending_q12' | 'graded';
  attemptNumber?: number;
  tabSwitchCount?: number;
  awaySeconds?: number;
  pasteAttemptCount?: number;
}): string {
  const q12Text = params.q12Answer.trim() || '(відповідь не заповнена)';
  const finalLine =
    params.status === 'graded' && typeof params.q12Score === 'number'
      ? `Оцінка вчителя за № 12: ${formatScoreUa(params.q12Score)} / 3 б.\nПІДСУМКОВИЙ БАЛ: ${formatScoreUa(params.autoScore + params.q12Score)} / 12 б.`
      : 'Завдання № 12 (до 3 б.): очікує оцінки вчителя.';

  const attemptPart = params.attemptNumber ? ` · Спроба № ${params.attemptNumber}` : '';
  const pastePart =
    typeof params.pasteAttemptCount === 'number'
      ? ` · Спроби вставки у № 12: ${params.pasteAttemptCount}`
      : '';
  const integrityLine =
    typeof params.tabSwitchCount === 'number'
      ? `Виходи з вкладки: ${params.tabSwitchCount} (поза вкладкою: ${formatDuration(params.awaySeconds ?? 0)})${pastePart}`
      : null;

  return [
    'ЗВІТ ДІАГНОСТУВАЛЬНОЇ РОБОТИ № 2 (5 клас НУШ · Історичний час і простір)',
    `Учень / Учениця: ${params.studentName} (${params.studentClass})`,
    `Варіант: ${params.variantName}${attemptPart}`,
    `Автоматичний результат (завд. 1–11): ${formatScoreUa(params.autoScore)} / 9 б.`,
    ...(integrityLine ? [integrityLine] : []),
    finalLine,
    '',
    'Відповідь на завдання № 12:',
    q12Text,
  ].join('\n');
}
