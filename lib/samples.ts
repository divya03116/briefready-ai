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
  {
    id: "clinic",
    label: "Clinic booking",
    type: "website",
    text: "Good morning. I am a dentist and need a website where patients can book appointments online. It should show our timings, services and a Google Map. Some patients are elderly so keep it very simple. We want WhatsApp reminders also. When can you deliver and how much?",
  },
  {
    id: "restaurant",
    label: "Food ordering",
    type: "mobile_app",
    text: "We have 2 restaurant outlets and want our own ordering app for Android and iOS so we can stop paying commission. Customers browse the menu, order and pay by UPI. Delivery tracking would be nice. Need it before Diwali. Budget is around 2 lakh.",
  },
  {
    id: "portfolio",
    label: "Photo portfolio",
    type: "website",
    text: "Hey! I'm a wedding photographer and my current site looks old. Want a clean, elegant portfolio with galleries, pricing packages and an enquiry form. I have about 200 photos. No rush, but sometime soon.",
  },
  {
    id: "college",
    label: "College event",
    type: "website",
    text: "Our college tech fest is on 20 February. We need an event website with the schedule, registration form for 15 events, sponsors section and online fee payment. Content will be given by the committee later. Budget ₹8,000.",
  },
  {
    id: "redesign",
    label: "Vague redesign",
    type: "general",
    text: "Our website is not working for us. Can you make it better and more modern? Something that brings more customers. We can discuss details later, just send me the quote today.",
  },
];
