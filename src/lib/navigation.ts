import { LayoutDashboard, TrendingUp, ChartNoAxesCombined, Newspaper, Settings } from "lucide-react";

export const navItems = [
  { icon: LayoutDashboard, label: "Overview", path: "/dashboard" },
  { icon: TrendingUp, label: "Price Analysis", path: "/analysis" },
  { icon: ChartNoAxesCombined, label: "Forecasts", path: "/predictions" },
  { icon: Newspaper, label: "Market News", path: "/news" },
  { icon: Settings, label: "Administration", path: "/admin" },
];
