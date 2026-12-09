import Image from "next/image";
import logo from "../../public/logo.png";

/** The school's logo and name. Fills the left half of the screen on wide screens. */
export function BrandPanel() {
  return (
    <section className="relative flex flex-col items-center justify-center gap-4 overflow-hidden bg-gradient-to-br from-brand-light via-white to-orange-50 px-6 pt-[max(2rem,env(safe-area-inset-top))] pb-8 text-center md:min-h-dvh md:gap-6 md:py-12">
      <Image
        src={logo}
        alt="Chitturi Vidyalayam logo"
        priority
        sizes="(min-width: 1024px) 384px, (min-width: 768px) 288px, 160px"
        className="size-40 object-contain drop-shadow-lg sm:size-48 md:size-72 lg:size-96"
      />
      <p className="text-lg font-semibold text-brand-dark md:text-xl" lang="te">చిట్టూరి విద్యాలయం</p>
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-1.5 bg-accent md:inset-y-0 md:right-0 md:left-auto md:h-auto md:w-1.5" />
    </section>
  );
}
