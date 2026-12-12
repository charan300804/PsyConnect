'use client';

import { useState, useEffect, useRef } from 'react';
import { Bot, SendHorizonal, Frown, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import ChatMessage from './chat-message';
import CrisisEscalationBanner from '@/components/safety/crisis-escalation-banner';
import { initialChatbotPrompt } from '@/ai/flows/initial-chatbot-prompt';
import { generateChatResponse } from '@/ai/flows/generate-chat-response';
import { detectUserSentiment } from '@/ai/flows/detect-user-sentiment';
import { addSentimentData } from '@/lib/admin-data';
import {
  detectCrisisSignals,
  NON_CLINICAL_DISCLAIMER,
  type CrisisHelpline,
  type CrisisSeverity,
} from '@/lib/crisis-support';
import { Skeleton } from '../ui/skeleton';
import { useLanguage, useTranslation } from '@/context/language-context';

type Message = {
  id: string;
  role: 'user' | 'bot';
  text: string | React.ReactNode;
};

type ActiveEscalation = {
  severity: Exclude<CrisisSeverity, 'none'>;
  helplines: CrisisHelpline[];
  matchedCategories: string[];
};

export default function ChatInterface() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [activeEscalation, setActiveEscalation] = useState<ActiveEscalation | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const { language, region } = useLanguage();
  const { t } = useTranslation();

  useEffect(() => {
    const fetchInitialMessage = async () => {
      setIsLoading(true);
      try {
        const response = await initialChatbotPrompt({});
        setMessages([
          {
            id: 'init-1',
            role: 'bot',
            text: response.message,
          },
        ]);
      } catch (error) {
        console.error('Failed to get initial prompt:', error);
        setMessages([
          {
            id: 'init-error',
            role: 'bot',
            text: t('chat_initial_error'),
          },
        ]);
      } finally {
        setIsLoading(false);
      }
    };
    fetchInitialMessage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);

  useEffect(() => {
    if (scrollAreaRef.current) {
      setTimeout(() => {
        if (scrollAreaRef.current) {
          scrollAreaRef.current.scrollTo({
            top: scrollAreaRef.current.scrollHeight,
            behavior: 'smooth',
          });
        }
      }, 100);
    }
  }, [messages, activeEscalation]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessageText = input.trim();
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      text: userMessageText,
    };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setIsLoading(true);

    // Immediate client-side crisis keyword check so helpline UI appears without waiting for network
    const localCrisis = detectCrisisSignals(userMessageText);
    if (localCrisis.requiresEscalation && localCrisis.severity !== 'none') {
      setActiveEscalation({
        severity: localCrisis.severity,
        helplines: localCrisis.helplines,
        matchedCategories: localCrisis.matchedCategories,
      });
    }

    try {
      const sentimentPromise = detectUserSentiment({ text: userMessageText })
        .then((sentimentResult) => {
          addSentimentData({
            sentiment: sentimentResult.sentiment.toLowerCase() as 'positive' | 'negative' | 'neutral',
            severity: sentimentResult.severity.toLowerCase() as 'low' | 'medium' | 'high',
          });
        })
        .catch((error) => {
          console.error('Failed to detect user sentiment:', error);
        });

      const history = newMessages.slice(0, -1).map((m) => ({
        role: m.role,
        text: typeof m.text === 'string' ? m.text : 'Complex UI Component',
      }));

      const responsePromise = generateChatResponse({ text: userMessageText, history, language, region });

      const [, chatResult] = await Promise.all([sentimentPromise, responsePromise]);

      if (chatResult.isCrisisEscalation && chatResult.riskLevel !== 'none') {
        setActiveEscalation({
          severity: chatResult.riskLevel,
          helplines: chatResult.helplines,
          matchedCategories: localCrisis.matchedCategories,
        });
      }

      const botMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'bot',
        text: chatResult.response,
      };

      setMessages((prev) => [...prev, botMessage]);
    } catch (error) {
      console.error('Failed to generate chat response:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'bot',
        text: localCrisis.requiresEscalation ? localCrisis.escalationMessage : t('chat_response_error'),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col w-full max-w-3xl mx-auto h-[min(700px,84vh)] glass rounded-3xl overflow-hidden shadow-2xl border-white/20">
      <div className="p-4 border-b flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Avatar>
            <AvatarFallback className="bg-primary/20">
              <Bot className="text-primary" />
            </AvatarFallback>
          </Avatar>
          <div>
            <h2 className="text-lg font-semibold">{t('chat_assistant_title')}</h2>
            <p className="text-xs text-muted-foreground">{t('chat_assistant_subtitle')}</p>
          </div>
        </div>
        <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full bg-muted text-muted-foreground">
          <Info className="w-3.5 h-3.5" />
          Non-Clinical Support
        </span>
      </div>

      <ScrollArea className="flex-1 p-4" ref={scrollAreaRef}>
        <div className="space-y-4">
          {activeEscalation && (
            <CrisisEscalationBanner
              severity={activeEscalation.severity}
              helplines={activeEscalation.helplines}
              compact
            />
          )}

          {isLoading && messages.length === 0 ? (
            <div className="flex items-start gap-3">
              <Avatar className="w-8 h-8">
                <AvatarFallback className="bg-primary/20">
                  <Bot className="w-4 h-4 text-primary" />
                </AvatarFallback>
              </Avatar>
              <div className="flex items-center space-x-2 pt-2">
                <Skeleton className="w-3 h-3 rounded-full" />
                <Skeleton className="w-3 h-3 rounded-full" />
                <Skeleton className="w-3 h-3 rounded-full" />
              </div>
            </div>
          ) : messages.length > 0 ? (
            messages.map((message) => <ChatMessage key={message.id} message={message} />)
          ) : (
            <div className="text-center py-16 text-muted-foreground flex flex-col items-center gap-2">
              <Frown />
              <p>{t('chat_no_messages')}</p>
            </div>
          )}
          {isLoading && messages.length > 0 && (
            <div className="flex items-start gap-3">
              <Avatar className="w-8 h-8">
                <AvatarFallback className="bg-primary/20">
                  <Bot className="w-4 h-4 text-primary" />
                </AvatarFallback>
              </Avatar>
              <div className="flex items-center space-x-2 pt-2">
                <Skeleton className="w-3 h-3 rounded-full" />
                <Skeleton className="w-3 h-3 rounded-full" />
                <Skeleton className="w-3 h-3 rounded-full" />
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      <div className="p-4 border-t">
        <form onSubmit={handleSendMessage} className="flex items-center gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('chat_input_placeholder')}
            className="flex-1 resize-none"
            rows={1}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                handleSendMessage(e);
              }
            }}
            disabled={isLoading}
          />
          <Button type="submit" size="icon" disabled={isLoading || !input.trim()}>
            <SendHorizonal className="w-5 h-5" />
          </Button>
        </form>
        <p className="text-[11px] text-muted-foreground mt-2 text-center leading-relaxed">
          {NON_CLINICAL_DISCLAIMER}
        </p>
      </div>
    </div>
  );
}
