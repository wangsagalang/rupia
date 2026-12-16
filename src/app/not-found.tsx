export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold">Halaman tidak ditemukan</h2>
        <p className="text-sm text-muted-foreground">
          Halaman ini tidak ada atau sudah dipindahkan.
        </p>
      </div>
      <a
        href="/overview"
        className="inline-flex h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-[0_8px_24px_-12px_var(--ring)] transition-opacity hover:opacity-90"
      >
        Kembali ke Ringkasan
      </a>
    </div>
  );
}
