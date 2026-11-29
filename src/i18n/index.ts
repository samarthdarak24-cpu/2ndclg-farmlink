// Lightweight in-app i18n. No external dependency: the dictionary lives here
// and the chosen language is persisted in localStorage (`kn_lang`). The same
// code is sent to the assistant as `lang` so the backend/ML service answers in
// the language the user selected for the UI.

export const LANGUAGES = ['en', 'hi', 'mr', 'kn', 'te', 'ta', 'pa'] as const;
export type Lang = (typeof LANGUAGES)[number];

export const LANGUAGE_NAMES: Record<Lang, string> = {
  en: 'English',
  hi: 'हिन्दी',
  mr: 'मराठी',
  kn: 'ಕನ್ನಡ',
  te: 'తెలుగు',
  ta: 'தமிழ்',
  pa: 'ਪੰਜਾਬੀ',
};

/** BCP-47 locales used by the Web Speech API and speechSynthesis. */
export const SPEECH_LOCALE: Record<Lang, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
  kn: 'kn-IN',
  te: 'te-IN',
  ta: 'ta-IN',
  pa: 'pa-IN',
};

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value.toLowerCase());
}

const STORAGE_KEY = 'kn_lang';
const CHANGE_EVENT = 'kn-lang-change';

export function getLang(): Lang {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isLang(stored)) return stored as Lang;
  } catch {
    // localStorage can be blocked in private browsing.
  }
  return 'en';
}

export function setLang(lang: Lang): void {
  const next = isLang(lang) ? (lang as Lang) : 'en';
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // ignore — the in-memory page still updates below
  }
  if (typeof document !== 'undefined') document.documentElement.lang = next;
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: next }));
}

type Dict = Record<string, string>;

const en: Dict = {
  'nav.home': 'Home',
  'nav.marketplace': 'Marketplace',
  'nav.aiInsights': 'AI Insights',
  'nav.howItWorks': 'How It Works',
  'nav.forFarmers': 'For Farmers',
  'nav.forBuyers': 'For Buyers',
  'nav.fpo': 'FPO',
  'nav.signIn': 'Sign In',
  'nav.getStarted': 'Get Started',
  'assistant.title': 'AI Assistant',
  'assistant.placeholder': 'Ask about crops, prices, orders…',
  'assistant.empty': 'Ask anything about your produce, orders, market prices, schemes, or farming guidance.',
  'assistant.hint': 'You can also speak using the microphone, or type anytime.',
  'voice.listen': 'Start speaking',
  'voice.stop': 'Stop listening',
  'voice.unsupported': 'Speech recognition is not supported in this browser. Please type instead.',
  'voice.speak': 'Speak reply',
  'voice.stopSpeaking': 'Stop speaking',
  'notifications.title': 'Notifications',
  'notifications.empty': 'No notifications yet',
  'notifications.unavailable': 'Notifications are unavailable offline',
  'notifications.markAll': 'Mark all read',
  'common.loading': 'Loading…',
  'common.offline': 'Offline',
};

const hi: Dict = {
  'nav.home': 'होम', 'nav.marketplace': 'बाज़ार', 'nav.aiInsights': 'AI सुझाव',
  'nav.howItWorks': 'कैसे काम करता है', 'nav.forFarmers': 'किसानों के लिए',
  'nav.forBuyers': 'खरीदारों के लिए', 'nav.fpo': 'एफपीओ', 'nav.signIn': 'साइन इन',
  'nav.getStarted': 'शुरू करें', 'assistant.title': 'AI सहायक',
  'assistant.placeholder': 'फसलों, भावों, ऑर्डर के बारे में पूछें…',
  'assistant.empty': 'अपनी फसल, ऑर्डर, मंडी भाव या योजनाओं के बारे में कुछ भी पूछें।',
  'assistant.hint': 'आप माइक का उपयोग करके भी बोल सकते हैं।',
  'voice.listen': 'बोलना शुरू करें', 'voice.stop': 'बोलना बंद करें',
  'voice.unsupported': 'इस ब्राउज़र में स्पीच रिकग्निशन उपलब्ध नहीं है। कृपया टाइप करें।',
  'voice.speak': 'जवाब सुनें', 'voice.stopSpeaking': 'सुनना बंद करें',
  'notifications.title': 'सूचनाएँ', 'notifications.empty': 'अभी कोई सूचना नहीं',
  'notifications.unavailable': 'सूचनाएँ ऑफ़लाइन उपलब्ध नहीं हैं',
  'notifications.markAll': 'सभी पढ़ा हुआ', 'common.loading': 'लोड हो रहा है…', 'common.offline': 'ऑफ़लाइन',
};

