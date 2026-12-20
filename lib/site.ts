// lib/site.ts
// ---------------------------------------------------------------------------
// ALL COMPANY DETAILS AND FRANCHISE WEBSITE CONTENT LIVE IN THIS FILE.
// ---------------------------------------------------------------------------

export type IconName =
  | "Award"
  | "Bot"
  | "BrainCircuit"
  | "Briefcase"
  | "Building2"
  | "CheckCircle2"
  | "Cloud"
  | "Code"
  | "Coins"
  | "Compass"
  | "Cpu"
  | "CreditCard"
  | "FileCheck2"
  | "FileSignature"
  | "FileText"
  | "Globe"
  | "GraduationCap"
  | "Handshake"
  | "Headset"
  | "Layers"
  | "LayoutDashboard"
  | "LifeBuoy"
  | "LineChart"
  | "Mail"
  | "MapPin"
  | "Megaphone"
  | "MessagesSquare"
  | "MonitorSmartphone"
  | "Network"
  | "Phone"
  | "Receipt"
  | "Rocket"
  | "ScanFace"
  | "Server"
  | "Settings"
  | "ShieldCheck"
  | "ShoppingCart"
  | "Smartphone"
  | "Sparkles"
  | "Target"
  | "TrendingUp"
  | "UserCheck"
  | "Users"
  | "Wallet"
  | "Car"
  | "Wrench";

/* ------------------------------ Company ---------------------------------- */

export const siteConfig = {
  name: "SBS Technologies",
  shortName: "SBS",
  subtitle: "Smart Business Solutions",
  tagline: "Experience What's Next.",
  networkName: "Franchise Partner Network",
  url: "https://sbstechnologies.in",
  description:
    "Become an SBS Technologies Franchise Partner and build your own software, IT services and AI solutions business with the support of an established technology development ecosystem.",
  keywords: [
    "SBS Technologies",
    "SBS Franchise",
    "Franchise Partner Network",
    "IT franchise India",
    "software franchise",
    "ERP CRM HRMS franchise",
    "AI solutions business",
    "Erode",
    "Tamil Nadu",
  ],

  phones: [
    { display: "+91 81440 65688", tel: "+918144065688" },
    { display: "+91 96985 29560", tel: "+919698529560" },
  ],

  email: "hr@sbstechnologies.in",

  mailRouting: {
    to: "sbstechnologies.in@gmail.com",
    cc: "nishanthvlogs71@gmail.com",
  },

  address: {
    street: "1/166, Vallalar Street, Municipal Colony Road",
    city: "Erode",
    state: "Tamil Nadu",
    postalCode: "638004",
    country: "IN",
  },
} as const;

export const fullAddress = `${siteConfig.address.street}, ${siteConfig.address.city}, ${siteConfig.address.state} – ${siteConfig.address.postalCode}.`;

/* ---------------------------- Navigation --------------------------------- */

export const navLinks = [
  { label: "About", href: "#about" },
  { label: "Why SBS", href: "#why-sbs" },
  { label: "Opportunities", href: "#opportunities" },
  { label: "Portfolio", href: "#portfolio" },
  { label: "Plans", href: "#plans" },
  { label: "Support", href: "#support" },
  { label: "Process", href: "#how-it-works" },
  { label: "FAQ", href: "#faq" },
] as const;

export const applyCta = {
  label: "Become a Franchise Partner",
  href: "#apply",
} as const;

/* ------------------------------- Hero ------------------------------------ */

export const hero = {
  brandBadge: "SBS TECHNOLOGIES • Franchise Partner Network",
  tagline: "Experience What's Next.",
  title: "Your Own Technology Business",
  titleHighlight: "Starts Here!",
  paragraphs: [
    "Become an SBS Technologies Franchise Partner and build your own software, IT services and AI solutions business with the support of an established technology development ecosystem.",
    "Start your entrepreneurial journey with professional software products, technical expertise, business development support, training and marketing resources.",
  ],
  slogan: "Start Your Business. Build Your Network. Grow With Technology.",
  primaryCta: { label: "Become a Franchise Partner", href: "#apply" },
  secondaryCta: { label: "Explore Franchise Plans", href: "#plans" },
  highlights: [
    { label: "Software Products", value: "Ready-to-Market" },
    { label: "Revenue Streams", value: "12+ Verticals" },
    { label: "Partner Tiers", value: "5 Growth Plans" },
    { label: "Ecosystem", value: "Tech, AI & Training" },
  ],
} as const;

