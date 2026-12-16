export interface NormalizationReport {
  received: number;
  accepted: number;
  rejected: { index: number; reason: string }[];
  conversions: number;
}
