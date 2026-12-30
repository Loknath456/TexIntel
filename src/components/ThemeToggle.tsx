import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/ThemeContext";
export default function ThemeToggle({ collapsed = false }: { collapsed?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
  return <Button variant="outline" size={collapsed?"icon":"default"} onClick={toggleTheme} aria-label={label} title={label}>
    {theme === "dark" ? <Sun aria-hidden="true"/> : <Moon aria-hidden="true"/>}{!collapsed && label}
  </Button>;
}
