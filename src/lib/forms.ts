import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import type { ServerFieldErrors } from "@/lib/action-result";

/** Menampilkan error validasi dari server pada field form yang sesuai. */
export function applyFieldErrors<T extends FieldValues>(
  setError: UseFormSetError<T>,
  fieldErrors?: ServerFieldErrors,
) {
  if (!fieldErrors) return;
  for (const [name, messages] of Object.entries(fieldErrors)) {
    const message = messages?.[0];
    if (message) {
      setError(name as Path<T>, { type: "server", message });
    }
  }
}
