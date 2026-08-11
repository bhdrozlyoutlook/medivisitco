import Link from "next/link";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link className={`brand ${compact ? "brand-compact" : ""}`} href="/" aria-label="Medivisitco ana sayfa">
      <span className="brand-mark"><i /><i /><i /></span>
      <span>medi<strong>visit</strong>co</span>
    </Link>
  );
}
