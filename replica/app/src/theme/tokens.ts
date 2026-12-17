// generated from replica/design/tokens.json by build_tokens.py - do not edit
export const tokens = {
  "color": {
    "bg": "#fbf8f4",
    "surface": "#f6f0e9",
    "surface-raised": "#ffffff",
    "border": "#e9dfd3",
    "border-input": "#8c7f78",
    "text": "#221619",
    "text-muted": "#6b5d5a",
    "accent": "#7b1e34",
    "accent-hover": "#64172a",
    "accent-soft": "#f5e6e9",
    "on-accent": "#ffffff",
    "focus": "#7b1e34",
    "danger": "#c4261d",
    "danger-soft": "#fdeceb",
    "success": "#1f7a4d",
    "success-soft": "#e8f5ee",
    "warning": "#8a5a00",
    "warning-soft": "#fdf3e1",
    "overlay": "#221619",
    "sand": "#efe4d6",
    "accent-deep": "#4e1020",
    "on-accent-muted": "#f0d6dc",
    "saffron": "#d99a2b",
    "saffron-soft": "#fbeed6",
    "on-saffron": "#2b1a05"
  },
  "pill": {
    "white": "#f4f1ec",
    "yellow": "#e9c46a",
    "orange": "#e9883a",
    "red": "#d1495b",
    "pink": "#e8a0b4",
    "purple": "#8e6bbf",
    "blue": "#4f86c6",
    "green": "#5aa469",
    "brown": "#8c6a4f",
    "grey": "#9a9496"
  },
  "type": {
    "xs": {
      "size": 12,
      "line": 18,
      "weight": "500"
    },
    "sm": {
      "size": 14,
      "line": 22,
      "weight": "400"
    },
    "base": {
      "size": 16,
      "line": 26,
      "weight": "400"
    },
    "lg": {
      "size": 20,
      "line": 30,
      "weight": "600"
    },
    "xl": {
      "size": 28,
      "line": 40,
      "weight": "700"
    },
    "display": {
      "size": 34,
      "line": 48,
      "weight": "700"
    }
  },
  "space": [
    0,
    4,
    8,
    12,
    16,
    24,
    32,
    48,
    64
  ],
  "radius": {
    "sm": 10,
    "md": 14,
    "lg": 22,
    "xl": 28,
    "pill": 999
  },
  "layout": {
    "header-height": 56,
    "tab-bar-height": 64,
    "touch-target-min": 44,
    "content-max-width": 640,
    "gutter": 16
  },
  "motion": {
    "fast": 120,
    "base": 200
  }
} as const;
export type ColorRole = keyof typeof tokens.color;
export type PillColor = keyof typeof tokens.pill;
