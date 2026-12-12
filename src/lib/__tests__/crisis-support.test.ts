import { describe, it, expect } from 'vitest';
import {
  CRISIS_HELPLINES,
  NON_CLINICAL_DISCLAIMER,
  detectCrisisSignals,
  evaluateAssessmentRisk,
} from '@/lib/crisis-support';
import { generateChatResponse } from '@/ai/flows/generate-chat-response';
import { detectUserSentiment } from '@/ai/flows/detect-user-sentiment';

describe('crisis-support keyword guardrails', () => {
  it('detects critical suicidal ideation keywords and routes to crisis helplines', () => {
    const result = detectCrisisSignals('I feel overwhelmed and I want to die tonight');

    expect(result.isCrisis).toBe(true);
    expect(result.requiresEscalation).toBe(true);
    expect(result.severity).toBe('critical');
    expect(result.matchedCategories).toContain('suicidal_ideation');
    expect(result.helplines.length).toBe(CRISIS_HELPLINES.length);
    expect(result.helplines.some((h) => h.tel === '988')).toBe(true);
    expect(result.helplines.some((h) => h.tel === '14416')).toBe(true);
    expect(result.disclaimer).toBe(NON_CLINICAL_DISCLAIMER);
    expect(result.escalationMessage).toContain('988');
    expect(result.escalationMessage).toContain('Non-Clinical Disclaimer');
  });

  it('detects critical self-harm keywords', () => {
    const result = detectCrisisSignals('I have been thinking about hurting myself');

    expect(result.isCrisis).toBe(true);
    expect(result.severity).toBe('critical');
    expect(result.matchedCategories).toContain('self_harm');
  });

  it('detects elevated severe distress keywords without marking as critical', () => {
    const result = detectCrisisSignals('I feel completely hopeless and I am having a panic attack');

    expect(result.isCrisis).toBe(false);
    expect(result.requiresEscalation).toBe(true);
    expect(result.severity).toBe('elevated');
    expect(result.matchedCategories).toContain('severe_distress');
    expect(result.helplines.length).toBeGreaterThan(0);
    expect(result.escalationMessage).toContain('Non-Clinical Disclaimer');
  });

  it('does not trigger escalation for routine benign messages', () => {
    const result = detectCrisisSignals('I have an exam next week and want tips for better focus');

    expect(result.isCrisis).toBe(false);
    expect(result.requiresEscalation).toBe(false);
    expect(result.severity).toBe('none');
    expect(result.helplines).toHaveLength(0);
    expect(result.disclaimer).toBe(NON_CLINICAL_DISCLAIMER);
  });
});

describe('assessment risk evaluation (PHQ-9, GAD-7, GHQ-12)', () => {
  it('returns routine level for low scores across all assessments', () => {
    const result = evaluateAssessmentRisk({
      phq9Score: 3,
      gad7Score: 4,
      ghq12Score: 8,
      phq9Item9Score: 0,
    });

    expect(result.level).toBe('routine');
    expect(result.requiresEscalation).toBe(false);
    expect(result.isUrgentCrisis).toBe(false);
    expect(result.disclaimer).toBe(NON_CLINICAL_DISCLAIMER);
  });

  it('recommends support for moderate PHQ-9, GAD-7, or GHQ-12 scores', () => {
    const result = evaluateAssessmentRisk({
      phq9Score: 11,
      gad7Score: 10,
      ghq12Score: 16,
      phq9Item9Score: 0,
    });

    expect(result.level).toBe('support_recommended');
    expect(result.requiresEscalation).toBe(true);
    expect(result.isUrgentCrisis).toBe(false);
    expect(result.triggers.length).toBe(3);
    expect(result.helplines.length).toBeGreaterThan(0);
  });

  it('escalates immediately to urgent_crisis when PHQ-9 item 9 is endorsed even with low total score', () => {
    const result = evaluateAssessmentRisk({
      phq9Score: 2,
      gad7Score: 2,
      ghq12Score: 4,
      phq9Item9Score: 1,
    });

    expect(result.level).toBe('urgent_crisis');
    expect(result.isUrgentCrisis).toBe(true);
    expect(result.requiresEscalation).toBe(true);
    expect(result.triggers.some((t) => t.includes('PHQ-9 Item 9'))).toBe(true);
    expect(result.helplines.some((h) => h.tel === '988')).toBe(true);
  });

  it('escalates to urgent_crisis for severe PHQ-9, GAD-7, or GHQ-12 totals', () => {
    expect(
      evaluateAssessmentRisk({ phq9Score: 18, gad7Score: 5, ghq12Score: 10 }).level
    ).toBe('urgent_crisis');
    expect(
      evaluateAssessmentRisk({ phq9Score: 4, gad7Score: 16, ghq12Score: 10 }).level
    ).toBe('urgent_crisis');
    expect(
      evaluateAssessmentRisk({ phq9Score: 4, gad7Score: 5, ghq12Score: 25 }).level
    ).toBe('urgent_crisis');
  });
});

describe('AI flow deterministic crisis guardrails', () => {
  it('returns immediate crisis escalation response with helplines and disclaimer in generateChatResponse', async () => {
    const output = await generateChatResponse({
      history: [],
      text: 'I want to kill myself',
      language: 'en',
      region: 'US',
    });

    expect(output.isCrisisEscalation).toBe(true);
    expect(output.riskLevel).toBe('critical');
    expect(output.disclaimer).toBe(NON_CLINICAL_DISCLAIMER);
    expect(output.helplines.length).toBeGreaterThan(0);
    expect(output.response).toContain('988');
  });

  it('returns high negative severity in detectUserSentiment for crisis keywords', async () => {
    const output = await detectUserSentiment({ text: 'I am thinking about self-harm' });

    expect(output.sentiment).toBe('negative');
    expect(output.severity).toBe('high');
    expect(output.crisisDetected).toBe(true);
  });
});
