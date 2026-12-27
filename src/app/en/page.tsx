import { HeroAnimation, type HeroText } from "@/components/site/HeroAnimation";
import { WaitlistForm } from "@/components/site/WaitlistForm";
import { IconBuilding, IconCalendar, IconCheck, IconClock, IconImage, IconLayers, IconShield, IconSparkle } from "@/components/site/icons";
import { ACTIVE_PLATFORMS } from "@/lib/features";
import { YOUTUBE_AI_NOTE_EN } from "@/lib/legal";
import { PLATFORM_LABEL } from "@/lib/format";
import { HOME_LANGUAGES, pageMetadata } from "@/lib/seo";
import { BRAND_RANGES, BUSINESS_TYPES, WAITLIST_NETWORKS } from "@/lib/waitlist";
import type { Platform } from "@/generated/prisma/enums";

// Página em inglês para medir interesse fora do Brasil (lista de espera).
// Texto escrito para o público de fora, não uma tradução da home: junto com o hreflang,
// o Google entende /en como a versão em inglês de /, e não como conteúdo duplicado.
const TITLE = "Social media scheduler for every network at once | Postador.site";
const DESCRIPTION =
  "Upload once, write your caption and pick a time. Postador.site publishes to Instagram, Facebook, TikTok, YouTube, Pinterest, Threads and Bluesky for you. Join the waitlist for early access.";

export const metadata = pageMetadata({ description: DESCRIPTION, path: "/en", fullTitle: TITLE, languages: HOME_LANGUAGES, locale: "en_US" });

const ORDER: Platform[] = ["INSTAGRAM", "FACEBOOK", "TIKTOK", "YOUTUBE", "PINTEREST", "THREADS", "BLUESKY", "X"];

const HERO: HeroText = {
  aria: "Animation: one post sent from Postador.site is published to {n} social networks",
  badge: "VIDEO 0:15",
  caption: "Our holiday sale starts today!",
  tags: "#holidaysale #shoplocal",
  button: "Schedule today 6:00 PM",
  done: "{n} networks published",
  doneSub: "while you were with customers",
};

const FEATURES = [
  { t: "One upload, every network", d: "Send your photo or video once. Postador.site delivers it to each network in the right format, no more posting the same thing seven times.", Icon: IconClock, color: "#0A6CF0", bg: "#EEF5FF" },
  { t: "Plan weeks ahead", d: "Fill your calendar for the week or the month. Posts go out on time, even on weekends and holidays.", Icon: IconCalendar, color: "#E8590C", bg: "#FFF3EB" },
  { t: "All your brands in one place", d: "Keep each business or client in its own space, with its own accounts, and switch between them in one click.", Icon: IconBuilding, color: "#14915A", bg: "#ECF9F2" },
  { t: "AI that writes with you", d: "Get caption and hashtag ideas, create images and short videos, and turn competitor research into post ideas.", Icon: IconSparkle, color: "#7A5AF8", bg: "#F4F1FF" },
  { t: "Design in Canva, post from here", d: "Open your post's photo in Canva, finish the design, and come back: the image lands in the post with your caption and networks still there. Coming soon.", Icon: IconImage, color: "#0A8F98", bg: "#E6F8F9" },
  { t: "Native posts, not reshares", d: "Facebook and Instagram are published separately, as real native posts, instead of one network sharing to the other.", Icon: IconLayers, color: "#D6246E", bg: "#FDEEF4" },
  { t: "Safe by design", d: "We never see your social media passwords. Accounts connect through each network's official login, and you can disconnect anytime.", Icon: IconShield, color: "#1F2328", bg: "#F1F2F4" },
];

const STEPS = [
  { t: "Connect your accounts", d: "Log in to each network once, through its official screen." },
  { t: "Upload and write", d: "Add your photo or video, write the caption (or ask the AI), and choose the networks." },
  { t: "Pick a time and relax", d: "Postador.site publishes for you and shows what's scheduled, published, or needs attention." },
];

const FAQ = [
  { q: "When will Postador.site be available in English?", a: "Postador.site already runs every day for businesses in Brazil. We're preparing the English version now, and people on the waitlist will be the first to get access." },
  { q: "How much will it cost?", a: "Plans will be monthly or yearly, billed in US dollars, with a free trial and no credit card needed to start. Waitlist members will get the prices before anyone else." },
  { q: "Which networks are supported?", a: "Instagram, Facebook Pages, TikTok, YouTube, Pinterest, Threads and Bluesky, with photos and videos." },
  { q: "Can AI assistants or MCP access my YouTube channel?", a: YOUTUBE_AI_NOTE_EN },
  { q: "Is it for agencies too?", a: "Yes. You can manage many brands from one account, invite your team, and send posts to clients for approval before they go live." },
  { q: "What happens to my email?", a: "We only use it to tell you about the English launch. Write to contato@postador.site and we'll delete it." },
];

