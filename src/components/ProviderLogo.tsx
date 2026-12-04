import type { ProviderType } from "../db/sanad";

const PROVIDER_LOGOS: Record<ProviderType, string> = {
  WE: "/provider-logos/we.svg",
  Vodafone: "/provider-logos/vodafone.svg",
  Orange: "/provider-logos/orange.svg",
  "e&": "/provider-logos/eand.svg",
};

interface ProviderLogoProps {
  provider: ProviderType;
  className?: string;
}

export function ProviderLogo({ provider, className = "" }: ProviderLogoProps) {
  return (
    <img
      src={PROVIDER_LOGOS[provider]}
      alt=""
      aria-hidden="true"
      className={className}
      draggable={false}
    />
  );
}
