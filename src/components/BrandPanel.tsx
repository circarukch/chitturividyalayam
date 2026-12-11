import Image from "next/image";
import logo from "../../public/logo.png";

/** The school's logo. Fills the left half of the screen on wide screens. */
export function BrandPanel() {
  return (
    <section className="relative flex flex-col items-center justify-center gap-4 overflow-hidden bg-gradient-to-br from-brand-light via-white to-orange-50 px-6 pt-[max(2rem,env(safe-area-inset-top))] pb-8 text-center md:min-h-dvh md:gap-6 md:py-12">
      {/* A plain link, so a click reloads the page and lands on the home page. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full reload is wanted here */}
      <a href="/" aria-label="Chitturi Vidyalayam home" className="rounded-full">
        <Image
          src={logo}
          alt="Chitturi Vidyalayam logo"
          priority
          sizes="(min-width: 1024px) 384px, (min-width: 768px) 288px, 160px"
          className="size-40 object-contain drop-shadow-lg sm:size-48 md:size-72 lg:size-96"
        />
      </a>
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 logo-divider h-2 md:inset-y-0 md:right-0 md:left-auto md:h-auto md:w-2"
      />
    </section>
  );
}
