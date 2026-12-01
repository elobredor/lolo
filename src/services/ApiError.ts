export class ApiError extends Error {
  constructor(message: string, public status?: number, public code?: string, public details?: unknown, public requestId?: string) {
    super(message); this.name = 'ApiError';
  }
}