/* ------------------------------- About ----------------------------------- */

export const about = {
  eyebrow: "ABOUT SBS TECHNOLOGIES",
  title: "Empowering Businesses Through",
  highlight: "Technology",
  paragraphs: [
    "SBS Technologies – Smart Business Solutions – is a software and technology company focused on delivering innovative digital solutions to businesses, institutions and entrepreneurs.",
    "Our solutions include business automation software, ERP, CRM, HRMS, POS, e-commerce, web and mobile applications, Artificial Intelligence, cloud services and professional technology training.",
    "We are expanding our business network through a franchise partnership model to create opportunities for entrepreneurs to establish their own technology business.",
  ],
  mission: {
    label: "Our Mission",
    text: "Make advanced software, AI and digital business solutions accessible to every business.",
  },
  vision: {
    label: "Our Vision",
    text: "Build a strong technology partner network across India.",
  },
  solutionTags: [
    "Business Automation",
    "ERP & CRM",
    "HRMS & POS",
    "E-Commerce",
    "Web & Mobile Apps",
    "Artificial Intelligence",
    "Cloud Services",
    "Technology Training",
  ],
} as const;

/* --------------------------- Why SBS Franchise --------------------------- */

export const whySbsFranchise = {
  eyebrow: "WHY SBS FRANCHISE?",
  title: "Build Your Future in the",
  highlight: "IT Industry",
  description:
    "Partner with an established technology ecosystem and unlock products, training, and ongoing support to launch and scale.",
  points: [
    {
      icon: "Rocket",
      text: "Start your own software and IT services business.",
    },
    {
      icon: "ShieldCheck",
      text: "Operate under the SBS Technologies brand, subject to franchise agreement.",
    },
    {
      icon: "Layers",
      text: "Access ready-to-market software products.",
    },
    {
      icon: "MonitorSmartphone",
      text: "Offer websites and mobile application development.",
    },
    {
      icon: "LayoutDashboard",
      text: "Provide ERP, CRM, HRMS and business automation solutions.",
    },
    {
      icon: "BrainCircuit",
      text: "Explore AI-powered business opportunities.",
    },
    {
      icon: "Headset",
      text: "Receive technical and implementation support.",
    },
    {
      icon: "GraduationCap",
      text: "Access partner training and onboarding.",
    },
    {
      icon: "Megaphone",
      text: "Get marketing and promotional resources.",
    },
    {
      icon: "TrendingUp",
      text: "Develop recurring revenue opportunities through subscriptions and maintenance.",
    },
  ],
} as const satisfies {
  eyebrow: string;
  title: string;
  highlight: string;
  description: string;
  points: readonly { icon: IconName; text: string }[];
};

/* -------------------- Franchise Business Opportunities ------------------- */

export const businessOpportunities = {
  eyebrow: "FRANCHISE BUSINESS OPPORTUNITIES",
  title: "Multiple Revenue",
  highlight: "Streams",
  description:
    "Diversify your income across software licensing, custom development, AI automation, cloud services, digital marketing, and IT training.",
  items: [
    { number: 1, icon: "CreditCard", title: "Software Licensing & Subscriptions" },
    { number: 2, icon: "Globe", title: "Website Development" },
    { number: 3, icon: "Smartphone", title: "Mobile Application Development" },
    { number: 4, icon: "LayoutDashboard", title: "ERP, CRM & HRMS Solutions" },
    { number: 5, icon: "Receipt", title: "POS & Billing Software" },
    { number: 6, icon: "Bot", title: "AI Chatbots & Automation" },
    { number: 7, icon: "ShoppingCart", title: "E-Commerce Development" },
    { number: 8, icon: "Megaphone", title: "Digital Marketing Services" },
    { number: 9, icon: "Cloud", title: "Cloud & Hosting Services" },
    { number: 10, icon: "Wrench", title: "Software Implementation & AMC" },
    { number: 11, icon: "GraduationCap", title: "IT Training & Internship Programs" },
    { number: 12, icon: "Code", title: "Custom Software Development" },
  ],
} as const satisfies {
  eyebrow: string;
  title: string;
  highlight: string;
  description: string;
  items: readonly { number: number; icon: IconName; title: string }[];
};

