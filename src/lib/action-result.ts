export type ServerFieldErrors = Record<string, string[] | undefined>;

export type ActionFailure = {
  ok: false;
  error: string;
  fieldErrors?: ServerFieldErrors;
  /** Kode mesin opsional agar UI bisa menawarkan tindakan lanjutan. */
  code?: string;
};

export type ActionSuccess = { ok: true; message: string };

export type ActionResult = ActionSuccess | ActionFailure;

export function failure(
  error: string,
  options?: { fieldErrors?: ServerFieldErrors; code?: string },
): ActionFailure {
  return { ok: false, error, ...options };
}

export function success(message: string): ActionSuccess {
  return { ok: true, message };
}
