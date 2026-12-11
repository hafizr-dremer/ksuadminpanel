import { cn } from "@/lib/utils";
import { LucideIcon, TrendingUp, TrendingDown } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface StatCardProps {
  title: string;
  value: string;
  change: number;
  changeLabel: string;
  icon: LucideIcon;
  iconColor?: string;
  delay?: number;
  href?: string;
}

export function StatCard({ 
  title, 
  value, 
  change, 
  changeLabel, 
  icon: Icon,
  iconColor = "bg-accent/10 text-accent",
  delay = 0,
  href
}: StatCardProps) {
  const navigate = useNavigate();
  const isPositive = change >= 0;
  
  const handleClick = () => {
    if (href) {
      navigate(href);
    }
  };
  
  return (
    <div 
      className={cn(
        "animate-slide-up rounded-xl border border-border bg-card p-6 shadow-sm transition-shadow hover:shadow-md",
        href && "cursor-pointer hover:border-primary/50"
      )}
      style={{ animationDelay: `${delay}ms` }}
      onClick={handleClick}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <p className="text-3xl font-semibold tracking-tight text-card-foreground">
            {value}
          </p>
        </div>
        <div className={cn("flex h-12 w-12 items-center justify-center rounded-xl", iconColor)}>
          <Icon className="h-6 w-6" />
        </div>
      </div>
      
      <div className="mt-4 flex items-center gap-2">
        <div className={cn(
          "flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
          isPositive 
            ? "bg-success/10 text-success" 
            : "bg-destructive/10 text-destructive"
        )}>
          {isPositive ? (
            <TrendingUp className="h-3 w-3" />
          ) : (
            <TrendingDown className="h-3 w-3" />
          )}
          <span>{Math.abs(change)}%</span>
        </div>
        <span className="text-xs text-muted-foreground">{changeLabel}</span>
      </div>
    </div>
  );
}