/* ------------------------- Our Software Portfolio ------------------------ */

export const softwarePortfolio = {
  eyebrow: "OUR SOFTWARE PORTFOLIO",
  title: "Technology Products",
  highlight: "You Can Market",
  description:
    "Deliver proven enterprise software, e-commerce platforms, and AI-driven products tailored to modern businesses.",
  products: [
    { icon: "Building2", name: "SBS ERP & Business Management", category: "Enterprise Suite" },
    { icon: "Handshake", name: "SBS CRM", category: "Customer Growth" },
    { icon: "Users", name: "SBS HRMS", category: "People Operations" },
    { icon: "Receipt", name: "SBS POS & Billing", category: "Retail & Billing" },
    { icon: "ShoppingCart", name: "SBS Market – E-Commerce Platform", category: "Online Commerce" },
    { icon: "GraduationCap", name: "SBS LMS & Training Management", category: "EdTech & Training" },
    { icon: "Bot", name: "SBS AI Agents", category: "Autonomous AI" },
    { icon: "ScanFace", name: "SBS Face AI", category: "Vision & Identity" },
    { icon: "Car", name: "SBS Taxi", category: "Mobility Platform" },
    { icon: "MonitorSmartphone", name: "Custom Web & Mobile Applications", category: "Bespoke Engineering" },
    { icon: "Sparkles", name: "AI Automation Solutions", category: "Intelligent Workflows" },
  ],
} as const satisfies {
  eyebrow: string;
  title: string;
  highlight: string;
  description: string;
  products: readonly { icon: IconName; name: string; category: string }[];
};

/* ----------------------- Franchise Investment Plans ---------------------- */

export type FranchisePlan = {
  id: string;
  name: string;
  price: string;
  featured?: boolean;
  badge?: string;
  benefits: readonly string[];
};

export const investmentPlans = {
  eyebrow: "FRANCHISE INVESTMENT PLANS",
  title: "Choose Your Business",
  highlight: "Growth Level",
  description:
    "Select a partnership tier designed to match your entrepreneurial goals, operational scale, and market ambitions.",
  plans: [
    {
      id: "associate",
      name: "ASSOCIATE PARTNER",
      price: "₹1,00,000",
      badge: "Entry Level",
      benefits: [
        "Entry-level franchise opportunity",
        "Software sales opportunities",
        "Partner onboarding",
        "Basic marketing support",
        "Technical assistance",
      ],
    },
    {
      id: "silver",
      name: "SILVER PARTNER",
      price: "₹3,00,000",
      badge: "Growth Tier",
      benefits: [
        "Expanded business opportunities",
        "Software product portfolio access",
        "Sales and marketing resources",
        "Technical and implementation support",
        "Business development guidance",
      ],
    },
    {
      id: "gold",
      name: "GOLD PARTNER",
      price: "₹5,00,000",
      featured: true,
      badge: "Most Popular",
      benefits: [
        "Advanced franchise partnership",
        "Expanded product and service portfolio",
        "Dedicated onboarding support",
        "Marketing and lead-generation resources",
        "Training and implementation assistance",
      ],
    },
    {
      id: "platinum",
      name: "PLATINUM PARTNER",
      price: "₹10,00,000",
      badge: "Premium Tier",
      benefits: [
        "Premium franchise partnership",
        "Advanced business development support",
        "Expanded operational support",
        "Marketing and branding resources",
        "Priority technical assistance",
      ],
    },
    {
      id: "master",
      name: "MASTER FRANCHISE",
      price: "₹20,00,000",
      badge: "Regional Scale",
      benefits: [
        "Regional franchise development opportunity",
        "Territory-based business expansion, subject to agreement",
        "Partner recruitment and network development",
        "Advanced business support",
        "Strategic growth opportunities",
      ],
    },
  ] as readonly FranchisePlan[],
  disclaimer:
    "Investment plans and included benefits are proposed packages. Final pricing, deliverables, territory rights and commercial terms will be confirmed in the official franchise agreement.",
} as const;

