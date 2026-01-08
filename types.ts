export interface DreamAnalysis {
  title: string;
  transcription: string;
  interpretation: string;
  themes: string[];
  emotions: { name: string; value: number }[]; // For Recharts
  archetypes: string[];
  actionableAdvice: string;
  suggestedTags: string[];
}

export interface DreamEntry {
  id: string;
  date: string;
  audioBlob?: Blob; // Not persisted in local storage usually due to size, but kept in memory for session
  audioBase64?: string; // Stored if needed, or just store text
  analysis: DreamAnalysis;
  imageUrl?: string;
  tags: string[]; // User defined or AI suggested tags
}

export enum AppState {
  IDLE = 'IDLE',
  RECORDING = 'RECORDING',
  PROCESSING = 'PROCESSING',
  VIEWING = 'VIEWING',
  HISTORY = 'HISTORY'
}