import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="text-lg font-semibold tracking-tight">
      Postador<span className="text-brand">.site</span>
    </Link>
  );
}
