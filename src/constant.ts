/** The top of the pay slider means "this much or more". */
export const PAY_FILTER_MAX = 10000;

export const jobSortOptions = [
  { value: "relevance", label: "Best match" },
  { value: "newest", label: "Newest" },
  { value: "highest-pay", label: "Highest pay" },
  { value: "nearest", label: "Nearest" },
  { value: "deadline", label: "Closing soon" },
] as const;
