import {
  BarChart3, Bitcoin, BookOpen, Briefcase, Bus, Camera, Clapperboard, Cloud, Code2, Coins, Dumbbell, Folder, Gamepad2,
  Globe, GraduationCap, Heart, Home, Image, Inbox, Landmark, LayoutGrid, Lightbulb, MessageCircle, Music, Newspaper,
  Palette, PenTool, Rocket, ScanFace, ShoppingBag, Smartphone, Smile, Sparkles, Star, Users, Wrench, Zap,
  type LucideIcon
} from 'lucide-react';

export const GLYPHS: Record<string, LucideIcon> = {
  Folder, Code2, Smartphone, Cloud, Coins, BarChart3, Sparkles, Palette, Rocket, Dumbbell, Lightbulb, Image, LayoutGrid,
  MessageCircle, Bitcoin, Landmark, Briefcase, BookOpen, GraduationCap, Newspaper, Globe, Wrench, Zap, PenTool, Camera,
  Clapperboard, ScanFace, Smile, Bus, Gamepad2, Music, ShoppingBag, Heart, Star, Users, Home, Inbox
};

/** Collections are drawn as plain line icons, so they never look like projects. */
export function CollectionGlyph({ icon, size = 16 }: { icon?: string; size?: number }) {
  const Icon = GLYPHS[icon ?? ''] ?? Folder;
  return <Icon size={size} strokeWidth={1.75} className="shrink-0 text-deck-text-muted" aria-hidden />;
}

/** Projects are solid color tokens with an icon or the first letter. */
export function ProjectToken({ project, size = 20 }: { project: { name: string; color: string; icon?: string }; size?: number }) {
  const Icon = GLYPHS[project.icon ?? ''];
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center font-semibold text-white"
      style={{ backgroundColor: project.color, width: size, height: size, borderRadius: size * 0.28, fontSize: size * 0.52 }}
    >
      {Icon ? <Icon size={size * 0.6} /> : project.name.charAt(0).toUpperCase()}
    </span>
  );
}
