import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Hero from "@/components/sections/Hero";
import AboutSection from "@/components/sections/AboutSection";
import WhyChooseUs from "@/components/sections/WhyChooseUs";
import BusinessOpportunities from "@/components/sections/BusinessOpportunities";
import SoftwarePortfolio from "@/components/sections/SoftwarePortfolio";
import InvestmentPlans from "@/components/sections/InvestmentPlans";
import SupportSection from "@/components/sections/SupportSection";
import HowItWorks from "@/components/sections/HowItWorks";
import WhoCanApply from "@/components/sections/WhoCanApply";
import FaqSection from "@/components/sections/FaqSection";
import ApplyContactSection from "@/components/sections/ApplyContactSection";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Navbar />
      <main className="flex-1">
        <Hero />
        <AboutSection />
        <WhyChooseUs />
        <BusinessOpportunities />
        <SoftwarePortfolio />
        <InvestmentPlans />
        <SupportSection />
        <HowItWorks />
        <WhoCanApply />
        <FaqSection />
        <ApplyContactSection />
      </main>
      <Footer />
    </div>
  );
}
