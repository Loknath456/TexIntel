import { cn } from "@/lib/utils";
import type { ReactNode, CSSProperties } from "react";

interface GlassCardProps {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  glow?: boolean;
  style?: CSSProperties;
}

// Original component interface kept so existing screens can use the new solid panel.
const GlassCard = ({ children, className, style }: GlassCardProps) => (
  <div className={cn("panel p-4 sm:p-5", className)} style={style}>{children}</div>
);
export default GlassCard;
