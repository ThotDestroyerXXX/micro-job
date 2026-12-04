/** The top of the pay slider means "this much or more". */
export const PAY_FILTER_MAX = 10000;

export const jobSortOptions = [
  {
    value: "relevance",
    label: "🎯 Best Match",
    desc: "Closest to your words",
  },
  {
    value: "newest",
    label: "🕐 Most Recent",
    desc: "Latest postings first",
  },
  {
    value: "highest-pay",
    label: "💰 Highest Pay",
    desc: "Best paying jobs",
  },
  {
    value: "nearest",
    label: "📍 Nearest Location",
    desc: "Closest to you",
  },
  {
    value: "deadline",
    label: "⏳ Urgent Deadline",
    desc: "Apply soon",
  },
] as const;
