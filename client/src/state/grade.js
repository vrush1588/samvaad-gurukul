export const GRADE_OPTIONS = [
  { value: "LKG", label: "LKG" },
  { value: "UKG", label: "UKG" },
  { value: 1, label: "1" },
  { value: 2, label: "2" },
  { value: 3, label: "3" },
  { value: 4, label: "4" },
  { value: 5, label: "5" },
];

// LKG and UKG hear two ideas with every question. The server uses the same
// two grades for shorter lines and slower speech.
export function isSmallGrade(grade) {
  return grade === "LKG" || grade === "UKG";
}

export function formatGrade(grade, gradeLabel) {
  return typeof grade === "number" ? `${gradeLabel} ${grade}` : grade;
}
