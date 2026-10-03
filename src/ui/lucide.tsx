import type { Ionicons } from '@expo/vector-icons';
import {
  Award, ArrowRight, BookOpen, Bookmark, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Circle, CircleAlert, CircleCheck,
  CircleDot, CircleHelp, CirclePlay, Clock, CloudOff, Compass, Download, FileText, Film, Flag, Flame, Gift, Heart, House, Info, KeyRound, Languages,
  Leaf, Library, LucideIcon, Lock, MessageSquareText, Play, RefreshCw, RotateCw, Search, Share2, ShieldCheck, Sparkles, Star, Trash2, User, Volume1,
} from 'lucide-react-native';
import React from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { useTheme } from './hooks';

type IonName = React.ComponentProps<typeof Ionicons>['name'];

/** Ionicons name (without "-outline") to its Lucide counterpart. POCKET_UI draws from this set and is outline-only. */
const MAP: Record<string, LucideIcon> = {
  'chevron-forward': ChevronRight, 'chevron-back': ChevronLeft, 'chevron-up': ChevronUp, 'chevron-down': ChevronDown,
  checkmark: Check, 'checkmark-circle': CircleCheck, time: Clock, trash: Trash2, 'help-circle': CircleHelp, heart: Heart,
  'document-text': FileText, book: BookOpen, sparkles: Sparkles, play: Play, flame: Flame, 'arrow-forward': ArrowRight, share: Share2,
  'lock-closed': Lock, download: Download, 'alert-circle': CircleAlert, 'radio-button-on': CircleDot, 'radio-button-off': Circle,
  'information-circle': Info, star: Star, search: Search, ribbon: Award, refresh: RefreshCw, 'refresh-circle': RotateCw, leaf: Leaf,
  'cloud-offline': CloudOff, 'volume-medium': Volume1, 'shield-checkmark': ShieldCheck, language: Languages, key: KeyRound, flag: Flag,
  film: Film, compass: Compass, library: Library, bookmark: Bookmark, person: User, home: House, 'play-circle': CirclePlay,
  'chatbox-ellipses': MessageSquareText, gift: Gift,
};

export function PocketGlyph({ name, size = 20, color, style, bold, solid }: { name: IonName; size?: number; color?: string; style?: StyleProp<ViewStyle>; bold?: boolean; solid?: boolean }) {
  const c = useTheme();
  const base = String(name).replace(/-outline$/, '');
  const Cmp = MAP[base] ?? Circle;
  const col = color ?? c.ink;
  return <Cmp size={size} color={col} fill={solid ? col : 'none'} strokeWidth={bold ? 2.4 : 1.8} style={style} aria-hidden />;
}
