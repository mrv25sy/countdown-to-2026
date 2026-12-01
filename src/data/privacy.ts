// Privacy policy text. Edit wording here; the /privacy page renders it.
export const PRIVACY_UPDATED = "December 2026";
export const PRIVACY_INTRO = [
  "Welcome to Vice. We respect your privacy and are committed to protecting the personal information you share with us through our website and services.",
  "This Privacy Policy explains how we collect, use, and protect your information when you visit our store, create an account, or place an order.",
];
export type PrivacySection = { title: string; text?: string; items?: string[]; after?: string };
export const PRIVACY_SECTIONS: PrivacySection[] = [
  { title: "Information we collect", text: "We only collect what we need to fulfill your orders and give you a smooth shopping experience:", items: [
    "Contact & Delivery Details: your name, phone number, Syrian governorate/city, and the shipping company branch you choose for pickup, when you place an order or create an account.",
    "Account Information: if you sign up or log in (via email/password or Google Sign-In), we store your email address, display name, and optional profile preferences such as saved favorites.",
    "Order History & Receipts: items purchased, order codes (e.g. #VC-101), order status, and payment confirmation receipts.",
    "Customer Communications: messages and inquiries you send through our WhatsApp support or official Instagram DMs.",
    "Technical & Usage Data: standard browser information, IP address, and essential local storage tokens that keep your cart intact and your session signed in.",
  ] },
  { title: "How we use your information", text: "We use your data only for running the store:", items: [
    "Fulfilling & Delivering Orders: processing items, preparing your size/color selections, and sending packages to your chosen shipping company branch across Syrian governorates.",
    "Order Tracking & Updates: sending you order status updates, or contacting you by phone/WhatsApp when delivery confirmation is needed.",
    "Account Features: remembering your saved delivery details for faster checkout and keeping your wishlist/favorites.",
    "Fraud Prevention & Security: verifying transactions, validating promotional coupons, and preventing unauthorized account access.",
  ] },
  { title: "Payment & transaction security", items: [
    "We do not collect or store credit card numbers or bank passwords.",
    "Payments made by manual transfer or remittance (Sham Cash or Al-Haram) are verified through uploaded receipt screenshots or transaction IDs.",
    "Transaction records are kept strictly for accounting and order confirmation.",
  ] },
  { title: "How we share your information", text: "We do not sell, rent, or trade your personal information to third parties or marketing brokers. We only share information with:", items: [
    "Shipping Companies: your name, phone number, and chosen branch, strictly to deliver your package.",
    "Essential Technology Providers: secure cloud hosting, authentication services (such as Google OAuth for one-tap sign-in), and system logging.",
    "Legal Compliance: only when required by applicable law, or to protect against fraud or security abuse.",
  ] },
  { title: "Cookies & local storage", text: "Our website uses minimal, functional storage:", items: [
    "Session & Cart: keeps the items in your cart while you browse or refresh the page.",
    "Authentication Tokens: keeps you securely signed in so you can view your profile and orders.",
    "Hosting: our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the same version of the site. It holds no information about you and expires within 7 days.",
  ], after: "We do not use intrusive third-party ad-tracking cookies." },
  { title: "Site analytics", text: "We use Lovable's built-in visitor analytics to understand how the store is used. It uses no cookies, stores nothing on your device, doesn't keep IP addresses and doesn't identify you. It records the pages visited, where visitors came from, their country, browser, operating system and device type, how long they stay, how fast pages load, errors, and which buttons and links are clicked. Detailed data is kept for 90 days and daily summaries for a year.", items: [
    "We record clicks and other actions for every visitor, unless your browser sends a Global Privacy Control signal.",
    "We count basic visit statistics for every visitor: pages visited, time on page, page speed and errors. This uses no cookies and doesn't identify you.",
  ], after: "Lovable collects this data for us. Lovable's privacy policy (lovable.dev/privacy) explains how it handles it." },
  { title: "Your rights & choices", text: "You have full control over your personal data:", items: [
    "Review & Edit: you can update your name, phone number, and delivery details anytime from your Account page.",
    "Order Records: you can review all current and past orders in your account.",
    "Account Deletion: you can request account deletion or data removal at any time by contacting our support team.",
  ] },
  { title: "Changes to this policy", text: "We may update this policy from time to time. Any changes will be posted on this page with a new \"Last Updated\" date." },
  { title: "Contact us", text: "If you have questions about this policy or your personal data, contact us directly:", items: [
    "Brand: Vice (Street calls, we answer)",
    "WhatsApp: +963 962 460 418",
    "Instagram: @vicestoree",
    "Admin / Inquiries: vicestore.syr@gmail.com",
  ] },
];
