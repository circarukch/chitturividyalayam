import Image from "next/image";

/** The school's logo and name. Fills the left half of the screen on wide screens. */
export function BrandPanel() {
  return (
    <section className="flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-brand to-brand-dark px-6 pt-[max(2rem,env(safe-area-inset-top))] pb-8 text-center text-white md:min-h-dvh md:gap-6 md:py-12">
      <Image
        src="/logo.svg"
        alt="Chitturi Vidyalayam logo"
        width={320}
        height={320}
        priority
        className="size-28 object-contain sm:size-36 md:size-64 lg:size-80"
      />
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl md:text-4xl">Chitturi Vidyalayam</h1>
        <p className="mt-1 text-white/85 md:text-lg" lang="te">చిట్టూరి విద్యాలయం</p>
      </div>
    </section>
  );
}