const mr: Dict = {
  'nav.home': 'मुख्यपृष्ठ', 'nav.marketplace': 'बाजार', 'nav.aiInsights': 'AI अंतर्दृष्टी',
  'nav.howItWorks': 'कसे काम करते', 'nav.forFarmers': 'शेतकऱ्यांसाठी',
  'nav.forBuyers': 'खरेदारांसाठी', 'nav.fpo': 'एफपीओ', 'nav.signIn': 'साइन इन',
  'nav.getStarted': 'सुरू करा', 'assistant.title': 'AI सहायक',
  'assistant.placeholder': 'पिके, भाव, ऑर्डरबद्दल विचारा…',
  'assistant.empty': 'तुमच्या पिके, ऑर्डर, बाजारभाव किंवा योजनांबद्दल काहीही विचारा.',
  'assistant.hint': 'तुम्ही माइक वापरूनही बोलू शकता.',
  'voice.listen': 'बोलणे सुरू करा', 'voice.stop': 'बोलणे थांबवा',
  'voice.unsupported': 'या ब्राउझरमध्ये स्पीच रिकग्निशन उपलब्ध नाही. कृपया टाइप करा.',
  'voice.speak': 'उत्तर ऐका', 'voice.stopSpeaking': 'ऐकणे थांबवा',
  'notifications.title': 'सूचना', 'notifications.empty': 'अद्याप कोणतीही सूचना नाही',
  'notifications.unavailable': 'सूचना ऑफलाइन उपलब्ध नाहीत',
  'notifications.markAll': 'सर्व वाचलेले', 'common.loading': 'लोड होत आहे…', 'common.offline': 'ऑफलाइन',
};

const kn: Dict = {
  'nav.home': 'ಮುಖಪುಟ', 'nav.marketplace': 'ಮಾರುಕಟ್ಟೆ', 'nav.aiInsights': 'AI ಒಳನೋಟಗಳು',
  'nav.howItWorks': 'ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ', 'nav.forFarmers': 'ರೈತರಿಗಾಗಿ',
  'nav.forBuyers': 'ಖರೀದಿದಾರರಿಗಾಗಿ', 'nav.fpo': 'ಎಫ್‍ಪಿಒ', 'nav.signIn': 'ಸೈನ್ ಇನ್',
  'nav.getStarted': 'ಪ್ರಾರಂಭಿಸಿ', 'assistant.title': 'AI ಸಹಾಯಕ',
  'assistant.placeholder': 'ಬೆಳೆಗಳು, ಬೆಲೆಗಳು, ಆರ್ಡರ್‍ಗಳ ಬಗ್ಗೆ ಕೇಳಿ…',
  'assistant.empty': 'ನಿಮ್ಮ ಬೆಳೆ, ಆರ್ಡರ್, ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಅಥವಾ ಯೋಜನೆಗಳ ಬಗ್ಗೆ ಏನು ಬೇಕಾದರೂ ಕೇಳಿ.',
  'assistant.hint': 'ನೀವು ಮೈಕ್ ಬಳಸಿಯೂ ಮಾತನಾಡಬಹುದು.',
  'voice.listen': 'ಮಾತನಾಡಲು ಪ್ರಾರಂಭಿಸಿ', 'voice.stop': 'ಮಾತನಾಡುವುದನ್ನು ನಿಲ್ಲಿಸಿ',
  'voice.unsupported': 'ಈ ಬ್ರೌಸರ್‍ನಲ್ಲಿ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲ. ಟೈಪ್ ಮಾಡಿ.',
  'voice.speak': 'ಉತ್ತರವನ್ನು ಕೇಳಿ', 'voice.stopSpeaking': 'ಕೇಳುವುದನ್ನು ನಿಲ್ಲಿಸಿ',
  'notifications.title': 'ಅಧಿಸೂಚನೆಗಳು', 'notifications.empty': 'ಇನ್ನೂ ಯಾವುದೇ ಅಧಿಸೂಚನೆ ಇಲ್ಲ',
  'notifications.unavailable': 'ಅಧಿಸೂಚನೆಗಳು ಆಫ್‍ಲೈನ್‍ನಲ್ಲಿ ಲಭ್ಯವಿಲ್ಲ',
  'notifications.markAll': 'ಎಲ್ಲವನ್ನೂ ಓದಿದಂತೆ ಗುರುತಿಸಿ', 'common.loading': 'ಲೋಡ್ ಆಗುತ್ತಿದೆ…', 'common.offline': 'ಆಫ್‍ಲೈನ್',
};

