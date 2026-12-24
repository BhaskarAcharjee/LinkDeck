import React, { createContext, useContext, useState } from 'react';
import { detectService } from '../../services/routing/serviceRegistry';

interface BrandIconProps {
  serviceId?: string;
  domain?: string;
  url?: string;
  customIcon?: string;
  title?: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const IconSourceContext = createContext<'site' | 'google' | 'off'>('site');

const FALLBACK_COLORS = [
  '#06B6D4',
  '#8B5CF6',
  '#10B981',
  '#F59E0B',
  '#3B82F6',
  '#EC4899',
  '#14B8A6',
  '#6366F1'
];

function hashColor(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = input.charCodeAt(i) + ((hash << 5) - hash);
  }
  return FALLBACK_COLORS[Math.abs(hash) % FALLBACK_COLORS.length];
}

export const BrandIcon: React.FC<BrandIconProps> = ({
  serviceId,
  domain,
  url,
  customIcon,
  title,
  className = '',
  size = 'md',
}) => {
  const iconSource = useContext(IconSourceContext);
  const [imgError, setImgError] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const sizeMap = {
    sm: 'w-5 h-5',
    md: 'w-7 h-7',
    lg: 'w-9 h-9',
    xl: 'w-11 h-11'
  };

  const textSizeMap = {
    sm: 'text-[11px]',
    md: 'text-sm',
    lg: 'text-lg',
    xl: 'text-xl'
  };

  const currentSize = sizeMap[size] || sizeMap.md;

  // Custom emoji or short text icon override
  if (customIcon && !customIcon.startsWith('http') && !customIcon.startsWith('data:')) {
    return (
      <div className={`flex items-center justify-center shrink-0 select-none ${currentSize} ${textSizeMap[size]} font-bold ${className}`}>
        <span>{customIcon}</span>
      </div>
    );
  }

  // Auto-resolve serviceId if omitted
  const resolvedServiceId =
    serviceId ||
    (url ? detectService(url)?.id : domain ? detectService(`https://${domain}`)?.id : undefined);

  const renderSvg = () => {
    switch (resolvedServiceId) {
      case 'chatgpt':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none" stroke="#10A37F" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2a4 4 0 0 0-4 4v1.5a4 4 0 0 0-2.5 1.5 4 4 0 0 0 .5 5.5A4 4 0 0 0 6 18v1.5a4 4 0 0 0 4 4 4 4 0 0 0 4-2.5 4 4 0 0 0 5.5.5 4 4 0 0 0 1.5-2.5 4 4 0 0 0-1.5-5.5 4 4 0 0 0 0-4 4 4 0 0 0-4-4V4a4 4 0 0 0-4-2z" />
            <circle cx="12" cy="12" r="2.6" fill="#10A37F" stroke="none" />
          </svg>
        );

      case 'gemini':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <path
              d="M12 2C12 7.52 7.52 12 2 12C7.52 12 12 16.48 12 22C12 16.48 16.48 12 22 12C16.48 12 12 7.52 12 2Z"
              fill="url(#gemini-grad)"
            />
            <defs>
              <linearGradient id="gemini-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                <stop stopColor="#1BA1E3" />
                <stop offset="0.5" stopColor="#9B72CB" />
                <stop offset="1" stopColor="#D96570" />
              </linearGradient>
            </defs>
          </svg>
        );

      case 'google_ai_studio':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <rect x="2" y="2" width="20" height="20" rx="5" fill="#4285F4" fillOpacity="0.14" stroke="#4285F4" strokeWidth="1.5" />
            <path d="M12 5.5C12 9.09 9.09 12 5.5 12C9.09 12 12 14.91 12 18.5C12 14.91 14.91 12 18.5 12C14.91 12 12 9.09 12 5.5Z" fill="#4285F4" />
            <circle cx="17" cy="7" r="1.4" fill="#34A853" />
          </svg>
        );

      case 'claude':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="#D97706" fillOpacity="0.16" />
            <path d="M13.6 5.5l3.2 13h-2.6l-.65-3.1H10.4l-.65 3.1H7.2l3.2-13h3.2zm-1.6 3.1l-1.2 4.9h2.4l-1.2-4.9z" fill="#D97706" />
          </svg>
        );

      case 'perplexity':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none" stroke="#20B2AA" strokeWidth="2.2">
            <path d="M12 2.5v19M2.5 12h19M5.2 5.2l13.6 13.6M5.2 18.8L18.8 5.2" strokeLinecap="round" />
            <circle cx="12" cy="12" r="2.8" fill="#20B2AA" stroke="none" />
          </svg>
        );

      case 'google_search':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <path d="M21.8 12.2c0-.7-.06-1.4-.18-2.05H12v3.88h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.47z" fill="#4285F4" />
            <path d="M12 22c2.75 0 5.06-.91 6.75-2.47l-3.3-2.56c-.91.61-2.08.98-3.45.98-2.65 0-4.9-1.79-5.7-4.2H2.89v2.64A10 10 0 0 0 12 22z" fill="#34A853" />
            <path d="M6.3 13.75A6.01 6.01 0 0 1 6 12c0-.61.1-1.2.3-1.75V7.61H2.89A10 10 0 0 0 2 12c0 1.61.39 3.14.89 4.39l3.41-2.64z" fill="#FBBC05" />
            <path d="M12 6.05c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 3.01 14.75 2 12 2A10 10 0 0 0 2.89 7.61l3.41 2.64c.8-2.41 3.05-4.2 5.7-4.2z" fill="#EA4335" />
          </svg>
        );

      case 'google_play_console':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <path d="M3.6 2.5a1.5 1.5 0 0 0-.6 1.2v16.6a1.5 1.5 0 0 0 .6 1.2l9.4-9.5-9.4-9.5z" fill="#00C3FF" />
            <path d="M16.5 8.9L13 12l3.5 3.1 3.9-2.2c1.3-.7 1.3-1.9 0-2.6l-3.9-1.4z" fill="#FFD200" />
            <path d="M3.6 21.5l9.4-9.5 3.5 3.1-8.5 4.9c-1.8 1-3.6.5-4.4-1.5z" fill="#FF334B" />
            <path d="M3.6 2.5C4.4.5 6.2 0 8 1l8.5 4.9-3.5 3.1-9.4-9.5z" fill="#00E676" />
          </svg>
        );

      case 'firebase_console':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <path d="M4.6 17.6l2.1-13.3a1 1 0 0 1 1.9-.3l3.2 6-7.2 7.6z" fill="#FFA000" />
            <path d="M15.5 8.5l-3.7-7a1 1 0 0 0-1.8 0L3.8 17.7l11.7-9.2z" fill="#F57C00" />
            <path d="M20.2 17.6L16.8 4.7a1 1 0 0 0-1.9-.2L3.8 17.7 11.2 22a1.8 1.8 0 0 0 1.6 0l7.4-4.4z" fill="#FFCA28" />
          </svg>
        );

      case 'google_cloud_console':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <path d="M17.5 19H7a5 5 0 0 1-.8-9.94A6.5 6.5 0 0 1 18.8 10.6 4.2 4.2 0 0 1 17.5 19z" fill="#4285F4" />
            <circle cx="12" cy="13" r="2.3" fill="#FFFFFF" />
          </svg>
        );

      case 'google_admob':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <rect x="3" y="3" width="18" height="18" rx="4.5" fill="#EA4335" />
            <circle cx="12" cy="12" r="4.8" fill="#FFCA28" />
            <rect x="7" y="10" width="10" height="4" rx="2" fill="#4285F4" />
          </svg>
        );

      case 'google_analytics':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="#E37400">
            <rect x="4" y="14" width="3.8" height="7" rx="1.6" />
            <rect x="10.1" y="9" width="3.8" height="12" rx="1.6" />
            <rect x="16.2" y="3.5" width="3.8" height="17.5" rx="1.6" />
          </svg>
        );

      case 'google_search_console':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <circle cx="10.5" cy="10.5" r="6.5" stroke="#34A853" strokeWidth="2.5" />
            <path d="M20 20l-4.5-4.5" stroke="#4285F4" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M8 10.5h5M10.5 8v5" stroke="#EA4335" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        );

      case 'gmail':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <path d="M2 6v12.5A1.5 1.5 0 0 0 3.5 20H6V9.8l6 4.4 6-4.4V20h2.5a1.5 1.5 0 0 0 1.5-1.5V6c0-1.5-1.7-2.4-3-1.4L12 9.7 5 4.6C3.7 3.6 2 4.5 2 6z" fill="#EA4335" />
            <path d="M6 20V9.8l6 4.4 6-4.4V20H6z" fill="#C5221F" />
          </svg>
        );

      case 'google_drive':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <path d="M8.2 3l4.6 8H21l-4.6-8H8.2z" fill="#FFC107" />
            <path d="M3 19l4.6-8 4.6 8H3z" fill="#2196F3" />
            <path d="M7.6 11l4.6 8H21l-4.6-8H7.6z" fill="#4CAF50" />
          </svg>
        );

      case 'google_calendar':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <rect x="3" y="4" width="18" height="17" rx="3" fill="#4285F4" />
            <path d="M3 9h18" stroke="#FFFFFF" strokeWidth="1.8" />
            <rect x="7" y="2" width="2" height="4" rx="1" fill="#EA4335" />
            <rect x="15" y="2" width="2" height="4" rx="1" fill="#EA4335" />
            <text x="12" y="17" fill="#FFFFFF" fontSize="7.5" fontWeight="bold" textAnchor="middle">31</text>
          </svg>
        );

      case 'google_photos':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <path d="M12 12H5.5a3.5 3.5 0 0 1 0-7c1.9 0 3.5 1.6 3.5 3.5V12z" fill="#EA4335" />
            <path d="M12 12V5.5a3.5 3.5 0 0 1 7 0c0 1.9-1.6 3.5-3.5 3.5H12z" fill="#FBBC04" />
            <path d="M12 12h6.5a3.5 3.5 0 0 1 0 7c-1.9 0-3.5-1.6-3.5-3.5V12z" fill="#34A853" />
            <path d="M12 12v6.5a3.5 3.5 0 0 1-7 0c0-1.9 1.6-3.5 3.5-3.5H12z" fill="#4285F4" />
          </svg>
        );

      case 'google_docs':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="#4285F4">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm-1 2l5 5h-5V4zm3 14H8v-2h8v2zm0-4H8v-2h8v2z" />
          </svg>
        );

      case 'google_sheets':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z" fill="#0F9D58" />
            <rect x="7" y="11" width="10" height="7" rx="1" fill="#FFFFFF" fillOpacity="0.9" />
            <path d="M7 14.5h10M12 11v7" stroke="#0F9D58" strokeWidth="1.4" />
          </svg>
        );

      case 'google_forms':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z" fill="#7248B9" />
            <circle cx="8.5" cy="12" r="1" fill="#FFFFFF" />
            <rect x="11" y="11.2" width="5.5" height="1.6" rx="0.8" fill="#FFFFFF" />
            <circle cx="8.5" cy="16" r="1" fill="#FFFFFF" />
            <rect x="11" y="15.2" width="5.5" height="1.6" rx="0.8" fill="#FFFFFF" />
          </svg>
        );

      case 'google_keep':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="#FBBC04">
            <path d="M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7z" />
          </svg>
        );

      case 'google_maps':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7z" fill="#EA4335" />
            <circle cx="12" cy="9" r="2.7" fill="#FFFFFF" />
          </svg>
        );

      case 'google_colab':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <circle cx="8.5" cy="12" r="4.5" stroke="#F9AB00" strokeWidth="2.8" />
            <circle cx="15.5" cy="12" r="4.5" stroke="#E8710A" strokeWidth="2.8" />
          </svg>
        );

      case 'google_takeout':
      case 'google_remote_desktop':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <rect x="3" y="4" width="18" height="13" rx="2.5" stroke="#4285F4" strokeWidth="2" />
            <path d="M8 20h8M12 17v3" stroke="#34A853" strokeWidth="2" strokeLinecap="round" />
            <circle cx="12" cy="10.5" r="2.2" fill="#4285F4" />
          </svg>
        );

      case 'google_stitch':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <rect x="3" y="3" width="18" height="18" rx="5" fill="#8B5CF6" fillOpacity="0.18" stroke="#8B5CF6" strokeWidth="1.6" />
            <path d="M8 9h8M8 15h8M9 8v8M15 8v8" stroke="#A78BFA" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        );

      case 'youtube':
      case 'youtube_studio':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="#FF0000">
            <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.5 31.5 0 0 0 0 12a31.5 31.5 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1 31.5 31.5 0 0 0 .5-5.8 31.5 31.5 0 0 0-.5-5.8zM9.5 15.5V8.5l6.5 3.5-6.5 3.5z" />
          </svg>
        );

      case 'github':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="currentColor">
            <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
          </svg>
        );

      case 'vercel':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2.5L23 21.5H1L12 2.5Z" />
          </svg>
        );

      case 'render':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="#46E3B7" fillOpacity="0.16" />
            <path d="M8 7h5a4 4 0 0 1 0 8h-3v4H8V7zm2 2v4h3a2 2 0 0 0 0-4h-3z" fill="#46E3B7" />
          </svg>
        );

      case 'railway':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="9.5" stroke="#A855F7" strokeWidth="2" />
            <path d="M6 12h10M13 8l4 4-4 4" stroke="#A855F7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );

      case 'supabase':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <path d="M13.8 22.8c-.8 1-2.4.4-2.3-1l.7-8.3H3.8c-1.3 0-2-1.6-1.1-2.6L12.5.6c.8-1 2.4-.4 2.3 1l-.7 8.3h8.4c1.3 0 2 1.6 1.1 2.6l-9.8 10.3z" fill="#3ECF8E" />
          </svg>
        );

      case 'revenuecat':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <rect x="3" y="3" width="18" height="18" rx="5" fill="#E84545" />
            <path d="M8.5 16V8h4.2a2.6 2.6 0 0 1 0 5.2H8.5M12.5 13.2L15.8 16" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );

      case 'leetcode':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <path d="M15.5 4.5l-7 7 7 7" stroke="#FFA116" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M11 11.5h9" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        );

      case 'neetcode':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <rect x="3" y="3" width="18" height="18" rx="5" fill="#10B981" fillOpacity="0.18" stroke="#10B981" strokeWidth="1.6" />
            <path d="M8 16V8l8 8V8" stroke="#10B981" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );

      case 'geeksforgeeks':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <circle cx="8.2" cy="12" r="4.2" stroke="#2F8D46" strokeWidth="2.4" />
            <circle cx="15.8" cy="12" r="4.2" stroke="#2F8D46" strokeWidth="2.4" />
            <path d="M9.5 12h5" stroke="#2F8D46" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        );

      case 'wakatime':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="9.5" stroke="#00C3FF" strokeWidth="2" />
            <path d="M12 6.5V12l3.8 2.2" stroke="#00C3FF" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        );

      case 'overleaf':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="#439539">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 4.5c-3 4-3 10 0 15 3-5 3-11 0-15z" fill="#FFFFFF" />
          </svg>
        );

      case 'stackoverflow':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <path d="M5 15v5h13v-5" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
            <path d="M7.5 17h8M8 13.5l7.5 1.2M9.2 10l6.8 3M11.5 6.8l5.5 4.5M14.5 4l3.5 5.8" stroke="#F48024" strokeWidth="2" strokeLinecap="round" />
          </svg>
        );

      case 'android_dev':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="#3DDC84">
            <path d="M17.6 9.5l1.4-2.4a.5.5 0 0 0-.86-.5l-1.45 2.5a8.4 8.4 0 0 0-9.38 0L5.86 6.6a.5.5 0 0 0-.86.5l1.4 2.4A7.9 7.9 0 0 0 3 16h18a7.9 7.9 0 0 0-3.4-6.5zM9 13.2a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm6 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2z" />
          </svg>
        );

      case 'canva':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10.5" fill="url(#canva-grad)" />
            <path d="M12.8 16.5c-2.8 0-4.5-1.9-4.5-4.5 0-2.8 2-4.5 4.8-4.5 1.4 0 2.6.5 3.3 1.2l-1.3 1.5c-.6-.5-1.3-.8-2-.8-1.5 0-2.4 1.1-2.4 2.6 0 1.4.9 2.5 2.4 2.5.8 0 1.6-.3 2.1-.9l1.2 1.4c-.9 1-2.1 1.5-3.6 1.5z" fill="#FFFFFF" />
            <defs>
              <linearGradient id="canva-grad" x1="2" y1="2" x2="22" y2="22">
                <stop stopColor="#00C4CC" />
                <stop offset="1" stopColor="#7D2AE8" />
              </linearGradient>
            </defs>
          </svg>
        );

      case 'figma':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <path d="M8 22c2.2 0 4-1.6 4-3.6V15H8c-2.2 0-4 1.6-4 3.5S5.8 22 8 22z" fill="#0ACF83" />
            <path d="M4 12c0-2 1.8-3.5 4-3.5h4V15H8c-2.2 0-4-1.5-4-3z" fill="#A259FF" />
            <path d="M4 5.5C4 3.6 5.8 2 8 2h4v6.5H8C5.8 8.5 4 7 4 5.5z" fill="#F24E1E" />
            <path d="M12 2h4c2.2 0 4 1.6 4 3.5S18.2 8.5 16 8.5h-4V2z" fill="#FF7262" />
            <circle cx="16" cy="12" r="3.5" fill="#1ABCFE" />
          </svg>
        );

      case 'photoroom':
      case 'removebg':
      case 'pixelcut':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <rect x="3" y="3" width="18" height="18" rx="5" fill="#6366F1" fillOpacity="0.18" stroke="#6366F1" strokeWidth="1.6" />
            <circle cx="9.5" cy="9.5" r="2" fill="#A855F7" />
            <path d="M6 17l4.2-4.2 3 2.8 2.4-2.2L19 17H6z" fill="#6366F1" />
          </svg>
        );

      case 'discord':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="#5865F2">
            <path d="M20.3 4.4A19.8 19.8 0 0 0 15.3 2.9a.1.1 0 0 0-.1.1 13.8 13.8 0 0 0-.6 1.3 18.3 18.3 0 0 0-5.3 0 12.3 12.3 0 0 0-.6-1.3.1.1 0 0 0-.1-.1 19.7 19.7 0 0 0-5 1.5.1.1 0 0 0-.1.1C1 9.9 1.7 15.2 2.6 20.4a.1.1 0 0 0 .1.1 19.9 19.9 0 0 0 6 3 .1.1 0 0 0 .1 0c.5-.6.9-1.3 1.3-2a.1.1 0 0 0-.1-.1 13.1 13.1 0 0 1-1.9-.9.1.1 0 0 1 0-.2c.1-.1.3-.2.4-.3a14.2 14.2 0 0 0 12.2 0c.1.1.3.2.4.3a.1.1 0 0 1 0 .2c-.6.3-1.2.6-1.8.9a.1.1 0 0 0-.1.1c.4.7.8 1.4 1.3 2a.1.1 0 0 0 .1 0 19.8 19.8 0 0 0 6.1-3 .1.1 0 0 0 .1-.1c1-5.7.3-11-2.4-16.1a.1.1 0 0 0-.1 0zM8.5 15.8c-1.2 0-2.2-1.1-2.2-2.5s1-2.5 2.2-2.5c1.3 0 2.3 1.1 2.2 2.5 0 1.4-1 2.5-2.2 2.5zm7 0c-1.2 0-2.2-1.1-2.2-2.5s1-2.5 2.2-2.5c1.3 0 2.3 1.1 2.2 2.5 0 1.4-1 2.5-2.2 2.5z" />
          </svg>
        );

      case 'slack':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <path d="M5.5 10.5a2.5 2.5 0 0 1-2.5-2.5v-5a2.5 2.5 0 0 1 5 0v5a2.5 2.5 0 0 1-2.5 2.5z" fill="#36C5F0" />
            <path d="M8 8a2.5 2.5 0 0 1 2.5-2.5h5a2.5 2.5 0 0 1 0 5h-5A2.5 2.5 0 0 1 8 8z" fill="#2EB67D" />
            <path d="M18.5 13.5a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-5 0v-5a2.5 2.5 0 0 1 2.5-2.5z" fill="#ECB22E" />
            <path d="M16 16a2.5 2.5 0 0 1-2.5 2.5h-5a2.5 2.5 0 0 1 0-5h5A2.5 2.5 0 0 1 16 16z" fill="#E01E5A" />
          </svg>
        );

      case 'whatsapp':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="#25D366">
            <path d="M12 2a9.9 9.9 0 0 0-8.5 15l-1.5 5.5 5.6-1.5A9.9 9.9 0 1 0 12 2zm5.7 14c-.2.6-1.3 1.2-1.8 1.2-.5 0-1.1.2-3.7-.8-3.1-1.3-5-4.4-5.2-4.6-.2-.2-1.3-1.7-1.3-3.2s.8-2.3 1.1-2.6c.3-.3.6-.4.9-.4h.6c.2 0 .4 0 .6.5.2.5.8 1.9.8 2 0 .2 0 .4-.1.6-.1.2-.2.3-.4.5-.2.2-.4.4-.2.7.5 1 1.2 1.8 2.2 2.5.8.5 1.5.8 1.9 1 .3.1.5.1.7-.1.2-.3.9-1 1.1-1.4.2-.3.5-.3.8-.2.3.1 1.9.9 2.2 1.1.3.2.5.3.6.4.1.3.1 1.1-.1 1.7z" />
          </svg>
        );

      case 'linkedin':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="#0A66C2">
            <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3c0-2.8-1.5-4.1-3.5-4.1-1.6 0-2.3.9-2.7 1.5v-1.3H9.5v9.2h2.8v-5.1c0-1.3.3-2.6 1.9-2.6 1.6 0 1.6 1.5 1.6 2.7v5h2.7M6.7 7.7a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2m1.4 10.8V9.3H5.3v9.2h2.8z" />
          </svg>
        );

      case 'twitter':
      case 'x':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="currentColor">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
          </svg>
        );

      case 'reddit':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="#FF4500">
            <circle cx="12" cy="12" r="10" />
            <circle cx="9" cy="12" r="1.5" fill="#FFFFFF" />
            <circle cx="15" cy="12" r="1.5" fill="#FFFFFF" />
            <path d="M9 15.5c1 1 5 1 6 0" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        );

      case 'instagram':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" stroke="url(#ig-grad)" strokeWidth="2.2" />
            <circle cx="12" cy="12" r="4.2" stroke="url(#ig-grad)" strokeWidth="2" />
            <circle cx="17.2" cy="6.8" r="1.2" fill="#E4405F" />
            <defs>
              <linearGradient id="ig-grad" x1="3" y1="21" x2="21" y2="3">
                <stop stopColor="#F58529" />
                <stop offset="0.5" stopColor="#DD2A7B" />
                <stop offset="1" stopColor="#515BD4" />
              </linearGradient>
            </defs>
          </svg>
        );

      case 'facebook':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="#1877F2">
            <circle cx="12" cy="12" r="10" />
            <path d="M13.3 20v-7h2.3l.4-2.7h-2.7V8.6c0-.8.2-1.3 1.4-1.3h1.4V4.9c-.3 0-1.1-.1-2-.1-2 0-3.4 1.2-3.4 3.5v2H8.4V13h2.3v7h2.6z" fill="#FFFFFF" />
          </svg>
        );

      case 'telegram':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="#24A1DE">
            <circle cx="12" cy="12" r="10.5" />
            <path d="M6 11.7l11.5-4.6-3.1 11.2-3.3-2.7-1.9-1.8 4.6-3.8-6 3.7z" fill="#FFFFFF" />
          </svg>
        );

      case 'spotify':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="#1DB954">
            <circle cx="12" cy="12" r="10.5" />
            <path d="M7.2 9.5c3.5-1 7.3-.5 9.8 1M7.7 12.5c2.9-.8 5.9-.4 8.3.8M8.2 15.4c2.4-.5 4.8 0 6.8 1" stroke="#000000" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        );

      case 'amazon':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <text x="12" y="13.5" fill="currentColor" fontSize="13" fontWeight="900" textAnchor="middle">a</text>
            <path d="M5 16.5c4 2.8 10 2.8 14 0" stroke="#FF9900" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M19 16.5l-2.2.8" stroke="#FF9900" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        );

      case 'flipkart':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <rect x="3" y="3" width="18" height="18" rx="4.5" fill="#2874F0" />
            <text x="12" y="16.5" fill="#FFE500" fontSize="13" fontWeight="900" fontStyle="italic" textAnchor="middle">f</text>
          </svg>
        );

      case 'coinmarketcap':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="#3861FB" strokeWidth="2.2" />
            <path d="M7 14.5l3-5 3 3.5 4-4.5" stroke="#3861FB" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );

      case 'coingecko':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" fill="#8DC63F" fillOpacity="0.2" stroke="#8DC63F" strokeWidth="2" />
            <circle cx="13.5" cy="9.5" r="1.5" fill="#8DC63F" />
            <path d="M8 14.5c2 1.5 6 1.5 8-.5" stroke="#8DC63F" strokeWidth="2" strokeLinecap="round" />
          </svg>
        );

      case 'razorpay':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <path d="M14.5 3L9 13h4.5L10.5 21 19 9.5h-4.5L14.5 3z" fill="#3395FF" />
          </svg>
        );

      case 'notion':
        return (
          <svg className={currentSize} viewBox="0 0 24 24" fill="none">
            <rect x="3" y="3" width="18" height="18" rx="3.5" fill="#18181B" stroke="#3F3F46" strokeWidth="1.2" />
            <text x="12" y="16.5" fill="#FFFFFF" fontSize="13" fontWeight="900" textAnchor="middle">N</text>
          </svg>
        );

      default:
        return null;
    }
  };

  const svgElement = renderSvg();

  if (svgElement) {
    return (
      <div className={`relative flex items-center justify-center shrink-0 ${className}`}>
        {svgElement}
      </div>
    );
  }

  // Unknown site: the site's own icon by default, so no third party learns what is saved.
  const own = customIcon?.startsWith('data:') || (customIcon?.startsWith('http') && !customIcon.includes('google.com/s2/'));
  const imageSrc = own
    ? customIcon
    : !domain || iconSource === 'off'
      ? ''
      : iconSource === 'google'
        ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`
        : `https://${domain}/favicon.ico`;

  if (imageSrc && !imgError) {
    return (
      <img
        src={imageSrc}
        alt={title || domain || ''}
        className={`${currentSize} rounded object-contain shrink-0 ${loaded ? '' : 'bg-deck-elevated'} ${className}`}
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setImgError(true)}
        loading="lazy"
      />
    );
  }

  // Fallback 2: Crisp color-coded monogram badge (never a broken image or generic grey icon)
  const labelSource = (title || domain || '?').replace(/^www\./, '');
  const letter = labelSource.charAt(0).toUpperCase();
  const bg = hashColor(labelSource);

  return (
    <div
      className={`flex items-center justify-center shrink-0 rounded-md font-semibold text-white ${currentSize} ${textSizeMap[size]} ${className}`}
      style={{ backgroundColor: bg }}
    >
      {letter}
    </div>
  );
};
