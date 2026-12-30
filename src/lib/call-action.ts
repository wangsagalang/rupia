import {
  unstable_isUnrecognizedActionError,
  unstable_rethrow,
} from "next/navigation";
import { toast } from "sonner";
import { SESSION_EXPIRED_CODE } from "@/lib/action-result";

const PROBLEM_TOAST_ID = "action-problem";
const SUCCESS_TOAST_ID = "action-success";

/** Lama tombol "Urungkan" tersedia; berhenti menghitung saat disentuh kursor. */
export const UNDO_SECONDS = 15;

/**
 * Pesan yang menetap sampai ditutup. Dipakai untuk masalah yang harus terlihat
 * walau form sedang di dalam dialog atau tergulir jauh.
 */
export function showActionProblem(
  title: string,
  description?: string,
  action?: { label: string; onClick: () => void },
) {
  toast.error(title, {
    id: PROBLEM_TOAST_ID,
    description,
    action,
    duration: Number.POSITIVE_INFINITY,
    closeButton: true,
  });
}

/**
 * Pesan berhasil yang terlihat di mana pun halaman sedang tergulir. Dengan
 * `undo`, pesannya bertahan lebih lama dan punya tombol "Urungkan".
 */
export function showActionSuccess(
  message: string,
  undo?: { id: string; onClick: () => void },
) {
  toast.success(message, {
    id: undo ? `undo-${undo.id}` : SUCCESS_TOAST_ID,
    action: undo ? { label: "Urungkan", onClick: undo.onClick } : undefined,
    duration: undo ? UNDO_SECONDS * 1000 : 6000,
    closeButton: true,
  });
}

/**
 * Menjalankan server action dari form. Bila koneksi putus atau sesi habis,
 * hasilnya null dan pesannya sudah ditampilkan: biarkan form apa adanya supaya
 * isian pengguna tidak hilang.
 *
 * Isi `mayDuplicate` untuk penyimpanan yang bisa tercatat dua kali bila dikirim
 * ulang, karena balasan yang hilang tidak berarti datanya gagal tersimpan.
 */
export async function callAction<T>(
  run: () => Promise<T>,
  { mayDuplicate = false }: { mayDuplicate?: boolean } = {},
): Promise<T | null> {
  let result: T;
  try {
    result = await run();
  } catch (error) {
    // redirect() dari server action juga dilempar sebagai error.
    unstable_rethrow(error);
    console.warn("[rupia:action]", error);

    if (unstable_isUnrecognizedActionError(error)) {
      showActionProblem(
        "RUPIA baru saja diperbarui",
        "Perubahan ini belum tersimpan. Salin isianmu, lalu muat ulang halaman.",
      );
    } else {
      showActionProblem(
        navigator.onLine ? "Server belum menjawab" : "Internet terputus",
        mayDuplicate
          ? "Isianmu masih ada, tapi mungkin sudah tersimpan. Setelah internet kembali, buka halaman ini di tab baru dan cek daftarnya sebelum menyimpan lagi."
          : "Isianmu masih ada. Periksa internet, lalu coba lagi.",
      );
    }
    return null;
  }

  if (isSessionExpired(result)) {
    showActionProblem(
      "Sesimu sudah habis",
      "Belum tersimpan, tapi isianmu masih ada. Masuk lagi di tab baru, lalu kembali ke sini dan coba lagi.",
      {
        label: "Masuk lagi",
        onClick: () => window.open("/login", "_blank", "noopener"),
      },
    );
    return null;
  }

  toast.dismiss(PROBLEM_TOAST_ID);
  return result;
}

function isSessionExpired(result: unknown): boolean {
  return (
    typeof result === "object" &&
    result !== null &&
    "code" in result &&
    result.code === SESSION_EXPIRED_CODE
  );
}
