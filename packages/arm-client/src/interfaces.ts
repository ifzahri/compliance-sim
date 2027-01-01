export interface ArmResponse {
  status: number;
  body: { error?: { code?: string; message?: string }; [key: string]: unknown };
}