/* --------------------- Support From SBS Technologies --------------------- */

export const supportPillars = {
  eyebrow: "SUPPORT FROM SBS TECHNOLOGIES",
  title: "We Support Your",
  highlight: "Business Journey",
  description:
    "Comprehensive enablement across technology, sales, marketing, and continuous training so you can focus on growing your market.",
  categories: [
    {
      icon: "Wrench",
      title: "Technical Support",
      items: [
        "Software installation",
        "Product demonstrations",
        "Implementation assistance",
        "Troubleshooting",
        "Updates and maintenance",
      ],
    },
    {
      icon: "LineChart",
      title: "Business Development",
      items: [
        "Sales training",
        "Product knowledge",
        "Customer presentation",
        "Business strategy guidance",
        "Lead-generation resources",
      ],
    },
    {
      icon: "Megaphone",
      title: "Marketing Support",
      items: [
        "Digital marketing materials",
        "Social media creatives",
        "Product brochures",
        "Website and promotional resources",
        "Campaign guidance",
      ],
    },
    {
      icon: "GraduationCap",
      title: "Training & Development",
      items: [
        "Technical product training",
        "Sales and communication training",
        "Software demonstrations",
        "Customer handling",
        "Business operations guidance",
      ],
    },
  ],
} as const satisfies {
  eyebrow: string;
  title: string;
  highlight: string;
  description: string;
  categories: readonly { icon: IconName; title: string; items: readonly string[] }[];
};

/* ------------------------------- How It Works ---------------------------- */

export const howItWorks = {
  eyebrow: "HOW TO BECOME AN SBS FRANCHISE PARTNER",
  title: "Your Partner Journey in",
  highlight: "7 Clear Steps",
  description:
    "From initial enquiry to scaling your technology business, here is how we onboard and launch every franchise partner.",
  steps: [
    {
      stepNumber: 1,
      icon: "FileText",
      title: "Step 1 – Submit Enquiry",
      description: "Register your interest through our franchise application form.",
    },
    {
      stepNumber: 2,
      icon: "MessagesSquare",
      title: "Step 2 – Business Discussion",
      description: "Our team discusses your experience, location and business objectives.",
    },
    {
      stepNumber: 3,
      icon: "Layers",
      title: "Step 3 – Select Franchise Plan",
      description: "Choose the appropriate partnership model.",
    },
    {
      stepNumber: 4,
      icon: "FileSignature",
      title: "Step 4 – Agreement & Onboarding",
      description: "Complete documentation and approved commercial formalities.",
    },
    {
      stepNumber: 5,
      icon: "GraduationCap",
      title: "Step 5 – Training & Setup",
      description: "Receive product training, operational guidance and business setup assistance.",
    },
    {
      stepNumber: 6,
      icon: "Rocket",
      title: "Step 6 – Launch Your Business",
      description: "Start marketing SBS solutions and acquiring customers.",
    },
    {
      stepNumber: 7,
      icon: "TrendingUp",
      title: "Step 7 – Grow Your Business",
      description: "Build your customer base and explore additional revenue opportunities.",
    },
  ],
} as const satisfies {
  eyebrow: string;
  title: string;
  highlight: string;
  description: string;
  steps: readonly { stepNumber: number; icon: IconName; title: string; description: string }[];
};

/* ----------------------------- Who Can Apply ----------------------------- */

