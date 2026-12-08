const BATAS_MUAT_MS = 30_000;

export function denganBatasMuat<T>(promise: Promise<T>, batasMs = BATAS_MUAT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Waktu pemuatan habis.")), batasMs);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error: unknown) => { clearTimeout(timer); reject(error); },
    );
  });
}
