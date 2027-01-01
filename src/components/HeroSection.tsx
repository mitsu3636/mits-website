import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, ChevronDown, Play, Pause } from "lucide-react";
const BASE = "https://mits.edu/";
const LOCAL_BASE = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");

interface Slide {
  id: string;
  video?: string;
  image?: string;
  href?: string;
  alt?: string;
  overlay?: string;
  eyebrow?: string;
  title?: string;
  tagline?: string;
  buttons?: Array<{ label: string; href: string; style: string; external?: boolean }>;
  align?: string;
}

const slides: Slide[] = [
  {
    id: "admissions-2027",
    image: `${LOCAL_BASE}/Hero-Section/website-banner-2027.webp`,
    href: "https://admission.mits.ac.in/",
    alt: "Learn. Evolve. Innovate. Applications Open 2027 for UG, PG and Ph.D. at MITS Deemed University — Apply Now",
    buttons: [],
    align: "center",
  },
  {
    id: "campus-welcome",
    image: `${LOCAL_BASE}/Hero-Section/campus-welcome.webp`,
    overlay: "bg-[linear-gradient(90deg,rgba(7,21,37,0.85)_0%,rgba(7,21,37,0.55)_50%,rgba(7,21,37,0.15)_100%)]",
    eyebrow: "Welcome to Madanapalle Institute of Technology & Science",
    title: "MITS Madanapalle – NAAC A+ Deemed University in Andhra Pradesh",
    tagline: "A Place for Learning, Expression, Discourse & Innovation — freedom to explore, experiment, and collaborate powered by technology.",
    buttons: [
      { label: "Explore Programs", href: "/departments", style: "primary" },
      { label: "Contact Us", href: "/contact", style: "outline" },
    ],
    align: "left",
  },
  {
    id: "placements-2025-2026",
    image: `${BASE}Hero-Section/banners/placement-2025-2026.jpg`,
    buttons: [],
    align: "center",
  },
  {
    id: "cognizant-offers",
    image: `${BASE}Hero-Section/banners/cognizant_offers.jpg`,
    buttons: [],
    align: "center",
  },
  {
    id: "the-rankings-2027",
    image: `${BASE}Hero-Section/banners/times_higher_education_world_university_rankings_2027.jpeg`,
    buttons: [],
    align: "center",
  },
  {
    id: "ui-greenmetric-2026",
    image: `${BASE}Hero-Section/banners/ui_greenmetric_world_university_rankings_2026.jpeg`,
    buttons: [],
    align: "center",
  },
  {
    id: "nirf-ranking",
    image: `${BASE}Hero-Section/banners/nirf-au.jpg`,
    buttons: [],
    align: "center",
  },
  {
    id: "naac-accreditation",
    image: `${BASE}Hero-Section/banners/naac-image.jpg`,
    buttons: [],
    align: "center",
  },
  {
    id: "dataquest-ranking",
    image: `${BASE}Hero-Section/banners/dataquest-2025-26.jpg`,
    buttons: [],
    align: "center",
  },
  {
    id: "career-360-aaaa",
    image: `${BASE}Hero-Section/banners/career_360_aaaa.jpg`,
    buttons: [],
    align: "center",
  },
  {
    id: "campus-recognition",
    image: `${BASE}Hero-Section/banners/d699222bd54fd353d7e8d2f541a6f1c3.jpg`,
    buttons: [],
    align: "center",
  },
  {
    id: "correspondent-message",
    image: `${BASE}Hero-Section/banners/correspodent.jpg`,
    buttons: [],
    align: "center",
  },
  {
    id: "radio-mits",
    image: `${BASE}Hero-Section/banners/radio-mits.jpg`,
    buttons: [],
    align: "center",
  },
  {
    id: "ipfc",
    image: `${BASE}Hero-Section/banners/ipfc.png`,
    buttons: [],
    align: "center",
  },
  {
    id: "alumni",
    image: `${BASE}Hero-Section/banners/alumni-2025-26.jpg`,
    buttons: [],
    align: "center",
  },
  {
    id: "nptel",
    image: `${BASE}Hero-Section/banners/nptel-au.jpg`,
    buttons: [],
    align: "center",
  },
  {
    id: "times-engineering",
    image: `${BASE}Hero-Section/banners/times-au.jpg`,
    buttons: [],
    align: "center",
  },
  {
    id: "campus",
    video: `${BASE}Hero-Section/campuse.mp4`,
    overlay: "bg-[linear-gradient(to_bottom,rgba(0,0,0,0.62)_0%,rgba(0,0,0,0.34)_50%,rgba(0,0,0,0.65)_100%)]",
    eyebrow: "Life at MITS",
    title: "Campus Life",
    tagline: "Vibrant  •  Dynamic  •  Inspiring",
    buttons: [{ label: "Explore Campus", href: "/campus-life", style: "outline" }],
    align: "center",
  },
];

