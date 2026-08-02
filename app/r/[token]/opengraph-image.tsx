import { ImageResponse } from "next/og";
import { decodeShareToken } from "@/lib/share";
import { riskLabel } from "@/components/RiskBadge";
import { RiskLevel } from "@/lib/types";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "A ScamScan risk assessment shared with you";

const RISK_COLOR: Record<RiskLevel, string> = {
  insufficient_evidence: "#64748B",
  low_apparent_risk: "#5B7C72",
  some_concerns: "#B45309",
  high_risk: "#B91C1C",
  critical_risk: "#7F1D1D",
};

const RISK_BLURB: Record<RiskLevel, string> = {
  insufficient_evidence: "Not enough evidence to judge this approach yet.",
  low_apparent_risk: "No major red flags found — still verify independently.",
  some_concerns: "Warning signs found — verify before engaging further.",
  high_risk: "Strong scam patterns found in this approach.",
  critical_risk: "Clear danger signals found in this approach.",
};

export default async function ShareOgImage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const shared = decodeShareToken(decodeURIComponent(token));
  const level: RiskLevel = shared?.report.risk_level ?? "insufficient_evidence";
  const concernCount = shared?.report.findings.concerning.length ?? 0;
  const color = RISK_COLOR[level];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          backgroundColor: "#FBFAF7",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <svg width="52" height="52" viewBox="0 0 32 32">
            <rect width="32" height="32" rx="7" fill="#0E7C66" />
            <path
              d="M16 6l8 3v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10V9l8-3z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path d="M11 15.5h10" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <div style={{ display: "flex", fontSize: "44px", fontWeight: 600, color: "#1A1A1A" }}>
            Scam<span style={{ color: "#0E7C66" }}>Scan</span>
          </div>
          <div
            style={{
              display: "flex",
              marginLeft: "16px",
              fontSize: "26px",
              color: "#6B6B6B",
            }}
          >
            shared scan result
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "26px" }}>
          <div
            style={{
              display: "flex",
              alignSelf: "flex-start",
              alignItems: "center",
              gap: "16px",
              padding: "18px 36px",
              borderRadius: "999px",
              border: `3px solid ${color}`,
              backgroundColor: "#FFFFFF",
            }}
          >
            <div
              style={{
                display: "flex",
                width: "22px",
                height: "22px",
                borderRadius: "999px",
                backgroundColor: color,
              }}
            />
            <div style={{ display: "flex", fontSize: "52px", fontWeight: 600, color }}>
              {riskLabel(level)}
            </div>
          </div>
          <div style={{ display: "flex", fontSize: "34px", color: "#1A1A1A", maxWidth: "960px" }}>
            {RISK_BLURB[level]}
            {concernCount > 0 ? ` ${concernCount} concern${concernCount === 1 ? "" : "s"} flagged.` : ""}
          </div>
        </div>

        <div style={{ display: "flex", fontSize: "26px", color: "#6B6B6B" }}>
          Free, private check for recruiter messages — nothing you paste is stored.
        </div>
      </div>
    ),
    size
  );
}
