// Single icon entry point, backed by Lucide. Every icon shares one stroke weight and a default size.
import {
  ArrowRight, Check, CircleAlert, CircleCheck, Copy, ExternalLink, Flag, Info, LayoutGrid, Lock, LogOut,
  Menu, Moon, PanelLeftClose, PanelLeftOpen, Pencil, Plus, Radio, Search, ShieldCheck, Shuffle, Sparkles,
  Sun, Ticket, Trash2, Trophy, Undo2, Users, X,
} from 'lucide-react';

const MAP = {
  trophy: Trophy, check: Check, users: Users, grid: LayoutGrid, cards: Ticket, lock: Lock, menu: Menu,
  close: X, copy: Copy, logout: LogOut, arrow: ArrowRight, shield: ShieldCheck, shuffle: Shuffle,
  search: Search, plus: Plus, edit: Pencil, trash: Trash2, undo: Undo2, external: ExternalLink, flag: Flag,
  sparkles: Sparkles, sun: Sun, moon: Moon, collapse: PanelLeftClose, expand: PanelLeftOpen,
  alert: CircleAlert, success: CircleCheck, info: Info, live: Radio,
};

export default function Icon({ name, size = 18, className = '', ...rest }) {
  const Cmp = MAP[name];
  if (!Cmp) return null;
  return <Cmp className={`icon ${className}`} size={size} strokeWidth={1.75} aria-hidden="true" {...rest} />;
}
