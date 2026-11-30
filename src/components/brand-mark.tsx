import Image from "next/image";

export function BrandMark() {
  return (
    <span className="relative block size-[var(--space-10)] shrink-0">
      <Image
        alt=""
        className="object-contain"
        fill
        priority
        sizes="40px"
        src="/siap-mark.png"
      />
    </span>
  );
}
