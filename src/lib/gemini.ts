import { GoogleGenerativeAI, type GenerativeModel } from '@google/generative-ai';

let cachedModel: GenerativeModel | null = null;

export function getGeminiModel(): GenerativeModel | null {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here' || apiKey === 'your_google_genai_api_key_here') {
    return null;
  }

  if (!cachedModel) {
    const genAI = new GoogleGenerativeAI(apiKey);
    cachedModel = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
  }

  return cachedModel;
}
