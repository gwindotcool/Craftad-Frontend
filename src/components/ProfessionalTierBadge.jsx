
import { Sprout, Medal, Award, Crown } from "lucide-react";

const TIER_STYLES = {
    starter: {
        label: "Rising Artisan",
        Icon: Sprout,
        light: "border-slate-400/40 bg-slate-500/10 text-slate-700",
        dark: "border-slate-300/25 bg-slate-200/10 text-slate-200",
    },
    developing_professional: {
        label: "Developing Professional",
        Icon: Medal,
        light: "border-teal-500/30 bg-teal-500/10 text-teal-800",
        dark: "border-teal-300/30 bg-teal-300/10 text-teal-200",
    },
    professional: {
        label: "Expert Artisan",
        Icon: Award,
        light: "border-[#B87543]/35 bg-[#B87543]/10 text-[#9A572F]",
        dark: "border-[#F0B98F]/30 bg-[#B87543]/20 text-[#F0B98F]",
    },
    elite: {
        label: "Elite Artisan",
        Icon: Crown,
        light: "border-[#C69A35]/40 bg-[#C69A35]/15 text-[#946B13]",
        dark: "border-[#F5D98C]/40 bg-[#C69A35]/20 text-[#F5D98C]",
    },
};

export function ProfessionalTierBadge({
                                          tier,
                                          variant = "light",
                                          size = "sm",
                                          className = "",
                                      }) {
    const config = TIER_STYLES[tier] || TIER_STYLES.starter;
    const Icon = config.Icon;

    const sizeClasses =
        size === "md"
            ? "px-3 py-1.5 text-xs gap-1.5"
            : "px-2.5 py-1 text-[10px] gap-1";

    const iconSize = size === "md" ? 15 : 13;

    return (
        <span
            title={`Reputation level: ${config.label}. Based on completed jobs and customer reviews.`}
            className={`inline-flex w-fit items-center rounded-full border font-semibold ${sizeClasses} ${config[variant] || config.light} ${className}`}
        >
            <Icon size={iconSize} strokeWidth={2.2} />
            <span>{config.label}</span>
        </span>
    );
}
