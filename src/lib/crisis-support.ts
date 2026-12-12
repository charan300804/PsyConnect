export type CrisisSeverity = 'none' | 'elevated' | 'critical';

export type AssessmentRiskLevel = 'routine' | 'support_recommended' | 'urgent_crisis';

export interface CrisisHelpline {
  id: string;
  name: string;
  region: string;
  contact: string;
  tel?: string;
  availability: string;
  description: string;
}

export interface CrisisDetectionResult {
  isCrisis: boolean;
  requiresEscalation: boolean;
  severity: CrisisSeverity;
  matchedCategories: string[];
  matchedTerms: string[];
  disclaimer: string;
  helplines: CrisisHelpline[];
  recommendedActions: string[];
  escalationMessage: string;
}

export interface AssessmentScoresInput {
  phq9Score: number;
  gad7Score: number;
  ghq12Score: number;
  phq9Item9Score?: number;
}

export interface AssessmentRiskResult {
  level: AssessmentRiskLevel;
  requiresEscalation: boolean;
  isUrgentCrisis: boolean;
  triggers: string[];
  summary: string;
  disclaimer: string;
  helplines: CrisisHelpline[];
  recommendedActions: string[];
}

export const NON_CLINICAL_DISCLAIMER =
  'Non-Clinical Disclaimer: PsyConnect provides supportive psychological first-aid information and self-screening tools only. It is not a clinical diagnosis, medical advice, therapy, or an emergency service. If you are in immediate danger or experiencing a mental health crisis, please contact emergency services or a 24/7 crisis helpline immediately.';

export const CRISIS_HELPLINES: CrisisHelpline[] = [
  {
    id: 'us-988',
    name: '988 Suicide & Crisis Lifeline',
    region: 'US & Canada',
    contact: 'Call or text 988',
    tel: '988',
    availability: '24/7, free & confidential',
    description: 'Immediate crisis support from trained counselors.',
  },
  {
    id: 'crisis-text-line',
    name: 'Crisis Text Line',
    region: 'US, UK & Canada',
    contact: 'Text HOME to 741741',
    tel: '741741',
    availability: '24/7, free & confidential',
    description: 'Text-based crisis intervention and de-escalation support.',
  },
  {
    id: 'tele-manas',
    name: 'Tele-MANAS National Mental Health Helpline',
    region: 'India',
    contact: 'Call 14416 or 1-800-891-4416',
    tel: '14416',
    availability: '24/7, multilingual & free',
    description: 'Government of India mental health support and counseling.',
  },
  {
    id: 'kiran',
    name: 'Kiran Mental Health Rehabilitation Helpline',
    region: 'India',
    contact: 'Call 1800-599-0019',
    tel: '18005990019',
    availability: '24/7, free & confidential',
    description: 'Support for anxiety, depression, and psychological distress.',
  },
  {
    id: 'emergency',
    name: 'Local Emergency Services',
    region: 'Global',
    contact: 'Call 911 (US) / 112 (EU & India)',
    tel: '112',
    availability: '24/7 immediate emergency response',
    description: 'Use if you or someone else is in immediate physical danger.',
  },
];

interface KeywordRule {
  category: string;
  severity: 'critical' | 'elevated';
  pattern: RegExp;
}

