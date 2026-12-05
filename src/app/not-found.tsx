export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold">Halaman tidak ditemukan</h2>
        <p className="text-sm text-muted-foreground">
          Tautan yang Anda buka tidak tersedia atau sudah dipindahkan.
        </p>
      </div>
      <a
        href="/overview"
        className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
      >
        Kembali ke Ringkasan
      </a>
    </div>
  );
}
