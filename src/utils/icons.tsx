import {
  BookOpen,
  Briefcase,
  Car,
  Coffee,
  CreditCard,
  Dumbbell,
  Film,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  MoreHorizontal,
  PiggyBank,
  Plane,
  ShoppingBag,
  Smartphone,
  Store,
  Tag,
  Utensils,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export const CATEGORY_ICON_MAP: Record<string, LucideIcon> = {
  Utensils,
  ShoppingBag,
  Car,
  Film,
  GraduationCap,
  Zap,
  HeartPulse,
  MoreHorizontal,
  Gift,
  Dumbbell,
  PiggyBank,
  Store,
  Tag,
  Coffee,
  Home,
  Plane,
  Briefcase,
  BookOpen,
  Gamepad2,
  Smartphone,
  CreditCard,
};

export const AVAILABLE_ICON_NAMES = Object.keys(CATEGORY_ICON_MAP);

export const CATEGORY_COLORS = [
  '#4338ca', // Indigo
  '#c2410c', // Orange
  '#be185d', // Pink
  '#0369a1', // Blue
  '#047857', // Green
  '#7c3aed', // Violet
  '#a16207', // Amber
  '#475569', // Slate
];

export function getTileStyle(color: string, isDark: boolean): React.CSSProperties {
  if (isDark) {
    return {
      background: `color-mix(in srgb, ${color} 30%, transparent)`,
      color: `color-mix(in srgb, ${color} 40%, white)`,
    };
  }
  return {
    background: `color-mix(in srgb, ${color} 12%, white)`,
    color,
  };
}

export function CategoryIcon({
  name,
  className = 'w-5 h-5',
  style,
}: {
  name?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const Icon = (name && CATEGORY_ICON_MAP[name]) || Tag;
  return <Icon className={className} style={style} />;
}
