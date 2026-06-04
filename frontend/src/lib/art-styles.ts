import type { ArtStyle } from "./types";

export type StyleMeta = {
  id: ArtStyle;
  label: string;
  emoji: string;
  gradient: string;
  ring: string;
  tagline: string;
};

export const ART_STYLES: StyleMeta[] = [
  {
    id: "clay",
    label: "粘土风",
    emoji: "🧱",
    gradient: "from-pink-200 via-orange-200 to-amber-200",
    ring: "ring-pink-300",
    tagline: "柔软温暖",
  },
  {
    id: "lego",
    label: "积木风",
    emoji: "🧩",
    gradient: "from-yellow-200 via-orange-300 to-red-300",
    ring: "ring-amber-400",
    tagline: "童趣方正",
  },
  {
    id: "anime",
    label: "动漫风",
    emoji: "🌸",
    gradient: "from-mint-300 via-sky-200 to-sky-300",
    ring: "ring-mint-500",
    tagline: "清新治愈",
  },
  {
    id: "watercolor",
    label: "水彩风",
    emoji: "🎨",
    gradient: "from-sky-200 via-indigo-200 to-purple-200",
    ring: "ring-sky-300",
    tagline: "晕染浪漫",
  },
  {
    id: "pixel",
    label: "像素风",
    emoji: "👾",
    gradient: "from-purple-300 via-indigo-300 to-slate-400",
    ring: "ring-purple-400",
    tagline: "复古回忆",
  },
];

export function getStyleMeta(id: ArtStyle): StyleMeta {
  return ART_STYLES.find((s) => s.id === id) ?? ART_STYLES[0];
}
