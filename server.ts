import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const app = express();

app.use(express.json({ limit: '1mb' }));

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface EvaluateQ12Request {
  variantId: number;
  prompt: string;
  modelAnswer: string;
  criteria: string[];
  studentAnswer: string;
}

app.post('/api/evaluate-q12', async (req, res) => {
  try {
    const body = req.body as Partial<EvaluateQ12Request>;
    const variantId = Number(body.variantId);
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 1200) : '';
    const modelAnswer = typeof body.modelAnswer === 'string' ? body.modelAnswer.trim().slice(0, 1500) : '';
    const studentAnswer = typeof body.studentAnswer === 'string' ? body.studentAnswer.trim().slice(0, 3000) : '';
    const criteria = Array.isArray(body.criteria)
      ? body.criteria.filter((c): c is string => typeof c === 'string').slice(0, 3)
      : [];

    if (![1, 2, 3].includes(variantId) || !prompt || criteria.length !== 3) {
      res.status(400).json({ error: 'Некоректні параметри запиту для перевірки завдання № 12.' });
      return;
    }

    if (!studentAnswer) {
      res.json({
        criteriaScores: [0, 0, 0],
        criteriaNotes: [
          'Відповідь учня відсутня.',
          'Відповідь учня відсутня.',
          'Відповідь учня відсутня.',
        ],
        totalSuggested: 0,
        teacherSummary: 'Учень не заповнив розгорнуту відповідь на завдання № 12.',
        studentEncouragement: 'Спробуй наступного разу дати повну відповідь із 3–4 речень за всіма пунктами завдання.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Ключ GEMINI_API_KEY не налаштовано на сервері. Перевірте панель Settings > Secrets.',
      });
      return;
    }

    const systemInstruction = [
      'Ти — доброзичливий, об’єктивний методист-помічник учителя історії 5 класу НУШ (Україна).',
      'Твоє завдання — зробити попередню оцінку письмової відповіді п’ятикласника на завдання № 12 (високий рівень, максимум 3 бали) за трьома конкретними критеріями.',
      'Для кожного з 3 критеріїв вистав ТІЛЬКИ одне з трьох значень: 0 (критерій не розкрито), 0.5 (розкрито частково або неточно), 1 (розкрито повно й правильно з урахуванням віку 10–11 років).',
      'Не знижуй бал за дрібні орфографічні помилки, якщо історичний зміст передано правильно.',
      'Пиши українською мовою, лаконічно і по суті.',
    ].join(' ');

    const userContent = [
      `Варіант: ${variantId}`,
      `Умова завдання № 12: ${prompt}`,
      `Еталонна орієнтовна відповідь: ${modelAnswer}`,
      'Критерії оцінювання (по 1 балу кожен):',
      `1) ${criteria[0]}`,
      `2) ${criteria[1]}`,
      `3) ${criteria[2]}`,
      `Відповідь учня: """${studentAnswer}"""`,
    ].join('\n\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: userContent,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            criteriaScores: {
              type: Type.ARRAY,
              description: 'Масив із рівно 3 чисел (кожне — 0, 0.5 або 1) відповідно до критеріїв 1, 2 і 3.',
              items: { type: Type.NUMBER },
            },
            criteriaNotes: {
              type: Type.ARRAY,
              description: 'Масив із рівно 3 коротких пояснень (по 1 реченню) для кожного критерію.',
              items: { type: Type.STRING },
            },
            teacherSummary: {
              type: Type.STRING,
              description: 'Короткий підсумок для вчителя (1–2 речення).',
            },
            studentEncouragement: {
              type: Type.STRING,
              description: 'Підбадьорливий і конструктивний коментар для 5-класника (1–2 речення).',
            },
          },
          required: ['criteriaScores', 'criteriaNotes', 'teacherSummary', 'studentEncouragement'],
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText) as {
      criteriaScores?: number[];
      criteriaNotes?: string[];
      teacherSummary?: string;
      studentEncouragement?: string;
    };

    const normalizeScore = (n: unknown): 0 | 0.5 | 1 => {
      const val = Number(n);
      if (!Number.isFinite(val) || val < 0.25) return 0;
      if (val < 0.75) return 0.5;
      return 1;
    };

    const scores: [0 | 0.5 | 1, 0 | 0.5 | 1, 0 | 0.5 | 1] = [
      normalizeScore(parsed.criteriaScores?.[0]),
      normalizeScore(parsed.criteriaScores?.[1]),
      normalizeScore(parsed.criteriaScores?.[2]),
    ];

    const notes: [string, string, string] = [
      String(parsed.criteriaNotes?.[0] ?? 'Оцінено за критерієм 1.').slice(0, 300),
      String(parsed.criteriaNotes?.[1] ?? 'Оцінено за критерієм 2.').slice(0, 300),
      String(parsed.criteriaNotes?.[2] ?? 'Оцінено за критерієм 3.').slice(0, 300),
    ];

    const totalSuggested = scores[0] + scores[1] + scores[2];

    res.json({
      criteriaScores: scores,
      criteriaNotes: notes,
      totalSuggested,
      teacherSummary: String(parsed.teacherSummary ?? '').slice(0, 800),
      studentEncouragement: String(parsed.studentEncouragement ?? '').slice(0, 800),
    });
  } catch (err) {
    console.error('Error in /api/evaluate-q12:', err);
    const message = err instanceof Error ? err.message : 'Не вдалося виконати ШІ-оцінку.';
    res.status(500).json({
      error: `Помилка під час ШІ-оцінки: ${message}`,
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*path}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
