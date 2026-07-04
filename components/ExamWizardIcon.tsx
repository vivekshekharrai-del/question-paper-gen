import Image from "next/image";

export function ExamWizardIcon({ className = "" }: { className?: string }) {
  return (
    <Image
      src="/icon.png"
      alt="Exam Wizard"
      width={96}
      height={96}
      className={className}
      priority
    />
  );
}
