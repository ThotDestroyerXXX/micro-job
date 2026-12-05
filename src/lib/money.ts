/** How money reads everywhere on the site. */

export const money = (amount: number | string | null) =>
  `$${Number(amount ?? 0).toFixed(2)}`;

/** What a job pays: "$40.00", or "$12.50/hr". */
export const pay = (amount: number | string | null, type: string | null) =>
  type === "Hourly" ? `${money(amount)}/hr` : money(amount);