const textVariants = {
  hidden: { opacity: 0, y: 24 },
  show:   { opacity: 1, y: 0 },
  exit:   { opacity: 0, y: -16 },
};

const HeroSection = () => {
  const [current, setCurrent]           = useState(0);
  const [, setDir]                      = useState(1);
  const [isVisible, setIsVisible]       = useState(true);
  const [isPlaying, setIsPlaying]       = useState(true);
  const [isHovered, setIsHovered]       = useState(false);
  const [isTabVisible, setIsTabVisible] = useState(true);
  const videoRef   = useRef<HTMLVideoElement>(null);
  const sectionRef = useRef<HTMLElement>(null);

  const go = useCallback((next: number) => {
    setDir(next > current ? 1 : -1);
    setCurrent(next);
  }, [current]);

  const prev = () => go((current - 1 + slides.length) % slides.length);
  const next = useCallback(() => go((current + 1) % slides.length), [current, go]);

  // Listen to visibilitychange (tab focus/blur)
  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsTabVisible(document.visibilityState === "visible");
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  // IntersectionObserver
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.3 }
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  // Play/pause video on visibility, play state, or tab visibility
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const currentSlide = slides[current];
    if (!currentSlide.video) return;
    if (isVisible && isPlaying && isTabVisible) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [isVisible, current, isPlaying, isTabVisible]);

  // Reset + restart video when slide changes
  useEffect(() => {
    if (slides[current].video) {
      const video = videoRef.current;
      if (video) {
        video.currentTime = 0;
        if (isPlaying && isVisible && isTabVisible) {
          video.play().catch(() => {});
        }
      }
    }
  }, [current, isPlaying, isVisible, isTabVisible]);

  // Slide timer / video-end
  useEffect(() => {
    if (!isPlaying || !isTabVisible) return;
    if (isHovered) return;

    const currentSlide = slides[current];
    if (currentSlide.video) {
      const video = videoRef.current;
      if (!video) return;

      let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
      if (!isVisible) {
        fallbackTimer = setTimeout(() => next(), 15000);
      }

      if (video.ended) {
        next();
        return;
      }

      const onEnded = () => {
        if (isVisible) next();
      };

      video.addEventListener("ended", onEnded);
      return () => {
        if (fallbackTimer) clearTimeout(fallbackTimer);
        video.removeEventListener("ended", onEnded);
      };
    }

    const t = setInterval(next, 6000);
    return () => clearInterval(t);
  }, [next, current, isVisible, isPlaying, isHovered, isTabVisible]);

  // Preload ONLY the next image slide quietly after initial load so slide transitions feel instant
  // without downloading 30+ MB of all slides + video at page startup
  useEffect(() => {
    const nextIdx = (current + 1) % slides.length;
    const nextSlide = slides[nextIdx];
    if (!nextSlide || nextSlide.video || !nextSlide.image) return;
    const nextImage = nextSlide.image;
    const timer = setTimeout(() => {
      const img = new Image();
      img.decoding = "async";
      img.src = nextImage;
    }, current === 0 ? 1800 : 300);
    return () => clearTimeout(timer);
  }, [current]);

  const handleMouseEnter = () => {
    if (window.matchMedia("(hover: hover)").matches) {
      setIsHovered(true);
    }
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
  };

  const slide = slides[current];
  const contentAlign =
    slide.align === "left"  ? "items-start text-left"  :
    slide.align === "right" ? "items-end   text-right" :
                              "items-center text-center";

  return (
    <section
      ref={sectionRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="relative w-full overflow-hidden bg-background"
    >
      <div className="relative w-full overflow-hidden hero-section">
      {/* Active slide only: prevents browser from downloading all 16 external banners + 17.8MB video on initial load */}
      <AnimatePresence mode="sync" initial={false}>
        {(() => {
          const s = slides[current];
          return (
            <motion.div
              key={s.id}
              className="absolute inset-0 flex items-center justify-center overflow-hidden"
              initial={{ opacity: 0.4 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55, ease: "easeInOut" }}
            >
              {s.video ? (
                <video
                  ref={videoRef}
                  autoPlay
                  loop={false}
                  muted
                  playsInline
                  preload="auto"
                  {...(s.image ? { poster: s.image } : {})}
                  onCanPlay={(e) => {
                    if (isPlaying && isVisible && isTabVisible) {
                      e.currentTarget.play().catch(() => {});
                    }
                  }}
                  className="w-full h-full object-cover bg-[#071525]"
                  style={{
                    objectFit: "cover",
                    objectPosition: "center center",
                    filter: "contrast(1.08) brightness(1.05) saturate(1.1)",
                    transform: "translateZ(0)",
                    backfaceVisibility: "hidden",
                    WebkitBackfaceVisibility: "hidden",
                    width: "100%",
                    height: "100%",
                  }}
                  src={s.video}
                />
              ) : s.href && s.image ? (
                <a
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.alt || s.eyebrow || s.title || s.id}
                  className="block w-full h-full pointer-events-auto cursor-pointer"
                >
                  <img
                    src={s.image}
                    alt={s.alt || s.eyebrow || s.title || s.id}
                    width={1600}
                    height={605}
                    loading="eager"
                    fetchPriority={current === 0 ? "high" : "auto"}
                    decoding={current === 0 ? "sync" : "async"}
                    className="w-full h-full object-cover"
                    style={{
                      objectFit: "cover",
                      objectPosition: "center center",
                    }}
                  />
                </a>
              ) : s.image ? (
                <img
                  src={s.image}
                  alt={s.alt || s.eyebrow || s.title || s.id}
                  width={1600}
                  height={605}
                  loading="eager"
                  fetchPriority={current === 0 ? "high" : "auto"}
                  decoding={current === 0 ? "sync" : "async"}
                  className="w-full h-full object-cover"
                  style={{
                    objectFit: "cover",
                    objectPosition: "center center",
                  }}
                />
              ) : null}
              {s.overlay ? (
                <div className={`absolute inset-0 ${s.overlay}`} />
              ) : null}
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Main content overlays */}
      <div className="absolute inset-0 z-10 flex flex-col pointer-events-none">
        {!slide.title && (
          <h1 className="sr-only">MITS Madanapalle – NAAC A+ Deemed University in Andhra Pradesh</h1>
        )}
        <div className={`flex-1 flex flex-col justify-center px-4 sm:px-10 md:px-16 lg:px-24 ${contentAlign}`}>
          {/* ── Campus Life Video Slide Content ── */}
          {slide.id === "campus" && (
            <div className="flex flex-col items-center text-center pointer-events-auto">
              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="font-body font-semibold text-[#caa74d] tracking-[0.18em] uppercase text-[10px] sm:text-xs md:text-sm mb-1.5 sm:mb-3 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]"
              >
                Life at MITS
              </motion.p>
              <motion.h2
                initial={{ opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: "easeOut" }}
                className="font-display font-bold text-white leading-[1.05] mb-1.5 sm:mb-3 md:mb-4 drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)]"
                style={{ fontSize: "clamp(1.5rem, 5vw, 4.5rem)" }}
              >
                Campus Life
              </motion.h2>
              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.1 }}
                className="font-body text-white/90 text-xs sm:text-base md:text-lg font-light mb-3 tracking-wide drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]"
              >
                Vibrant &bull; Dynamic &bull; Inspiring
              </motion.p>
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.2 }}
              >
                <Link to="/campus-life">
                  <motion.button
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.97 }}
                    className="bg-white/10 hover:bg-white/20 text-white border-2 border-white/50 hover:border-white backdrop-blur-sm font-body font-bold px-5 md:px-8 py-1.5 md:py-2.5 rounded-full text-xs md:text-sm transition-all"
                  >
                    Explore Campus
                  </motion.button>
                </Link>
              </motion.div>
            </div>
          )}

          {/* ── Slides with text content (e.g. campus-welcome) ── */}
          {slide.id !== "campus" && Boolean(slide.title) && (
            <AnimatePresence mode="wait">
              <div
                key={current}
                className={`flex flex-col ${contentAlign} max-w-xl md:max-w-2xl pointer-events-auto ${
                  slide.align === "right"
                    ? "ml-auto"
                    : slide.align === "left"
                    ? "mr-auto"
                    : "mx-auto"
                }`}
              >
                {slide.eyebrow && (
                  <motion.p
                    variants={textVariants}
                    initial="hidden"
                    animate="show"
                    exit="exit"
                    transition={{ duration: 0.3 }}
                    className="font-body font-semibold text-[#caa74d] tracking-[0.18em] uppercase text-[10px] sm:text-xs md:text-sm mb-1.5 sm:mb-2"
                  >
                    {slide.eyebrow}
                  </motion.p>
                )}
                {slide.title && (
                  <motion.h1
                    variants={textVariants}
                    initial="hidden"
                    animate="show"
                    exit="exit"
                    transition={{ duration: 0.3 }}
                    className="font-display font-bold text-white leading-[1.1] mb-2 sm:mb-3"
                    style={{ fontSize: "clamp(1.15rem, 3.2vw, 2.75rem)" }}
                  >
                    {slide.title}
                  </motion.h1>
                )}
                {slide.tagline && (
                  <motion.p
                    variants={textVariants}
                    initial="hidden"
                    animate="show"
                    exit="exit"
                    transition={{ duration: 0.3 }}
                    className="font-body text-white/90 text-xs sm:text-sm md:text-base font-light mb-3 sm:mb-4 tracking-wide line-clamp-3 sm:line-clamp-none"
                  >
                    {slide.tagline}
                  </motion.p>
                )}
                {slide.buttons && slide.buttons.length > 0 && (
                  <motion.div
                    variants={textVariants}
                    initial="hidden"
                    animate="show"
                    exit="exit"
                    transition={{ duration: 0.3 }}
                    className={`flex flex-wrap gap-2 sm:gap-3 ${
                      slide.align === "center"
                        ? "justify-center"
                        : slide.align === "right"
                        ? "justify-end"
                        : "justify-start"
                    }`}
                  >
                    {slide.buttons.map((btn) => {
                      const cls =
                        btn.style === "primary"
                          ? "bg-[#b30000] hover:bg-[#d40000] text-white border-2 border-[#b30000] hover:border-[#d40000] shadow-[0_4px_24px_rgba(179,0,0,0.4)]"
                          : "bg-white/10 hover:bg-white/20 text-white border-2 border-white/50 hover:border-white backdrop-blur-sm";
                      const inner = (
                        <motion.button
                          whileHover={{ scale: 1.04 }}
                          whileTap={{ scale: 0.97 }}
                          className={`${cls} font-body font-bold px-3 sm:px-5 md:px-7 py-1.5 sm:py-2 md:py-2.5 rounded-full text-xs sm:text-sm transition-all duration-250`}
                        >
                          {btn.label}
                        </motion.button>
                      );
                      return btn.href.startsWith("http") ? (
                        <a key={btn.label} href={btn.href} target="_blank" rel="noreferrer">
                          {inner}
                        </a>
                      ) : (
                        <Link key={btn.label} to={btn.href}>
                          {inner}
                        </Link>
                      );
                    })}
                  </motion.div>
                )}
              </div>
            </AnimatePresence>
          )}
        </div>

        {/* Bottom controls */}
        <div className="relative z-20 flex items-center justify-between px-3 sm:px-6 md:px-12 pb-1.5 sm:pb-3 pointer-events-none">
          <div className="flex items-center gap-1.5 sm:gap-2.5 mx-auto bg-black/45 backdrop-blur-sm rounded-full px-2 sm:px-3 py-1 border border-white/15 pointer-events-auto shadow-md">
            <button
              onClick={prev}
              aria-label="Previous slide"
              className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white/10 hover:bg-[#b30000] border border-white/20 hover:border-[#b30000] text-white flex items-center justify-center transition-all duration-200 hover:scale-105 shrink-0"
            >
              <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              aria-label={isPlaying ? "Pause autoplay" : "Play autoplay"}
              className="text-white/80 hover:text-[#caa74d] transition-colors p-1 focus:outline-none shrink-0"
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              ) : (
                <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              )}
            </button>
            <div className="flex items-center gap-1 sm:gap-1.5 max-w-[48vw] sm:max-w-[60vw] overflow-x-auto no-scrollbar py-0.5">
              {slides.map((_, i) => (
                <button
                  key={i}
                  onClick={() => go(i)}
                  aria-label={`Go to slide ${i + 1}`}
                  className={`rounded-full shrink-0 transition-all duration-300 ${
                    i === current
                      ? "w-4 sm:w-6 h-1 sm:h-1.5 bg-[#caa74d]"
                      : "w-1 sm:w-1.5 h-1 sm:h-1.5 bg-white/40 hover:bg-white/70"
                  }`}
                />
              ))}
            </div>
            <button
              onClick={next}
              aria-label="Next slide"
              className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white/10 hover:bg-[#b30000] border border-white/20 hover:border-[#b30000] text-white flex items-center justify-center transition-all duration-200 hover:scale-105 shrink-0"
            >
              <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
          <a
            href="#about"
            aria-label="Scroll down"
            className="text-white/50 hover:text-[#caa74d] transition-colors hidden md:block pointer-events-auto"
          >
            <ChevronDown className="w-4 h-4 md:w-5 md:h-5" />
          </a>
        </div>
      </div>
      </div>
    </section>
  );
};

export default HeroSection;
