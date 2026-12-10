import Link from "next/link";
import { Logo } from "@/components/logo";
import { getContactSettings } from "@/lib/content";

export async function Footer() {
  const contact = await getContactSettings();
  return (
    <footer className="keep-dark bg-ink text-paper">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo tone="paper" />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#b8b8b2]">
            Websites, web applications and business systems, designed and engineered to run real operations.
          </p>
        </div>
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#8c8c86]">Company</p>
          <ul className="mt-4 space-y-2 text-sm">
            {[
              ["/services", "Services"],
              ["/portfolio", "Portfolio"],
              ["/about", "About Z.Dev"],
              ["/founder", "Founder"],
              ["/contact", "Contact"],
            ].map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="text-[#d6d6d0] hover:text-paper">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#8c8c86]">Get in touch</p>
          <ul className="mt-4 space-y-2 text-sm text-[#d6d6d0]">
            {contact.email && (
              <li>
                <a href={`mailto:${contact.email}`} className="hover:text-paper">
                  {contact.email}
                </a>
              </li>
            )}
            {contact.socials?.map((s) => (
              <li key={s.url}>
                <a href={s.url} className="hover:text-paper" rel="noopener noreferrer" target="_blank">
                  {s.label}
                </a>
              </li>
            ))}
            <li>
              <Link href="/contact" className="hover:text-paper">
                Send a project inquiry
              </Link>
            </li>
            <li>
              <Link href="/login" className="hover:text-paper">
                Team and client sign-in
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-[#2a2a2a]">
        <p className="mx-auto max-w-6xl px-5 py-6 text-xs text-[#8c8c86] sm:px-8">© Z.Dev. All rights reserved.</p>
      </div>
    </footer>
  );
}
