export type Kind =
  | "short"
  | "long"
  | "choice"
  | "dropdown"
  | "email"
  | "number"
  | "yesno"
  | "rating";
export type Question = {
  id: string;
  type: Kind;
  title: string;
  description: string;
  options: string[];
  scale: number;
  required: boolean;
};
export type Screen = { title: string; description: string };
export type Theme = {
  primary: string;
  background: string;
  font: "Sans" | "Serif" | "Mono";
};
export type Preferences = {
  theme: Theme;
  welcome: Screen & { enabled: boolean };
  thanks: Screen;
};
export type Summary = {
  id: string;
  title: string;
  cover: number;
  public_id: string;
  revision: number;
  live_revision: number | null;
  responses: number;
  status: "published" | "draft";
  updated_at: string;
};
export type Survey = {
  title: string;
  revision: number;
  settings: Preferences;
  questions: Question[];
};
export type FormDoc = Summary & Survey;
export type Value = string | number;
export type Entry = {
  id: string;
  submitted_at: string;
  revision: number;
  answers: { title: string; value: Value | null }[];
};
export type Metrics = {
  total: number;
  completed: number;
  questions: {
    title: string;
    type: Kind;
    description: string;
    count: number;
    average: number | null;
    distribution: { label: string; count: number }[];
    samples: Value[];
  }[];
};
