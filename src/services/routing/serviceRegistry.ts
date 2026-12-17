import type { ServiceDefinition } from '../../core/types';

export const KNOWN_SERVICES: ServiceDefinition[] = [
  // Google Developer & Cloud Consoles
  {
    id: 'google_play_console',
    name: 'Google Play Console',
    domains: ['play.google.com'],
    pathPatterns: [/^\/console/i],
    defaultStrategy: 'GOOGLE_U_PATH',
    iconName: 'Smartphone',
    brandColor: '#00875A',
    category: 'developer',
    docsUrl: 'https://support.google.com/googleplay/android-developer',
    consoleUrlTemplate: 'https://play.google.com/console'
  },
  {
    id: 'firebase_console',
    name: 'Firebase Console',
    domains: ['console.firebase.google.com', 'firebase.google.com'],
    pathPatterns: [/.*/],
    defaultStrategy: 'GOOGLE_U_PATH',
    iconName: 'Flame',
    brandColor: '#FFCA28',
    category: 'cloud',
    docsUrl: 'https://firebase.google.com/docs',
    consoleUrlTemplate: 'https://console.firebase.google.com'
  },
  {
    id: 'google_cloud_console',
    name: 'Google Cloud Console',
    domains: ['console.cloud.google.com', 'cloud.google.com'],
    pathPatterns: [/.*/],
    defaultStrategy: 'GOOGLE_AUTHUSER',
    iconName: 'Cloud',
    brandColor: '#4285F4',
    category: 'cloud',
    docsUrl: 'https://cloud.google.com/docs',
    consoleUrlTemplate: 'https://console.cloud.google.com'
  },
  {
    id: 'google_admob',
    name: 'Google AdMob',
    domains: ['admob.google.com', 'apps.admob.com'],
    pathPatterns: [/.*/],
    defaultStrategy: 'GOOGLE_AUTHUSER',
    iconName: 'Coins',
    brandColor: '#EA4335',
    category: 'monetization',
    docsUrl: 'https://support.google.com/admob',
    consoleUrlTemplate: 'https://admob.google.com/home'
  },
  {
    id: 'google_analytics',
    name: 'Google Analytics',
    domains: ['analytics.google.com'],
    pathPatterns: [/.*/],
    defaultStrategy: 'GOOGLE_AUTHUSER',
    iconName: 'BarChart2',
    brandColor: '#E37400',
    category: 'analytics',
    docsUrl: 'https://support.google.com/analytics',
    consoleUrlTemplate: 'https://analytics.google.com/analytics/web/'
  },
  {
    id: 'google_search_console',
    name: 'Google Search Console',
    domains: ['search.google.com'],
    pathPatterns: [/^\/search-console/i],
    defaultStrategy: 'GOOGLE_AUTHUSER',
    iconName: 'Search',
    brandColor: '#34A853',
    category: 'analytics',
    docsUrl: 'https://support.google.com/webmasters',
    consoleUrlTemplate: 'https://search.google.com/search-console'
  },

  // Google Productivity & Media
  {
    id: 'gmail',
    name: 'Gmail',
    domains: ['mail.google.com'],
    pathPatterns: [/.*/],
    defaultStrategy: 'GOOGLE_U_PATH',
    iconName: 'Mail',
    brandColor: '#EA4335',
    category: 'productivity',
    consoleUrlTemplate: 'https://mail.google.com/mail'
  },
  {
    id: 'google_drive',
    name: 'Google Drive',
    domains: ['drive.google.com'],
    pathPatterns: [/.*/],
    defaultStrategy: 'GOOGLE_U_PATH',
    iconName: 'HardDrive',
    brandColor: '#34A853',
    category: 'productivity',
    consoleUrlTemplate: 'https://drive.google.com'
  },
  {
    id: 'google_calendar',
    name: 'Google Calendar',
    domains: ['calendar.google.com'],
    pathPatterns: [/.*/],
    defaultStrategy: 'GOOGLE_U_PATH',
    iconName: 'Calendar',
    brandColor: '#4285F4',
    category: 'productivity',
    consoleUrlTemplate: 'https://calendar.google.com'
  },
  {
    id: 'google_photos',
    name: 'Google Photos',
    domains: ['photos.google.com'],
    pathPatterns: [/.*/],
    defaultStrategy: 'GOOGLE_U_PATH',
    iconName: 'Image',
    brandColor: '#4285F4',
    category: 'media',
    consoleUrlTemplate: 'https://photos.google.com'
  },
  {
    id: 'google_sheets',
    name: 'Google Sheets',
    domains: ['docs.google.com'],
    pathPatterns: [/^\/spreadsheets/i],
    defaultStrategy: 'GOOGLE_U_PATH',
    iconName: 'FileSpreadsheet',
    brandColor: '#0F9D58',
    category: 'productivity',
    consoleUrlTemplate: 'https://docs.google.com/spreadsheets'
  },
  {
    id: 'google_forms',
    name: 'Google Forms',
    domains: ['docs.google.com'],
    pathPatterns: [/^\/forms/i],
    defaultStrategy: 'GOOGLE_U_PATH',
    iconName: 'CheckSquare',
    brandColor: '#7248B9',
    category: 'productivity',
    consoleUrlTemplate: 'https://docs.google.com/forms'
  },
  {
    id: 'google_docs',
    name: 'Google Docs',
    domains: ['docs.google.com'],
    pathPatterns: [/.*/],
    defaultStrategy: 'GOOGLE_U_PATH',
    iconName: 'FileText',
    brandColor: '#4285F4',
    category: 'productivity',
    consoleUrlTemplate: 'https://docs.google.com'
  },
  {
    id: 'google_keep',
    name: 'Google Keep',
    domains: ['keep.google.com'],
    pathPatterns: [/.*/],
    defaultStrategy: 'GOOGLE_U_PATH',
    iconName: 'CheckSquare',
    brandColor: '#FBBC04',
    category: 'productivity',
    consoleUrlTemplate: 'https://keep.google.com'
  },
  {
    id: 'google_maps',
    name: 'Google Maps',
    domains: ['maps.google.com'],
    pathPatterns: [/.*/],
    defaultStrategy: 'GOOGLE_AUTHUSER',
    iconName: 'MapPin',
    brandColor: '#34A853',
    category: 'productivity',
    consoleUrlTemplate: 'https://maps.google.com'
  },
  {
    id: 'google_takeout',
    name: 'Google Takeout',
    domains: ['takeout.google.com'],
    pathPatterns: [/.*/],
    defaultStrategy: 'GOOGLE_U_PATH',
    iconName: 'Download',
    brandColor: '#4285F4',
    category: 'productivity',
    consoleUrlTemplate: 'https://takeout.google.com'
  },
  {
    id: 'google_remote_desktop',
    name: 'Chrome Remote Desktop',
    domains: ['remotedesktop.google.com'],
    pathPatterns: [/.*/],
    defaultStrategy: 'GOOGLE_U_PATH',
    iconName: 'Monitor',
    brandColor: '#4285F4',
    category: 'productivity',
    consoleUrlTemplate: 'https://remotedesktop.google.com'
  },
  {
    id: 'google_colab',
    name: 'Google Colab',
    domains: ['colab.research.google.com'],
    pathPatterns: [/.*/],
    defaultStrategy: 'GOOGLE_AUTHUSER',
    iconName: 'Code',
    brandColor: '#F9AB00',
    category: 'developer',
    consoleUrlTemplate: 'https://colab.research.google.com'
  },
  {
    id: 'google_ai_studio',
    name: 'Google AI Studio',
    domains: ['aistudio.google.com'],
    pathPatterns: [/.*/],
    defaultStrategy: 'GOOGLE_U_PATH',
    iconName: 'Sparkles',
    brandColor: '#4285F4',
    category: 'ai',
    consoleUrlTemplate: 'https://aistudio.google.com'
  },
  {
    id: 'google_stitch',
    name: 'Google Stitch',
    domains: ['stitch.withgoogle.com'],
    pathPatterns: [/.*/],
    defaultStrategy: 'GOOGLE_U_PATH',
    iconName: 'Palette',
    brandColor: '#8B5CF6',
    category: 'design',
    consoleUrlTemplate: 'https://stitch.withgoogle.com'
  },

  // AI & LLM Assistants
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    domains: ['chatgpt.com', 'chat.openai.com', 'openai.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Sparkles',
    brandColor: '#10A37F',
    category: 'ai',
    consoleUrlTemplate: 'https://chatgpt.com'
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    domains: ['gemini.google.com', 'bard.google.com'],
    defaultStrategy: 'GOOGLE_U_PATH',
    iconName: 'Sparkles',
    brandColor: '#1BA1E3',
    category: 'ai',
    consoleUrlTemplate: 'https://gemini.google.com'
  },
  {
    id: 'claude',
    name: 'Claude',
    domains: ['claude.ai', 'anthropic.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Sparkles',
    brandColor: '#D97706',
    category: 'ai',
    consoleUrlTemplate: 'https://claude.ai'
  },
  {
    id: 'perplexity',
    name: 'Perplexity',
    domains: ['perplexity.ai'],
    defaultStrategy: 'DIRECT',
    iconName: 'Search',
    brandColor: '#20B2AA',
    category: 'ai',
    consoleUrlTemplate: 'https://perplexity.ai'
  },

  // Developer Platforms & Utilities
  {
    id: 'github',
    name: 'GitHub',
    domains: ['github.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'GitBranch',
    brandColor: '#24292F',
    category: 'developer',
    consoleUrlTemplate: 'https://github.com'
  },
  {
    id: 'vercel',
    name: 'Vercel',
    domains: ['vercel.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Triangle',
    brandColor: '#000000',
    category: 'cloud',
    consoleUrlTemplate: 'https://vercel.com/dashboard'
  },
  {
    id: 'supabase',
    name: 'Supabase',
    domains: ['supabase.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Database',
    brandColor: '#3ECF8E',
    category: 'cloud',
    consoleUrlTemplate: 'https://supabase.com/dashboard'
  },
  {
    id: 'linear',
    name: 'Linear',
    domains: ['linear.app'],
    defaultStrategy: 'DIRECT',
    iconName: 'CheckSquare',
    brandColor: '#5E6AD2',
    category: 'developer',
    consoleUrlTemplate: 'https://linear.app'
  },
  {
    id: 'sentry',
    name: 'Sentry',
    domains: ['sentry.io'],
    defaultStrategy: 'DIRECT',
    iconName: 'AlertTriangle',
    brandColor: '#362D59',
    category: 'developer',
    consoleUrlTemplate: 'https://sentry.io'
  },
  {
    id: 'revenuecat',
    name: 'RevenueCat',
    domains: ['app.revenuecat.com', 'revenuecat.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Receipt',
    brandColor: '#E84545',
    category: 'monetization',
    docsUrl: 'https://www.revenuecat.com/docs',
    consoleUrlTemplate: 'https://app.revenuecat.com'
  },
  {
    id: 'leetcode',
    name: 'LeetCode',
    domains: ['leetcode.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Code',
    brandColor: '#FFA116',
    category: 'developer',
    consoleUrlTemplate: 'https://leetcode.com'
  },
  {
    id: 'neetcode',
    name: 'NeetCode',
    domains: ['neetcode.io'],
    defaultStrategy: 'DIRECT',
    iconName: 'Code',
    brandColor: '#10B981',
    category: 'developer',
    consoleUrlTemplate: 'https://neetcode.io'
  },
  {
    id: 'geeksforgeeks',
    name: 'GeeksforGeeks',
    domains: ['geeksforgeeks.org'],
    defaultStrategy: 'DIRECT',
    iconName: 'BookOpen',
    brandColor: '#2F8D46',
    category: 'developer',
    consoleUrlTemplate: 'https://www.geeksforgeeks.org'
  },
  {
    id: 'wakatime',
    name: 'WakaTime',
    domains: ['wakatime.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Clock',
    brandColor: '#00C3FF',
    category: 'developer',
    consoleUrlTemplate: 'https://wakatime.com'
  },
  {
    id: 'overleaf',
    name: 'Overleaf',
    domains: ['overleaf.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'FileText',
    brandColor: '#439539',
    category: 'developer',
    consoleUrlTemplate: 'https://www.overleaf.com'
  },
  {
    id: 'stackoverflow',
    name: 'Stack Overflow',
    domains: ['stackoverflow.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Code',
    brandColor: '#F48024',
    category: 'developer',
    consoleUrlTemplate: 'https://stackoverflow.com'
  },
  {
    id: 'android_dev',
    name: 'Android Developers',
    domains: ['developer.android.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Smartphone',
    brandColor: '#3DDC84',
    category: 'developer',
    consoleUrlTemplate: 'https://developer.android.com'
  },
  {
    id: 'render',
    name: 'Render',
    domains: ['dashboard.render.com', 'render.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Cloud',
    brandColor: '#46E3B7',
    category: 'cloud',
    consoleUrlTemplate: 'https://dashboard.render.com'
  },
  {
    id: 'railway',
    name: 'Railway',
    domains: ['railway.app', 'railway.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Cloud',
    brandColor: '#A855F7',
    category: 'cloud',
    consoleUrlTemplate: 'https://railway.app'
  },
  {
    id: 'mongodb',
    name: 'MongoDB Cloud',
    domains: ['cloud.mongodb.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Database',
    brandColor: '#00ED64',
    category: 'cloud',
    consoleUrlTemplate: 'https://cloud.mongodb.com'
  },
  {
    id: 'codechef',
    name: 'CodeChef',
    domains: ['codechef.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Code',
    brandColor: '#5B4638',
    category: 'developer',
    consoleUrlTemplate: 'https://www.codechef.com'
  },

  // Design & Media
  {
    id: 'canva',
    name: 'Canva',
    domains: ['canva.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Palette',
    brandColor: '#00C4CC',
    category: 'design',
    consoleUrlTemplate: 'https://www.canva.com'
  },
  {
    id: 'figma',
    name: 'Figma',
    domains: ['figma.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Figma',
    brandColor: '#F24E1E',
    category: 'design',
    consoleUrlTemplate: 'https://www.figma.com'
  },
  {
    id: 'photoroom',
    name: 'PhotoRoom',
    domains: ['photoroom.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Image',
    brandColor: '#6366F1',
    category: 'design',
    consoleUrlTemplate: 'https://www.photoroom.com'
  },
  {
    id: 'removebg',
    name: 'Remove.bg',
    domains: ['remove.bg'],
    defaultStrategy: 'DIRECT',
    iconName: 'Image',
    brandColor: '#3B82F6',
    category: 'design',
    consoleUrlTemplate: 'https://www.remove.bg'
  },
  {
    id: 'pixelcut',
    name: 'Pixelcut',
    domains: ['pixelcut.ai'],
    defaultStrategy: 'DIRECT',
    iconName: 'Image',
    brandColor: '#EC4899',
    category: 'design',
    consoleUrlTemplate: 'https://www.pixelcut.ai'
  },
  {
    id: 'youtube_studio',
    name: 'YouTube Studio',
    domains: ['studio.youtube.com'],
    defaultStrategy: 'GOOGLE_AUTHUSER',
    iconName: 'Video',
    brandColor: '#FF0000',
    category: 'media',
    consoleUrlTemplate: 'https://studio.youtube.com'
  },
  {
    id: 'youtube',
    name: 'YouTube',
    domains: ['youtube.com'],
    pathPatterns: [/^(?!\/studio)/],
    defaultStrategy: 'GOOGLE_AUTHUSER',
    iconName: 'Play',
    brandColor: '#FF0000',
    category: 'media',
    consoleUrlTemplate: 'https://youtube.com'
  },
  {
    id: 'spotify',
    name: 'Spotify',
    domains: ['spotify.com', 'open.spotify.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Music',
    brandColor: '#1DB954',
    category: 'media',
    consoleUrlTemplate: 'https://open.spotify.com'
  },

  // Social & Communication
  {
    id: 'discord',
    name: 'Discord',
    domains: ['discord.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'MessageSquare',
    brandColor: '#5865F2',
    category: 'social',
    consoleUrlTemplate: 'https://discord.com/app'
  },
  {
    id: 'slack',
    name: 'Slack',
    domains: ['slack.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'MessageCircle',
    brandColor: '#4A154B',
    category: 'social',
    consoleUrlTemplate: 'https://slack.com'
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    domains: ['web.whatsapp.com', 'whatsapp.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'MessageCircle',
    brandColor: '#25D366',
    category: 'social',
    consoleUrlTemplate: 'https://web.whatsapp.com'
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    domains: ['linkedin.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Linkedin',
    brandColor: '#0A66C2',
    category: 'social',
    consoleUrlTemplate: 'https://www.linkedin.com'
  },
  {
    id: 'x',
    name: 'X (Twitter)',
    domains: ['x.com', 'twitter.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Twitter',
    brandColor: '#000000',
    category: 'social',
    consoleUrlTemplate: 'https://x.com'
  },
  {
    id: 'reddit',
    name: 'Reddit',
    domains: ['reddit.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Share2',
    brandColor: '#FF4500',
    category: 'social',
    consoleUrlTemplate: 'https://www.reddit.com'
  },
  {
    id: 'telegram',
    name: 'Telegram',
    domains: ['web.telegram.org', 'telegram.org'],
    defaultStrategy: 'DIRECT',
    iconName: 'Send',
    brandColor: '#24A1DE',
    category: 'social',
    consoleUrlTemplate: 'https://web.telegram.org'
  },
  {
    id: 'instagram',
    name: 'Instagram',
    domains: ['instagram.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Image',
    brandColor: '#E4405F',
    category: 'social',
    consoleUrlTemplate: 'https://www.instagram.com'
  },
  {
    id: 'facebook',
    name: 'Facebook',
    domains: ['facebook.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Globe',
    brandColor: '#1877F2',
    category: 'social',
    consoleUrlTemplate: 'https://www.facebook.com'
  },

  // Productivity, Shopping & Finance
  {
    id: 'notion',
    name: 'Notion',
    domains: ['notion.so', 'notion.site'],
    defaultStrategy: 'DIRECT',
    iconName: 'FileText',
    brandColor: '#000000',
    category: 'productivity',
    consoleUrlTemplate: 'https://notion.so'
  },
  {
    id: 'amazon',
    name: 'Amazon',
    domains: ['amazon.com', 'amazon.in', 'amazon.co.uk'],
    defaultStrategy: 'DIRECT',
    iconName: 'ShoppingBag',
    brandColor: '#FF9900',
    category: 'shopping',
    consoleUrlTemplate: 'https://www.amazon.com'
  },
  {
    id: 'flipkart',
    name: 'Flipkart',
    domains: ['flipkart.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'ShoppingBag',
    brandColor: '#2874F0',
    category: 'shopping',
    consoleUrlTemplate: 'https://www.flipkart.com'
  },
  {
    id: 'coinmarketcap',
    name: 'CoinMarketCap',
    domains: ['coinmarketcap.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Coins',
    brandColor: '#3861FB',
    category: 'finance',
    consoleUrlTemplate: 'https://coinmarketcap.com'
  },
  {
    id: 'coingecko',
    name: 'CoinGecko',
    domains: ['coingecko.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Coins',
    brandColor: '#8DC63F',
    category: 'finance',
    consoleUrlTemplate: 'https://www.coingecko.com'
  },
  {
    id: 'razorpay',
    name: 'Razorpay',
    domains: ['dashboard.razorpay.com', 'razorpay.com'],
    defaultStrategy: 'DIRECT',
    iconName: 'Receipt',
    brandColor: '#3395FF',
    category: 'finance',
    consoleUrlTemplate: 'https://dashboard.razorpay.com'
  }
];

export function detectService(rawUrl: string): ServiceDefinition | undefined {
  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const pathname = parsed.pathname;

    for (const service of KNOWN_SERVICES) {
      const hostMatch = service.domains.some(d => host === d || host.endsWith('.' + d));
      if (!hostMatch) continue;

      if (!service.pathPatterns || service.pathPatterns.length === 0) {
        return service;
      }

      const pathMatch = service.pathPatterns.some(pattern => pattern.test(pathname));
      if (pathMatch) {
        return service;
      }
    }

    // Google Search homepage
    if (host === 'google.com') {
      return {
        id: 'google_search',
        name: 'Google Search',
        domains: ['google.com'],
        defaultStrategy: 'GOOGLE_AUTHUSER',
        iconName: 'Search',
        brandColor: '#4285F4',
        category: 'productivity',
        consoleUrlTemplate: 'https://www.google.com'
      };
    }

    // Generic Google check
    if (host.endsWith('google.com')) {
      return {
        id: 'google_generic',
        name: 'Google Service',
        domains: ['google.com'],
        defaultStrategy: 'GOOGLE_AUTHUSER',
        iconName: 'Globe',
        brandColor: '#4285F4',
        category: 'general'
      };
    }
  } catch {
    // Malformed URL
  }
  return undefined;
}

export function getServiceById(id: string): ServiceDefinition | undefined {
  return KNOWN_SERVICES.find(s => s.id === id);
}

