/**
 * Error de negocio con un tipo que se traduce a un estado HTTP. El mensaje se
 * muestra al cliente, asi que va en castellano y sin datos internos.
 */
const TYPES = {
  INVALID_DATA: "invalid_data",
  NOT_ALLOWED: "not_allowed",
  NOT_FOUND: "not_found",
  CONFLICT: "conflict",
  UNAUTHORIZED: "unauthorized",
  UNEXPECTED_STATE: "unexpected_state",
} as const

export type AppErrorType = (typeof TYPES)[keyof typeof TYPES]

const STATUS: Record<AppErrorType, number> = {
  invalid_data: 400,
  not_allowed: 400,
  unauthorized: 401,
  not_found: 404,
  conflict: 409,
  unexpected_state: 500,
}

export class AppError extends Error {
  static Types = TYPES

  constructor(
    public readonly type: AppErrorType,
    message: string
  ) {
    super(message)
    this.name = "AppError"
  }

  get status(): number {
    return STATUS[this.type]
  }
}

export const isAppError = (e: unknown): e is AppError => e instanceof AppError