const te: Dict = {
  'nav.home': 'హోమ్', 'nav.marketplace': 'మార్కెట్', 'nav.aiInsights': 'AI అంతర్దృష్టులు',
  'nav.howItWorks': 'ఎలా పనిచేస్తుంది', 'nav.forFarmers': 'రైతుల కోసం',
  'nav.forBuyers': 'కొనుగోలుదారుల కోసం', 'nav.fpo': 'ఎఫ్‍పిఒ', 'nav.signIn': 'సైన్ ఇన్',
  'nav.getStarted': 'మొదలుపెట్టండి', 'assistant.title': 'AI సహాయకుడు',
  'assistant.placeholder': 'పంటలు, ధరలు, ఆర్డర్‍ల గురించి అడగండి…',
  'assistant.empty': 'మీ పంట, ఆర్డర్లు, మార్కెట్ ధరలు లేదా పథకాల గురించి ఏదైనా అడగండి.',
  'assistant.hint': 'మైక్ ఉపయోగించి కూడా మాట్లాడండి.',
  'voice.listen': 'మాట్లాడటం మొదలుపెట్టండి', 'voice.stop': 'మాట్లాడటం ఆపండి',
  'voice.unsupported': 'ఈ బ్రౌజర్‍లో వాయిస్ గుర్తింపు అందుబాటులో లేదు. టైప్ చేయండి.',
  'voice.speak': 'సమాధానం వినండి', 'voice.stopSpeaking': 'వినడం ఆపండి',
  'notifications.title': 'సూచనలు', 'notifications.empty': 'ఇంకా సూచనలు లేవు',
  'notifications.unavailable': 'సూచనలు ఆఫ్‍లైన్‍లో అందుబాటులో లేవు',
  'notifications.markAll': 'అన్నీ చదివినట్టు గుర్తించండి', 'common.loading': 'లోడ్ అవుతోంది…', 'common.offline': 'ఆఫ్‍లైన్',
};

const ta: Dict = {
  'nav.home': 'முகப்பு', 'nav.marketplace': 'சந்தை', 'nav.aiInsights': 'AI நுண்ணறிவுகள்',
  'nav.howItWorks': 'எவ்வாறு செயல்படுகிறது', 'nav.forFarmers': 'விவசாயிகளுக்காக',
  'nav.forBuyers': 'வாங்குபவர்களுக்காக', 'nav.fpo': 'எஃப்பிஓ', 'nav.signIn': 'உள்நுழைய',
  'nav.getStarted': 'தொடங்குங்கள்', 'assistant.title': 'AI உதவியாளர்',
  'assistant.placeholder': 'பயிர்கள், விலைகள், ஆர்டர்கள் பற்றி கேளுங்கள்…',
  'assistant.empty': 'உங்கள் பயிர், ஆர்டர்கள், சந்தை விலைகள் அல்லது திட்டங்கள் பற்றி எதையும் கேளுங்கள்.',
  'assistant.hint': 'மைக் பயன்படுத்தியும் பேசலாம்.',
  'voice.listen': 'பேசத் தொடங்குங்கள்', 'voice.stop': 'பேசுவதை நிறுத்துங்கள்',
  'voice.unsupported': 'இந்த உலாவியில் குரல் அங்கீகாரம் கிடைக்கவில்லை. தட்டச்சு செய்யுங்கள்.',
  'voice.speak': 'பதிலைக் கேளுங்கள்', 'voice.stopSpeaking': 'கேட்பதை நிறுத்துங்கள்',
  'notifications.title': 'அறிவிப்புகள்', 'notifications.empty': 'இதுவரை அறிவிப்புகள் இல்லை',
  'notifications.unavailable': 'அறிவிப்புகள் ஆஃப்லைனில் கிடைக்கவில்லை',
  'notifications.markAll': 'அனைத்தையும் படித்ததாகக் குறிக்க', 'common.loading': 'ஏற்றுகிறது…', 'common.offline': 'ஆஃப்லைன்',
};

