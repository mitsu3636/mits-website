import { lazy, Suspense } from "react";
import Header from "@/components/Header";
import HeroSection from "@/components/HeroSection";
import SEO from "@/components/SEO";
import { CORE_SEO_META } from "@/data/seoMetadata";

const RankingsSection = lazy(() => import("@/components/RankingsSection"));
const AboutSection = lazy(() => import("@/components/AboutSection"));
const AcademicsSection = lazy(() => import("@/components/AcademicsSection"));
const AdmissionHighlight = lazy(() => import("@/components/AdmissionHighlight"));
const PlacementsSection = lazy(() => import("@/components/PlacementsSection"));
const NewsEventsSection = lazy(() => import("@/components/NewsEventsSection"));
const TestimonialsSection = lazy(() => import("@/components/TestimonialsSection"));
const CampusLifeSection = lazy(() => import("@/components/CampusLifeSection"));
const Footer = lazy(() => import("@/components/Footer"));
const FloatingAutonomousTab = lazy(() => import("@/components/FloatingAutonomousTab"));
const AdmissionModal = lazy(() => import("@/components/AdmissionModal"));

const orgSchema = {
  "@context": "https://schema.org",
  "@type": ["CollegeOrUniversity", "EducationalOrganization"],
  "name": "Madanapalle Institute of Technology & Science",
  "alternateName": "MITS Madanapalle",
  "url": "https://mits.ac.in/university",
  "logo": "https://mits.ac.in/university/mits-logo.png",
  "description": "NAAC A+ accredited, UGC-recognised Deemed University in Andhra Pradesh offering B.Tech, M.Tech, MBA and MCA programmes.",
  "address": {
    "@type": "PostalAddress",
    "streetAddress": "Post Box No. 4, Angallu, Madanapalle-Kadiri Road, Kurabalakota Mandal",
    "addressLocality": "Madanapalle",
    "addressRegion": "Andhra Pradesh",
    "postalCode": "517325",
    "addressCountry": "IN"
  },
  "telephone": "+91-7330803555",
  "email": "info@mits.ac.in",
  "sameAs": [
    "https://mits.ac.in",
    "https://mits.ac.in/university/",
    "https://www.facebook.com/MITSMadanapalle",
    "https://www.linkedin.com/school/madanapalle-institute-of-technology-science",
    "https://www.youtube.com/@MITSMadanapalle",
    "https://www.instagram.com/mits_madanapalle/"
  ]
};

const Index = () => {
  const homeSeo = CORE_SEO_META.homepage;
  return (
    <div className="min-h-screen">
      <SEO
        title={homeSeo.title}
        description={homeSeo.description}
        keywords={homeSeo.keywords}
        canonical="/"
        jsonLd={orgSchema}
      />
      <Header />
      {/* Spacer: mobile = h-16 (64px nav only), md = h-16+h-9 (100px), lg = h-20+h-9 (116px) */}
      <div className="h-16 md:h-[100px] xl:h-[116px] shrink-0" />
      <main>
        <HeroSection />
        {/* Accent ticker bar */}
        <div className="relative z-10 bg-primary">
          <div className="container mx-auto px-4 py-3 flex items-center justify-center gap-6 flex-wrap">
            {["NAAC A+ Accredited", "UGC Recognized", "AICTE Approved", "NBA Accredited", "NIRF Ranked"].map((label, i) => (
              <span key={label} className="flex items-center gap-2 text-sm font-semibold text-primary-foreground uppercase tracking-widest">
                <span className="w-2 h-2 rounded-full bg-accent inline-block" />
                {label}
                {i < 4 && <span className="w-px h-4 bg-primary-foreground/25 ml-4 hidden sm:block" />}
              </span>
            ))}
          </div>
          <div className="h-[3px] bg-gradient-to-r from-transparent via-accent to-transparent" />
        </div>
        <Suspense fallback={null}>
          <RankingsSection />
          <AboutSection />
          <AcademicsSection />
          <AdmissionHighlight />
          <PlacementsSection />
          <NewsEventsSection />
          <TestimonialsSection />
          <CampusLifeSection />
        </Suspense>
      </main>
      <Suspense fallback={null}>
        <FloatingAutonomousTab />
        <AdmissionModal />
        <Footer />
      </Suspense>
    </div>
  );
};

export default Index;