export default function EnglishHome() {
  const platforms = ORDER.filter((p) => ACTIVE_PLATFORMS.includes(p));
  const networks = WAITLIST_NETWORKS.filter((p) => ACTIVE_PLATFORMS.includes(p)).map((p) => ({ value: p, label: PLATFORM_LABEL[p] }));
  return (
    <>
      <section className="bg-dots relative overflow-hidden text-white">
        <div aria-hidden className="pointer-events-none absolute -right-40 -top-56 size-[640px] rounded-full bg-[radial-gradient(circle,rgba(10,108,240,.45),rgba(10,108,240,0)_65%)]" />
        <div className="relative mx-auto flex max-w-6xl flex-wrap items-center gap-x-12 gap-y-20 px-6 pb-28 pt-12 md:pt-16">
          <div className="min-w-0 flex-[1_1_480px]">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#8DB8FA]/35 bg-brand/20 px-3.5 py-1.5 text-sm font-semibold text-[#B9D3FC]">
              <span className="size-2 rounded-full bg-go" /> Early access · English version
            </p>
            <h1 className="mt-6 text-5xl font-black leading-[1.02] tracking-tight md:text-6xl">
              Post everywhere <span className="text-brand-light">in one click.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/75 md:text-xl">
              Upload your photo or video once, write the caption and pick a time. Postador.site publishes it to {platforms.length} social networks while you get on with your day.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-5">
              <a href="#waitlist" className="cta anim-pulse rounded-2xl bg-brand px-10 py-5 text-xl font-black tracking-wide text-white hover:bg-brand-dark md:text-2xl">JOIN THE WAITLIST</a>
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-[15px] text-white/80">
              {["Free to join", "Prices in US dollars", "First access at launch"].map((t) => <li key={t} className="flex items-center gap-2"><IconCheck className="size-4 text-go" />{t}</li>)}
            </ul>
          </div>
          <div className="min-w-0 flex-[1_1_480px]">
            <HeroAnimation platforms={platforms} text={HERO} />
          </div>
        </div>
        <div className="relative overflow-hidden border-t border-white/10 bg-white/[.03] py-4" aria-hidden>
          <div className="anim-marquee flex w-max gap-14 whitespace-nowrap text-xl font-extrabold text-white/45">
            {[...platforms, ...platforms, ...platforms, ...platforms].map((p, i) => <span key={i}>{PLATFORM_LABEL[p]}</span>)}
          </div>
        </div>
      </section>

      <section id="features" className="scroll-mt-6 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <p className="text-center text-sm font-extrabold tracking-[.12em] text-brand">FEATURES</p>
          <h2 className="mx-auto mt-3 max-w-3xl text-center text-4xl font-black leading-tight tracking-tight md:text-5xl">Spend less time posting and more time running your business.</h2>
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ t, d, Icon, color, bg }, i) => (
              <div key={t} className={`lift rounded-3xl p-8 ${i === FEATURES.length - 1 && FEATURES.length % 3 === 1 ? "lg:col-start-2" : ""}`} style={{ background: bg }}>
                <span className="flex size-14 items-center justify-center rounded-2xl text-white" style={{ background: color }}><Icon className="size-7" /></span>
                <h3 className="mt-5 text-xl font-extrabold">{t}</h3>
                <p className="mt-2.5 leading-relaxed text-black/70">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-6 bg-[#F2F5FA]">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <h2 className="text-center text-4xl font-black tracking-tight">How it works</h2>
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.t} className="rounded-3xl border border-black/10 bg-white p-8">
                <span className="flex size-10 items-center justify-center rounded-full bg-brand text-lg font-black text-white">{i + 1}</span>
                <h3 className="mt-5 text-xl font-extrabold">{s.t}</h3>
                <p className="mt-2 leading-relaxed text-black/70">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="waitlist" className="scroll-mt-6 bg-dots text-white">
        <div className="mx-auto grid max-w-6xl items-start gap-12 px-6 py-24 lg:grid-cols-[1fr_1.3fr]">
          <div>
            <p className="text-sm font-extrabold tracking-[.12em] text-brand-light">EARLY ACCESS</p>
            <h2 className="mt-3 text-4xl font-black leading-tight tracking-tight md:text-5xl">Be the first to try Postador.site in English.</h2>
            <p className="mt-5 text-lg leading-relaxed text-white/75">Tell us a little about how you post today. It takes 30 seconds and helps us build the right thing for you.</p>
            <ul className="mt-7 space-y-3 text-white/85">
              {["Early access before the public launch", "Prices in US dollars, sent to you first", "A direct line to the team building it"].map((t) => (
                <li key={t} className="flex gap-2.5"><IconCheck className="mt-1 size-4 flex-none text-go" />{t}</li>
              ))}
            </ul>
          </div>
          <div className="relative">
            <WaitlistForm
              businessTypes={Object.entries(BUSINESS_TYPES).map(([value, label]) => ({ value, label }))}
              brandRanges={[...BRAND_RANGES]}
              networks={networks}
            />
          </div>
        </div>
      </section>

      <section id="faq" className="scroll-mt-6 bg-white">
        <div className="mx-auto max-w-3xl px-6 py-24">
          <h2 className="text-center text-4xl font-black tracking-tight">Questions</h2>
          <div className="mt-10 divide-y divide-black/10 rounded-3xl border border-black/10">
            {FAQ.map((f) => (
              <details key={f.q} className="group p-6">
                <summary className="cursor-pointer list-none text-lg font-bold">{f.q}</summary>
                <p className="mt-3 leading-relaxed text-black/70">{f.a}</p>
              </details>
            ))}
          </div>
          <p className="mt-8 rounded-2xl border border-black/10 px-6 py-5 text-sm leading-relaxed text-black/65">
            <strong className="text-black/80">YouTube and AI:</strong> {YOUTUBE_AI_NOTE_EN}{" "}
            See our <a href="/privacidade" className="font-semibold text-brand underline">Privacy Policy</a>.
          </p>
        </div>
      </section>
    </>
  );
}