const pa: Dict = {
  'nav.home': 'ਹੋਮ', 'nav.marketplace': 'ਮਾਰਕੀਟ', 'nav.aiInsights': 'AI ਸੂਝਾਂ',
  'nav.howItWorks': 'ਕਿਵੇਂ ਕੰਮ ਕਰਦਾ ਹੈ', 'nav.forFarmers': 'ਕਿਸਾਨਾਂ ਲਈ',
  'nav.forBuyers': 'ਖਰੀਦਦਾਰਾਂ ਲਈ', 'nav.fpo': 'ਐੱਫਪੀਓ', 'nav.signIn': 'ਸਾਈਨ ਇਨ',
  'nav.getStarted': 'ਸ਼ੁਰੂ ਕਰੋ', 'assistant.title': 'AI ਸਹਾਇਕ',
  'assistant.placeholder': 'ਫ਼ਸਲਾਂ, ਭਾਅ, ਆਰਡਰਾਂ ਬਾਰੇ ਪੁੱਛੋ…',
  'assistant.empty': 'ਆਪਣੀ ਫ਼ਸਲ, ਆਰਡਰ, ਮੰਡੀ ਭਾਅ ਜਾਂ ਯੋਜਨਾਵਾਂ ਬਾਰੇ ਕੁਝ ਵੀ ਪੁੱਛੋ।',
  'assistant.hint': 'ਤੁਸੀਂ ਮਾਈਕ ਨਾਲ ਵੀ ਬੋਲ ਸਕਦੇ ਹੋ।',
  'voice.listen': 'ਬੋਲਣਾ ਸ਼ੁਰੂ ਕਰੋ', 'voice.stop': 'ਬੋਲਣਾ ਬੰਦ ਕਰੋ',
  'voice.unsupported': 'ਇਸ ਬ੍ਰਾਊਜ਼ਰ ਵਿੱਚ ਸਪੀਚ ਰਿਕਗਨਿਸ਼ਨ ਉਪਲਬਧ ਨਹੀਂ ਹੈ। ਟਾਈਪ ਕਰੋ।',
  'voice.speak': 'ਜਵਾਬ ਸੁਣੋ', 'voice.stopSpeaking': 'ਸੁਣਨਾ ਬੰਦ ਕਰੋ',
  'notifications.title': 'ਸੂਚਨਾਵਾਂ', 'notifications.empty': 'ਅਜੇ ਕੋਈ ਸੂਚਨਾ ਨਹੀਂ',
  'notifications.unavailable': 'ਸੂਚਨਾਵਾਂ ਔਫਲਾਈਨ ਉਪਲਬਧ ਨਹੀਂ ਹਨ',
  'notifications.markAll': 'ਸਭ ਨੂੰ ਪੜ੍ਹਿਆ ਮਾਰਕ ਕਰੋ', 'common.loading': 'ਲੋਡ ਹੋ ਰਿਹਾ ਹੈ…', 'common.offline': 'ਔਫਲਾਈਨ',
};

const DICTS: Record<Lang, Dict> = { en, hi, mr, kn, te, ta, pa };

/** Translate a key using the currently persisted language. Falls back to en. */
export function t(key: string, lang: Lang = getLang()): string {
  return DICTS[lang]?.[key] ?? en[key] ?? key;
}

import { useEffect, useState } from 'react';

/** React hook: re-renders when the language switcher changes the persisted choice. */
export function useLang(): { lang: Lang; setLang: (lang: Lang) => void; t: (key: string) => string } {
  const [lang, setLangState] = useState<Lang>(getLang);

  useEffect(() => {
    if (typeof document !== 'undefined') document.documentElement.lang = lang;
    const handler = (e: Event) => setLangState((e as CustomEvent<Lang>).detail ?? getLang());
    window.addEventListener(CHANGE_EVENT, handler);
    window.addEventListener('storage', handler);
    return () => {
      window.removeEventListener(CHANGE_EVENT, handler);
      window.removeEventListener('storage', handler);
    };
  }, []);

  return { lang, setLang, t: (key: string) => t(key, lang) };
}
