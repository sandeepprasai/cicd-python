export type Status =
  | "saved"
  | "applied"
  | "interviewing"
  | "offer"
  | "rejected"
  | "withdrawn";

export interface Application {
  id: number;
  company: string;
  role: string;
  status: Status;
  applied_date: string | null;
  link: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}
