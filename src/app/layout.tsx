import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import { errorStats } from "@/lib/errorLog";
import { ensureLocalUser } from "@/lib/user";

export const metadata: Metadata = {
  title: "Feinschliff",
  description: "Der letzte Schliff — B1-Diagnose und fehlergetriebenes Drilling.",
};

const NAV = [
  { href: "/", label: "Übersicht", hint: "Dashboard" },
  { href: "/path", label: "14-Tage-Pfad", hint: "Plan" },
  { href: "/listening", label: "Hörlabor", hint: "Listening Lab" },
  { href: "/writing", label: "Schreiben", hint: "Writing" },
  { href: "/speaking", label: "Sprechen", hint: "Speaking" },
  { href: "/drills", label: "Drills", hint: "Automaticity" },
  { href: "/diagnostic", label: "Diagnose", hint: "Diagnostic" },
  { href: "/errors", label: "Fehlerlog", hint: "Error log" },
];

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Single local user is guaranteed to exist. Cheap upsert on every load keeps
  // dev-reset painless; wrapped so a cold DB doesn't crash the shell.
  let stats = { active: 0, retired: 0, dismissed: 0, due: 0 };
  try {
    await ensureLocalUser();
    stats = await errorStats();
  } catch {
    // DB not migrated yet — render the shell so the user can see setup hints.
  }

  return (
    <html lang="de">
      <body>
        <div className="min-h-screen md:flex">
          <aside className="border-line bg-panel md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:border-r">
            <div className="flex items-baseline gap-2 px-5 py-5">
              <span className="text-lg font-semibold tracking-tight">
                Feinschliff
              </span>
            </div>
            <nav className="flex flex-wrap gap-1 px-3 pb-4 md:flex-col md:flex-nowrap">
              {NAV.map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  className="hover:bg-signal-soft group flex items-center justify-between rounded px-3 py-2 text-sm text-ink-soft hover:text-ink"
                >
                  <span>{n.label}</span>
                  {n.href === "/errors" && stats.active > 0 ? (
                    <span className="tabular bg-signal-soft text-signal rounded px-1.5 py-0.5 text-xs">
                      {stats.active}
                    </span>
                  ) : n.href === "/drills" && stats.due > 0 ? (
                    <span className="tabular bg-warn-soft text-warn rounded px-1.5 py-0.5 text-xs">
                      {stats.due} fällig
                    </span>
                  ) : null}
                </Link>
              ))}
            </nav>
            <div className="hidden px-5 py-4 text-xs text-ink-faint md:block">
              Einzelnutzer · lokal
            </div>
          </aside>
          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </body>
    </html>
  );
}
