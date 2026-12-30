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

/** Penanda sesi habis, dipakai `callAction` untuk menawarkan masuk lagi. */
export const SESSION_EXPIRED_CODE = "session_expired";

/** Kiriman sebelumnya sudah tersimpan, tetapi isiannya kini berbeda. */
export const ALREADY_SAVED_CODE = "already_saved";

export function sessionExpired(): ActionFailure {
  return failure("Sesimu sudah habis. Masuk lagi, ya.", {
    code: SESSION_EXPIRED_CODE,
  });
}

export function success(message: string): ActionSuccess {
  return { ok: true, message };
}
