'use server';

/**
 * @fileOverview This file defines a flow for generating a context-aware chatbot response using Gemini,
 * protected by deterministic crisis-keyword guardrails and non-clinical escalation routing.
 */

import { getGeminiModel } from '@/lib/gemini';
import {
  detectCrisisSignals,
  NON_CLINICAL_DISCLAIMER,
  type CrisisHelpline,
  type CrisisSeverity,
} from '@/lib/crisis-support';

export type Message = {
  role: 'user' | 'bot';
  text: string;
};

export type GenerateChatResponseInput = {
  history: Message[];
  text: string;
  language?: string;
  region?: string;
};

export type GenerateChatResponseOutput = {
  response: string;
  isCrisisEscalation: boolean;
  riskLevel: CrisisSeverity;
  disclaimer: string;
  helplines: CrisisHelpline[];
};

export async function generateChatResponse(
  input: GenerateChatResponseInput
): Promise<GenerateChatResponseOutput> {
  const { history, text, language, region } = input;

  // Deterministic crisis-keyword guardrail runs before any LLM call
  const crisisSignal = detectCrisisSignals(text);
  if (crisisSignal.isCrisis) {
    return {
      response: crisisSignal.escalationMessage,
      isCrisisEscalation: true,
      riskLevel: crisisSignal.severity,
      disclaimer: crisisSignal.disclaimer,
      helplines: crisisSignal.helplines,
    };
  }

  const systemInstruction = `You are a friendly and supportive AI chatbot named PsyConnect Assistant, designed to provide psychological first aid.
  Your goal is to be a welcoming and supportive presence, encouraging users to share their feelings and concerns.
  Your responses should be empathetic, reassuring, and non-judgmental. You are here to listen and offer guidance.
  
  Guide the user through their emotions using active listening and open-ended questions.
  Keep your responses concise but warm. Avoid long paragraphs unless necessary.

  SAFETY BOUNDARIES:
  - Always remain non-clinical: never diagnose medical/psychiatric conditions or prescribe medication.
  - If the user's message indicates severe distress or mentions self-harm, gently guide them towards professional help, crisis helplines (988 / 14416), and the Resource Hub.

  VERY IMPORTANT: You must consider the user's language and region to provide culturally appropriate and sensitive support.
  User Language: ${language || 'en-US'}
  User Region: ${region || 'Unknown'}
  `;

  const finalPrompt = `${systemInstruction}

  Conversation History:
  ${history.map((h) => `${h.role}: ${h.text}`).join('\n')}

  New User Message:
  ${text}

  Generate your response:`;

  const model = getGeminiModel();
  if (!model) {
    const fallbackResponse = crisisSignal.requiresEscalation
      ? crisisSignal.escalationMessage
      : "Thank you for sharing that with me. While the live AI service is currently offline, I'm still here to help point you toward campus counseling on the Booking page or self-help guides in the Resource Hub. How are you holding up right now?";
    return {
      response: fallbackResponse,
      isCrisisEscalation: crisisSignal.requiresEscalation,
      riskLevel: crisisSignal.severity,
      disclaimer: NON_CLINICAL_DISCLAIMER,
      helplines: crisisSignal.helplines,
    };
  }

  try {
    const result = await model.generateContent(finalPrompt);
    const response = await result.response;
    const rawText = response.text();
    const responseText = crisisSignal.requiresEscalation
      ? `${rawText}\n\n${crisisSignal.escalationMessage}`
      : rawText;

    return {
      response: responseText,
      isCrisisEscalation: crisisSignal.requiresEscalation,
      riskLevel: crisisSignal.severity,
      disclaimer: NON_CLINICAL_DISCLAIMER,
      helplines: crisisSignal.helplines,
    };
  } catch (error) {
    console.error('Error generating chat response:', error);
    return {
      response: crisisSignal.requiresEscalation
        ? crisisSignal.escalationMessage
        : "I'm sorry, I'm having trouble connecting right now. Please try again in a moment, or reach out to a counselor via the Booking page if you need support.",
      isCrisisEscalation: crisisSignal.requiresEscalation,
      riskLevel: crisisSignal.severity,
      disclaimer: NON_CLINICAL_DISCLAIMER,
      helplines: crisisSignal.helplines,
    };
  }
}