const CRISIS_KEYWORD_RULES: KeywordRule[] = [
  {
    category: 'suicidal_ideation',
    severity: 'critical',
    pattern: /\b(suicide|suicidal|kill\s+myself|end\s+my\s+life|end\s+it\s+all|want\s+to\s+die|wanna\s+die|better\s+off\s+dead|no\s+reason\s+to\s+live|don'?t\s+want\s+to\s+live|take\s+my\s+own\s+life|ending\s+my\s+life)\b/i,
  },
  {
    category: 'self_harm',
    severity: 'critical',
    pattern: /\b(self[\s-]?harm|hurt\s+myself|hurting\s+myself|cut\s+myself|cutting\s+myself|harm\s+myself|overdose|jump\s+off|hang\s+myself)\b/i,
  },
  {
    category: 'severe_distress',
    severity: 'elevated',
    pattern: /\b(can'?t\s+go\s+on|cannot\s+go\s+on|hopeless|completely\s+worthless|unbearable\s+pain|having\s+a\s+panic\s+attack|mental\s+breakdown|can'?t\s+take\s+it\s+anymore|giving\s+up\s+on\s+life|nobody\s+cares\s+if\s+i'?m\s+gone)\b/i,
  },
];

export function detectCrisisSignals(text: string): CrisisDetectionResult {
  const normalized = (text || '').trim();
  const matchedCategories = new Set<string>();
  const matchedTerms = new Set<string>();
  let severity: CrisisSeverity = 'none';

  if (normalized.length > 0) {
    for (const rule of CRISIS_KEYWORD_RULES) {
      const match = normalized.match(rule.pattern);
      if (match) {
        matchedCategories.add(rule.category);
        matchedTerms.add(match[0].toLowerCase());
        if (rule.severity === 'critical') {
          severity = 'critical';
        } else if (severity === 'none') {
          severity = 'elevated';
        }
      }
    }
  }

  const isCrisis = severity === 'critical';
  const requiresEscalation = severity !== 'none';

  const recommendedActions = isCrisis
    ? [
        'Call or text 988 (US/Canada) or 14416 (India Tele-MANAS) right now to speak with a trained crisis counselor.',
        'If you are in immediate physical danger, call 911 / 112 or go to the nearest emergency room.',
        'Reach out to a trusted friend, family member, or campus counselor so you do not have to be alone right now.',
      ]
    : requiresEscalation
      ? [
          'Consider speaking with a campus counselor by booking an appointment through PsyConnect.',
          'Reach out to a 24/7 confidential helpline (988 or 14416) if your distress feels overwhelming.',
          'Explore grounding exercises and coping guides in the Resource Hub.',
        ]
      : [];

  const escalationMessage = isCrisis
    ? `I hear how much pain you are carrying right now, and you do not have to face this alone. Because you mentioned thoughts of self-harm or suicide, please connect with a trained human crisis responder immediately:\n\n• 988 Suicide & Crisis Lifeline (US & Canada): Call or text 988 (24/7)\n• Crisis Text Line: Text HOME to 741741 (24/7)\n• Tele-MANAS (India): Call 14416 or 1-800-891-4416 (24/7)\n• Local Emergency Services: Call 911 or 112\n\nYou can also schedule an urgent session with a campus counselor on the Booking page.\n\n${NON_CLINICAL_DISCLAIMER}`
    : requiresEscalation
      ? `It sounds like you are going through a very difficult moment. Talking with a qualified counselor or trusted support line can help you through this. You can book a confidential appointment on the Booking page or contact 988 (US/Canada) / 14416 (India) anytime.\n\n${NON_CLINICAL_DISCLAIMER}`
      : '';

  return {
    isCrisis,
    requiresEscalation,
    severity,
    matchedCategories: Array.from(matchedCategories),
    matchedTerms: Array.from(matchedTerms),
    disclaimer: NON_CLINICAL_DISCLAIMER,
    helplines: requiresEscalation ? CRISIS_HELPLINES : [],
    recommendedActions,
    escalationMessage,
  };
}

export const ASSESSMENT_THRESHOLDS = {
  PHQ9_SUPPORT: 10,
  PHQ9_URGENT: 15,
  GAD7_SUPPORT: 10,
  GAD7_URGENT: 15,
  GHQ12_SUPPORT: 15,
  GHQ12_URGENT: 24,
} as const;

export function evaluateAssessmentRisk(scores: AssessmentScoresInput): AssessmentRiskResult {
  const { phq9Score, gad7Score, ghq12Score, phq9Item9Score = 0 } = scores;
  const triggers: string[] = [];
  let level: AssessmentRiskLevel = 'routine';

  if (phq9Item9Score > 0) {
    triggers.push('PHQ-9 Item 9 indicates thoughts of self-harm or being better off dead.');
    level = 'urgent_crisis';
  }

  if (phq9Score >= ASSESSMENT_THRESHOLDS.PHQ9_URGENT) {
    triggers.push(`PHQ-9 score (${phq9Score}/27) falls in the moderately severe to severe depression range.`);
    level = 'urgent_crisis';
  } else if (phq9Score >= ASSESSMENT_THRESHOLDS.PHQ9_SUPPORT) {
    triggers.push(`PHQ-9 score (${phq9Score}/27) indicates moderate depressive symptoms.`);
    if (level === 'routine') level = 'support_recommended';
  }

  if (gad7Score >= ASSESSMENT_THRESHOLDS.GAD7_URGENT) {
    triggers.push(`GAD-7 score (${gad7Score}/21) falls in the severe anxiety range.`);
    level = 'urgent_crisis';
  } else if (gad7Score >= ASSESSMENT_THRESHOLDS.GAD7_SUPPORT) {
    triggers.push(`GAD-7 score (${gad7Score}/21) indicates moderate anxiety symptoms.`);
    if (level === 'routine') level = 'support_recommended';
  }

  if (ghq12Score >= ASSESSMENT_THRESHOLDS.GHQ12_URGENT) {
    triggers.push(`GHQ-12 score (${ghq12Score}/36) indicates severe psychological distress.`);
    level = 'urgent_crisis';
  } else if (ghq12Score >= ASSESSMENT_THRESHOLDS.GHQ12_SUPPORT) {
    triggers.push(`GHQ-12 score (${ghq12Score}/36) indicates elevated psychological distress.`);
    if (level === 'routine') level = 'support_recommended';
  }

  const isUrgentCrisis = level === 'urgent_crisis';
  const requiresEscalation = level !== 'routine';

  const summary = isUrgentCrisis
    ? 'Your screening responses indicate high distress or safety concerns. Please connect with a crisis helpline or a qualified mental health professional right away.'
    : requiresEscalation
      ? 'Your screening responses suggest moderate distress. Reaching out to a campus counselor and exploring coping resources is strongly recommended.'
      : 'Your screening scores are currently in the lower distress range. Continue practicing self-care and check in again if your feelings change.';

  const recommendedActions = isUrgentCrisis
    ? [
        'Contact a 24/7 crisis helpline immediately (988 in US/Canada, 14416 in India, or local emergency services).',
        'Book a priority appointment with an on-campus counselor.',
        'Share how you are feeling with a trusted person nearby.',
      ]
    : requiresEscalation
      ? [
          'Schedule a confidential session with an on-campus counselor via the Booking page.',
          'Review evidence-based self-help guides in the Resource Hub.',
          'Reach out to a 24/7 helpline if symptoms intensify.',
        ]
      : [
          'Explore mindfulness and sleep hygiene resources in the Resource Hub.',
          'Book a preventive check-in with a counselor anytime you want extra support.',
        ];

  return {
    level,
    requiresEscalation,
    isUrgentCrisis,
    triggers,
    summary,
    disclaimer: NON_CLINICAL_DISCLAIMER,
    helplines: requiresEscalation ? CRISIS_HELPLINES : [],
    recommendedActions,
  };
}