export const whoCanApply = {
  eyebrow: "WHO CAN APPLY?",
  title: "Ideal Profiles for",
  highlight: "SBS Partnership",
  description:
    "Whether you bring technical expertise, business leadership, or entrepreneurial drive, there is a place for you in our network.",
  profiles: [
    { icon: "Rocket", label: "Entrepreneurs" },
    { icon: "Cpu", label: "IT Professionals" },
    { icon: "Code", label: "Software Developers" },
    { icon: "Briefcase", label: "Business Consultants" },
    { icon: "Megaphone", label: "Digital Marketing Professionals" },
    { icon: "Building2", label: "Business Owners" },
    { icon: "Sparkles", label: "Start-up Founders" },
    { icon: "Coins", label: "Investors" },
    { icon: "GraduationCap", label: "Educational Institution Entrepreneurs" },
  ],
  note: "Prior software development experience is beneficial but not mandatory, subject to the selected franchise model and training requirements.",
} as const satisfies {
  eyebrow: string;
  title: string;
  highlight: string;
  description: string;
  profiles: readonly { icon: IconName; label: string }[];
  note: string;
};

/* ---------------------------------- FAQ ---------------------------------- */

export const faq = {
  eyebrow: "FREQUENTLY ASKED QUESTIONS",
  title: "Frequently Asked",
  highlight: "Questions",
  description: "Clear answers to key questions about partnering with SBS Technologies.",
  items: [
    {
      question: "1. What is an SBS Franchise?",
      answer:
        "It is a business partnership opportunity to market and deliver SBS Technologies products and services in accordance with the franchise agreement.",
    },
    {
      question: "2. Do I need technical knowledge?",
      answer:
        "Technical knowledge is helpful. SBS provides product and operational training according to the partnership plan.",
    },
    {
      question: "3. Can I operate from my city?",
      answer:
        "Yes, subject to the approved territory and franchise agreement.",
    },
    {
      question: "4. What products can I sell?",
      answer:
        "Software, ERP, CRM, HRMS, POS, websites, mobile apps, AI solutions, cloud services and more.",
    },
    {
      question: "5. Will SBS provide customer leads?",
      answer:
        "Lead-generation resources and marketing support may be included according to the selected plan. Specific lead commitments will be documented in the agreement.",
    },
    {
      question: "6. Is monthly income guaranteed?",
      answer:
        "No. Business revenue depends on sales, customers, market conditions, service delivery and operational performance.",
    },
    {
      question: "7. Can I recruit employees?",
      answer:
        "Yes, subject to your business requirements and the franchise operating guidelines.",
    },
  ],
} as const;

/* ------------------------- Ready CTA & Application ----------------------- */

export const finalCta = {
  eyebrow: "READY TO START YOUR TECHNOLOGY BUSINESS?",
  title: "Become part of the SBS Technologies",
  highlight: "Franchise Partner Network.",
  subtitle: "Build your own IT business. Deliver innovative solutions. Create opportunities.",
  primaryButton: "APPLY FOR FRANCHISE",
  secondaryButton: "CONTACT OUR TEAM",
} as const;

export const applicationForm = {
  title: "Franchise Partner Enquiry",
  description:
    "Share your details below and our franchise partnership team will connect with you to discuss your plan and city.",
  planOptions: [
    "ASSOCIATE PARTNER – ₹1,00,000",
    "SILVER PARTNER – ₹3,00,000",
    "GOLD PARTNER – ₹5,00,000",
    "PLATINUM PARTNER – ₹10,00,000",
    "MASTER FRANCHISE – ₹20,00,000",
    "Need Guidance Selecting a Plan",
  ],
  profileOptions: whoCanApply.profiles.map((p) => p.label),
} as const;

/* -------------------------------- Footer --------------------------------- */

export const footer = {
  about:
    "SBS Technologies – Smart Business Solutions. Empowering businesses through innovative software, AI, cloud, and technology training via our Franchise Partner Network.",
  copyrightHolder: siteConfig.name,
} as const;
