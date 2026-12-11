import type { ProjectType } from "./core/types";

export interface Sample {
  id: string;
  label: string;
  type: ProjectType;
  text: string;
}

export const SAMPLES: Sample[] = [
  {
    id: "bakery",
    label: "Bakery website",
    type: "website",
    text: "Hi, we need a modern website for our bakery quickly. It should show our menu and have a contact form. We'll send photos. Budget around 15k.",
  },
  {
    id: "fitness",
    label: "Fitness app",
    type: "mobile_app",
    text: "Hello! I run a gym and want a mobile app for my members, something like Cult.fit but simple. Users should be able to book classes and see workout plans. Maybe payments too if possible. Need it urgently, before 15 January. Android first. Our budget is flexible.",
  },
  {
    id: "store",
    label: "Online store",
    type: "website",
    text: "We sell handmade candles on Instagram and want an online store with a product catalogue, cart and Razorpay payments. Around 25 products. It should look premium and be SEO friendly. We already have a logo. Budget ₹40,000, launch by 1 March 2027.",
  },
  {
    id: "hinglish",
    label: "Hinglish message",
    type: "general",
    text: "bhai ek logo aur 5 social media posts chahiye for my cafe opening, kuch catchy sa. jaldi chahiye, next week tak ho jaye toh best. price kitna hoga?",
  },
];
