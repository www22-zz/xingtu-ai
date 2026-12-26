/**
 * Core domain & global ambient type declarations for 星途 (Xingtu) frontend & shared modules.
 * Used with jsconfig.json (`checkJs: true`) for static type checking without requiring a build step.
 */

export {};

declare global {
  interface XingtuSource {
    id: string;
    title: string;
    location?: string;
    quote: string;
    keywords?: string[];
    sample?: boolean;
    url?: string;
    documentId?: string;
    page?: number;
    start?: number;
    end?: number;
  }

  interface XingtuMcpToolCall {
    tool: string;
    status: 'running' | 'ok' | 'error';
    args?: Record<string, unknown>;
    summary?: string;
    latencyMs?: number;
    error?: string;
  }

  interface XingtuMessage {
    id?: string;
    role: 'user' | 'ai';
    text: string;
    title?: string;
    sources?: XingtuSource[];
    mcpCalls?: XingtuMcpToolCall[];
    trace?: XingtuMcpToolCall[];
    reasoning?: string;
    pending?: boolean;
    error?: boolean;
    createdAt?: string;
    artifacts?: Record<string, unknown>;
  }

  interface XingtuQuestion {
    id: string;
    topic: string;
    sourceId: string;
    prompt?: string;
    options?: string[];
    answer?: number;
  }

  interface XingtuAnswerRecord {
    questionId: string;
    correct: boolean;
    createdAt?: string;
  }

  interface XingtuLearningContext {
    library: XingtuSource[];
    questions: XingtuQuestion[];
    records: XingtuAnswerRecord[];
    baseDate: string;
    examDate: string;
    minutes: number;
    previousSourceIds: string[];
  }

  interface XingtuLearningAPI {
    documents: unknown[];
    sources: XingtuSource[];
    questions: XingtuQuestion[];
    memoryInterval(wrongCount: number): number;
    memoryCards(records: XingtuAnswerRecord[], base?: string, pool?: XingtuQuestion[]): unknown[];
    today(): string;
    validDate(value: string): boolean;
    addDays(value: string, n: number): string;
    daysUntil(date: string, base?: string): number | null;
    wrongQuestions(records: XingtuAnswerRecord[], pool?: XingtuQuestion[]): XingtuQuestion[];
    buildPlan(examDate: string, minutes: number, records: XingtuAnswerRecord[], base?: string, pool?: XingtuQuestion[]): unknown[];
    [key: string]: unknown;
  }

  interface Window {
    XingtuCourse?: { documents: unknown[]; sources: XingtuSource[]; questions: XingtuQuestion[] };
    XingtuRag?: Record<string, unknown>;
    XingtuLocalAnswer?: Record<string, unknown>;
    XingtuLearning?: XingtuLearningAPI;
    XingtuSSE?: {
      readSSE(stream: ReadableStream<Uint8Array>, options?: { signal?: AbortSignal }): AsyncGenerator<string, void, unknown>;
    };
    XingtuContext?: {
      CONTEXT_LIMITS: Readonly<{ sources: number; quote: number; questions: number; records: number }>;
      normalizeContext(input?: Record<string, unknown>): XingtuLearningContext;
    };
    XingtuTasks?: {
      conversationReply(question: string, mode?: string): string | null;
      routeTask(question: string, mode?: string): string;
      requiresCourseEvidence(question: string, mode?: string): boolean;
      refersToPrevious(question: string): boolean;
      [key: string]: unknown;
    };
    XingtuMCPTrace?: {
      render(message: { mcpCalls?: XingtuMcpToolCall[]; trace?: XingtuMcpToolCall[] }): string;
      renderInline(calls: XingtuMcpToolCall[]): string;
    };
    XingtuPlatform?: Record<string, unknown>;
    XingtuRich?: { escape(input: unknown): string; [key: string]: unknown };
    XingtuAsk?: (question: string) => unknown;
    toast?: (text: string, options?: Record<string, unknown>) => unknown;
  }
}
