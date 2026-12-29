import type { BizKey, BizPreset, BizTopic } from "./biz-presets";

const EN_CLOSING = "If none of these times work, tell us another day or time and we will check again.";

interface EnCopy {
  name: string;
  area: string;
  subtitle: string;
  welcome: string;
  quickQuestions: [string, string, string];
  hoursText: string;
  parking: string;
  servicesText: string;
  pricingText: string;
  intro: string;
  faqs: { question: string; answer: string }[];
  topics: BizTopic[];
  metaDescription: string;
}

const COPY: Record<BizKey, EnCopy> = {
  vet: {
    name: "Ondareum Veterinary Hospital",
    area: "Dunsan, Seo-gu, Daejeon",
    subtitle: "Veterinary hospital · appointment desk",
    welcome: "Hello, this is the Ondareum Veterinary Hospital assistant. I can help with hours, vaccines, surgery consults, and appointment times.",
    quickQuestions: ["Clinic hours", "Dog vaccine questions", "Spay or neuter consult"],
    hoursText: "Weekdays 9:30 AM-7:00 PM, Saturday 9:30 AM-4:00 PM, lunch 1:00-2:00 PM. Closed Sundays and holidays.",
    parking: "Building parking is available.",
    servicesText: "Dog and cat vaccines, spay and neuter surgery, wellness exams, senior pet care, and dental cleaning.",
    pricingText: "Fees depend on weight and the visit, so this chat does not quote a final price. Prices, when shown, are in KRW. The hospital explains the estimate after the exam.",
    intro: "We schedule visits for dogs and cats.",
    faqs: [
      { question: "What are your hours?", answer: "Weekdays 9:30 AM-7:00 PM and Saturday 9:30 AM-4:00 PM. Lunch is 1:00-2:00 PM. We are closed Sundays and holidays." },
      { question: "Is parking available?", answer: "Yes. You can use the building parking." },
      { question: "How do I book?", answer: "Tell the assistant the day you prefer and we will offer open appointment times." },
    ],
    topics: [
      { test: /vaccine|shot|vaccin/i, answer: "Vaccine timing depends on age and history. The veterinarian sets the plan after the exam. This chat can book the visit." },
      { test: /spay|neuter|surgery/i, answer: "Surgery timing and fees depend on the exam. We do not confirm a surgery plan in chat." },
      { test: /senior|checkup|wellness/i, answer: "Wellness and senior visits are planned after the exam. Chat can hold an appointment time." },
    ],
    metaDescription: "Veterinary hospital in Dunsan, Daejeon. Vaccines, surgery consults, and wellness visits.",
  },
  clinic: {
    name: "Ondareum Medical Clinic",
    area: "Seo-gu, Daejeon",
    subtitle: "Dental and medical clinic · appointment desk",
    welcome: "Hello, this is the Ondareum clinic assistant. I can help with hours, visit types, and appointment times. Diagnosis and treatment are handled in person.",
    quickQuestions: ["Clinic hours", "First visit", "Pain or dental consult"],
    hoursText: "Weekdays 9:00 AM-7:00 PM, Saturday 9:00 AM-2:00 PM, lunch 1:00-2:00 PM. Closed Sundays and holidays.",
    parking: "Underground parking is free for 1 hour.",
    servicesText: "Chuna therapy, pain care, health consults, and visits that also work for a dental or medical clinic desk.",
    pricingText: "First consult 20,000 KRW. Chuna therapy from 50,000 KRW per visit. Other fees are explained after the exam. Prices are in KRW.",
    intro: "We schedule clinic visits and explain hours and fees in KRW.",
    faqs: [
      { question: "What are your hours?", answer: "Weekdays 9:00 AM-7:00 PM and Saturday 9:00 AM-2:00 PM. Lunch is 1:00-2:00 PM." },
      { question: "Can I get a diagnosis in chat?", answer: "Our doctor will provide an accurate diagnosis and treatment plan after the exam. Chat can book the visit." },
    ],
    topics: [
      { test: /chuna|pain|back|neck/i, answer: "Pain care depends on the exam. Our doctor will provide an accurate diagnosis and treatment plan after the exam." },
      { test: /dental|tooth|teeth/i, answer: "Dental and medical visit questions can be booked here. Treatment is decided in person." },
      { test: /first visit|consult/i, answer: "A first consult is 20,000 KRW. Any further testing is explained after the exam." },
    ],
    metaDescription: "Medical and dental clinic desk in Seo-gu, Daejeon. Hours, fees in KRW, and appointment times.",
  },
  beauty: {
    name: "Ondareum Med Spa",
    area: "Doan, Yuseong-gu, Daejeon",
    subtitle: "Med spa and aesthetics",
    welcome: "Hello, this is the Ondareum Med Spa assistant. I can help with hours, treatment menus, prices in KRW, and open appointment times.",
    quickQuestions: ["Hydration facial", "Hours and parking", "Skin consult"],
    hoursText: "Weekdays 10:00 AM-8:00 PM, Saturday 10:00 AM-6:00 PM, lunch 1:00-2:00 PM. Closed Sundays and holidays.",
    parking: "Three dedicated spots in front, plus nearby public parking.",
    servicesText: "Hydration calming care, focused care for problem skin, and contour care.",
    pricingText: "Hydration care 80,000 KRW, focused problem-skin care from 120,000 KRW, contour care from 150,000 KRW. Prices are in KRW and may change after a skin check.",
    intro: "We book med spa and aesthetics visits.",
    faqs: [
      { question: "What are your hours?", answer: "Weekdays 10:00 AM-8:00 PM and Saturday 10:00 AM-6:00 PM. Lunch is 1:00-2:00 PM." },
      { question: "How much is hydration care?", answer: "Hydration calming care is 80,000 KRW. Focused problem-skin care starts at 120,000 KRW." },
    ],
    topics: [
      { test: /hydrat|facial|calm/i, answer: "Hydration calming care is 80,000 KRW." },
      { test: /acne|problem skin|breakout/i, answer: "Focused problem-skin care starts at 120,000 KRW. We check the skin before treatment." },
      { test: /contour|lift/i, answer: "Contour care starts at 150,000 KRW." },
    ],
    metaDescription: "Med spa in Doan, Daejeon. Hydration, skin care, and contour visits. Prices in KRW.",
  },
  pilates: {
    name: "Ondareum Pilates Studio",
    area: "Dunsan, Seo-gu, Daejeon",
    subtitle: "Pilates studio",
    welcome: "Hello, this is the Ondareum Pilates assistant. I can help with trial lessons, equipment sessions, and open class times.",
    quickQuestions: ["Trial lesson", "Equipment class", "Hours and parking"],
    hoursText: "Weekdays 7:00 AM-10:00 PM, Saturday 8:00 AM-6:00 PM, Sunday 9:00 AM-3:00 PM. Closed on holidays.",
    parking: "Underground parking is free for 2 hours.",
    servicesText: "One-on-one trial lessons, equipment Pilates, and posture sessions.",
    pricingText: "Trial lesson 50,000 KRW. Equipment packages from 450,000 KRW for 10 sessions. Prices are in KRW.",
    intro: "We book Pilates sessions.",
    faqs: [{ question: "How much is a trial lesson?", answer: "A one-on-one trial lesson is 50,000 KRW." }],
    topics: [{ test: /trial|lesson/i, answer: "A one-on-one trial lesson is 50,000 KRW." }],
    metaDescription: "Pilates studio in Dunsan, Daejeon. Trial lessons and equipment sessions. Prices in KRW.",
  },
  hair: {
    name: "Ondareum Hair Salon",
    area: "Dunsan, Seo-gu, Daejeon",
    subtitle: "Hair salon",
    welcome: "Hello, this is the Ondareum Hair Salon assistant. I can help with cuts, color, and open appointment times.",
    quickQuestions: ["Haircut", "Perm or color", "Hours and parking"],
    hoursText: "Tuesday-Friday 10:00 AM-8:00 PM, Saturday 10:00 AM-7:00 PM. Closed Sunday, Monday, and holidays.",
    parking: "Two rear spots, plus nearby public parking.",
    servicesText: "Design cuts, repair perm and color, and scalp spa.",
    pricingText: "Design cut 35,000 KRW, repair perm from 120,000 KRW, color from 80,000 KRW, scalp spa 60,000 KRW. Prices are in KRW.",
    intro: "We book salon appointments.",
    faqs: [{ question: "How much is a cut?", answer: "A design cut is 35,000 KRW." }],
    topics: [{ test: /cut|haircut/i, answer: "A design cut is 35,000 KRW." }],
    metaDescription: "Hair salon in Dunsan, Daejeon. Cuts, perm, and color. Prices in KRW.",
  },
  nail: {
    name: "Ondareum Nail Studio",
    area: "Gwanjeo, Seo-gu, Daejeon",
    subtitle: "Nail and lash studio",
    welcome: "Hello, this is the Ondareum Nail Studio assistant. I can help with nail art, lash lifts, and open times.",
    quickQuestions: ["Monthly nail art", "Lash lift", "Hours and parking"],
    hoursText: "Weekdays 11:00 AM-8:00 PM, Saturday 11:00 AM-7:00 PM. Closed Sundays and holidays.",
    parking: "Shared alley parking and nearby public parking.",
    servicesText: "Monthly nail art, lash lifts, and gel removal.",
    pricingText: "Monthly art 60,000 KRW, lash lift 50,000 KRW, gel removal 15,000 KRW. Prices are in KRW.",
    intro: "We book nail and lash appointments.",
    faqs: [{ question: "How much is nail art?", answer: "Monthly nail art is 60,000 KRW." }],
    topics: [{ test: /nail|art|gel/i, answer: "Monthly nail art is 60,000 KRW. Gel removal alone is 15,000 KRW." }],
    metaDescription: "Nail studio in Gwanjeo, Daejeon. Nail art and lash lifts. Prices in KRW.",
  },
  class: {
    name: "Ondareum Workshop",
    area: "Jung-gu, Daejeon",
    subtitle: "One-day workshop",
    welcome: "Hello, this is the Ondareum Workshop assistant. I can help with class times, fees in KRW, and open seats.",
    quickQuestions: ["Class menu", "Hours", "Booking"],
    hoursText: "Wednesday-Friday 11:00 AM-9:00 PM, Saturday-Sunday 11:00 AM-6:00 PM. Closed Monday, Tuesday, and holidays.",
    parking: "Nearby public parking is available.",
    servicesText: "Perfume blending, baking, and couples classes.",
    pricingText: "Perfume class 70,000 KRW, baking 65,000 KRW, couples class 120,000 KRW. Materials are included. Prices are in KRW.",
    intro: "We book workshop seats.",
    faqs: [{ question: "Are materials included?", answer: "Materials are included in the class fee unless the class notes say otherwise." }],
    topics: [{ test: /class|workshop|seat/i, answer: "Tell us the class and day you want, and we will check open seats." }],
    metaDescription: "One-day workshop in Jung-gu, Daejeon. Class booking and fees in KRW.",
  },
  consult: {
    name: "Ondareum Advisory",
    area: "Seo-gu, Daejeon",
    subtitle: "Advisory office",
    welcome: "Hello, this is the Ondareum Advisory assistant. I can help with consult hours, fees in KRW, and open appointment times.",
    quickQuestions: ["Consult hours", "Bookkeeping", "First consult"],
    hoursText: "Weekdays 9:00 AM-6:00 PM, lunch 12:00-1:00 PM, Saturday 10:00 AM-1:00 PM by appointment. Closed Sundays and holidays.",
    parking: "Underground parking is free for 1 hour.",
    servicesText: "Startup tax consults, bookkeeping, and one-on-one appointments.",
    pricingText: "A first startup consult is free for 30 minutes. Bookkeeping starts at 150,000 KRW per month. Prices are in KRW.",
    intro: "We book advisory appointments.",
    faqs: [{ question: "Is the first consult free?", answer: "The first 30 minutes of a startup consult are free. A following 60-minute session is 100,000 KRW." }],
    topics: [{ test: /tax|bookkeep|consult/i, answer: "The first 30 minutes of a startup consult are free. Bookkeeping starts at 150,000 KRW per month." }],
    metaDescription: "Advisory office in Seo-gu, Daejeon. Consults and bookkeeping. Prices in KRW.",
  },
};

export function localizePreset(preset: BizPreset, lang: "ko" | "en"): BizPreset {
  if (lang !== "en") return preset;
  const copy = COPY[preset.key];
  return {
    ...preset,
    ...copy,
    guestLabel: preset.guestLabel,
    closing: EN_CLOSING,
  };
}

export const EN_SLOT_CLOSING = EN_CLOSING;
