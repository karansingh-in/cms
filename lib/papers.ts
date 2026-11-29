export type Paper = {
  id: string;
  title: string;
  authors: string[];
  abstract: string;
  pdfUrl: string;
  source: string;
  publishedAt: string;
  score: number;
  whyRead: string;
  topics: string[];
  fetchedAt: string;
  date: string | null;
};

export type PaperState = {
  status: "unread" | "read" | "saved";
  feedback: "up" | "down" | null;
  readAt: string | null;
};

export const EMPTY_PAPER_STATE: PaperState = { status: "unread", feedback: null, readAt: null };
