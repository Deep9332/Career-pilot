import { createOpenAI } from '@ai-sdk/openai';
import { env } from '../config/env.js';
import { AppError } from '../middleware/error.js';

/** Returns a configured chat model (Groq, Gemini, or OpenAI) or throws a clear 503 error if unconfigured. */
export function getAiModel() {
  if (env.GROQ_API_KEY) {
    const groq = createOpenAI({
      apiKey: env.GROQ_API_KEY,
      baseURL: 'https://api.groq.com/openai/v1',
    });
    return groq.chat(env.GROQ_MODEL);
  }

  if (env.GEMINI_API_KEY) {
    const gemini = createOpenAI({
      apiKey: env.GEMINI_API_KEY,
      baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
    });
    return gemini.chat(env.GEMINI_MODEL);
  }

  if (!env.OPENAI_API_KEY) {
    throw new AppError(
      503,
      'AI_NOT_CONFIGURED',
      'No AI provider key configured in server/.env. Set GROQ_API_KEY, GEMINI_API_KEY, or OPENAI_API_KEY.'
    );
  }

  const openai = createOpenAI({
    apiKey: env.OPENAI_API_KEY,
    ...(env.OPENAI_BASE_URL ? { baseURL: env.OPENAI_BASE_URL } : {}),
  });
  return env.OPENAI_BASE_URL ? openai.chat(env.OPENAI_MODEL) : openai(env.OPENAI_MODEL);
}

