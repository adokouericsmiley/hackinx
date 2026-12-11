import type { LabDefinition, LabStep } from "./types";

export function completedSteps(lab: LabDefinition, flags: string[]): LabStep[] {
  return lab.steps.filter((s) => flags.includes(s.flag));
}

export function newlyCompleted(lab: LabDefinition, before: string[], after: string[]): LabStep[] {
  return lab.steps.filter((s) => !before.includes(s.flag) && after.includes(s.flag));
}

export function currentStep(lab: LabDefinition, flags: string[]): LabStep | undefined {
  return lab.steps.find((s) => !flags.includes(s.flag));
}

export function isLabComplete(lab: LabDefinition, flags: string[]): boolean {
  return lab.steps.every((s) => flags.includes(s.flag));
}
