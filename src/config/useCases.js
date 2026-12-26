export const useCases = [
  ["study", "Study"],
  ["work", "Work"],
  ["health", "Health"],
  ["tasks", "Just tasks"],
];

export function applyUseCase(b, useCase) {
  b.settings.useCase = useCase;
  if (useCase === "tasks") {
    b.settings.show_summary = false;
    b.settings.show_priorities = false;
    b.settings.show_plan = false;
    b.settings.show_discipline = false;
    b.settings.show_reflection = false;
  } else if (useCase === "health") {
    b.settings.show_summary = true;
    b.settings.show_priorities = false;
    b.settings.show_plan = false;
    b.settings.show_discipline = true;
    b.settings.show_reflection = true;
  } else {
    b.settings.show_summary = true;
    b.settings.show_priorities = true;
    b.settings.show_plan = true;
    b.settings.show_discipline = true;
    b.settings.show_reflection = true;
  }
}
