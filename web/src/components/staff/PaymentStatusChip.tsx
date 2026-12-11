import { Chip, type ChipTone } from "@/components/ui/Chip";
import { PAYMENT_STATUS_LABELS, type PaymentStatus } from "@/lib/staff/payments-filter";

const tones: Record<PaymentStatus, ChipTone> = {
  initialized: "neutral",
  success: "ai",
  failed: "danger",
  needs_refund: "warn",
  refunded: "neutral",
};

export function PaymentStatusChip({ status }: { status: string }) {
  const known = status as PaymentStatus;
  return <Chip tone={tones[known] ?? "neutral"}>{PAYMENT_STATUS_LABELS[known] ?? status}</Chip>;
}
