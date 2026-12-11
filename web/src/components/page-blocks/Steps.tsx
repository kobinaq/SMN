import { Band, SectionHead } from "@/components/site/kit";
import { gridFillSpan } from "@/lib/grid-fill";
import { cn } from "@/lib/utils";

type Props = { heading?: string; steps?: Array<{ title?: string; text?: string }> };

export function StepsBlock({ heading, steps }: Props) {
  if (!steps?.length) return null;
  return (
    <Band>
      {heading ? <SectionHead title={heading} /> : null}
      <ol className={`${heading ? "mt-12 " : ""}grid gap-px overflow-hidden border border-edge-subtle bg-edge-subtle sm:grid-cols-2 lg:grid-cols-3`}>
        {steps.map((step, i) => (
          <li key={i} className={cn("bg-canvas p-7 sm:p-8", gridFillSpan(i, steps.length, { sm: 2, lg: 3 }))}>
            <span className="text-sm font-semibold text-accent">Step {i + 1}</span>
            <h3 className="mt-3 font-display text-2xl text-text-1">{step.title}</h3>
            {step.text ? <p className="mt-3 text-sm leading-relaxed text-text-2 sm:text-base">{step.text}</p> : null}
          </li>
        ))}
      </ol>
    </Band>
  );
}
