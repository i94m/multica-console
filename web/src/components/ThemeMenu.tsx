import { useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const options = {
  auto: { label: "跟随系统", Icon: Monitor, viewBox: "0 0 24 24" },
  light: { label: "浅色", Icon: Sun, viewBox: "0 0 24 24" },
  // The crescent uses less of its SVG canvas than the other icons.
  dark: { label: "深色", Icon: Moon, viewBox: "1 1 22 22" },
} as const;
type Theme = keyof typeof options;
const accents = { indigo: "靛蓝", violet: "紫罗兰", cyan: "青蓝", graphite: "石墨" } as const;

export default function ThemeMenu() {
  const [accent, setAccent] = useState(() => document.documentElement.dataset.accent || "indigo");
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = document.documentElement.dataset.theme;
    return saved === "light" || saved === "dark" ? saved : "auto";
  });
  const { Icon, label, viewBox } = options[theme];

  function changeTheme(value: string) {
    if (value !== "auto" && value !== "light" && value !== "dark") return;
    setTheme(value);
    if (value === "auto") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = value;
    try {
      localStorage.setItem("multica-console-theme", value);
    } catch { /* The selected theme still applies to this page. */ }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="theme-trigger shrink-0" aria-label={`切换主题：${label}`} title={`主题：${label}`}>
          <Icon size={16} viewBox={viewBox} aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[136px]">
        <DropdownMenuLabel>外观主题</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={changeTheme} aria-label="外观主题">
          {Object.entries(options).map(([value, { label, Icon, viewBox }]) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <Icon size={14} viewBox={viewBox} aria-hidden="true" /> {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>主题色</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={accent} aria-label="主题色" onValueChange={(value) => {
          if (!(value in accents)) return;
          setAccent(value);
          document.documentElement.dataset.accent = value;
          try { localStorage.setItem("multica-console-accent", value); } catch { /* Keep the in-page preference. */ }
        }}>
          {Object.entries(accents).map(([value, name]) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <span data-accent={value} className="h-3.5 w-3.5 shrink-0 rounded-full bg-cobalt" aria-hidden="true" />{name}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
