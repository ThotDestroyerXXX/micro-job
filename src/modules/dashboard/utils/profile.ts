/** The part of a member's own profile the dashboard shows. */
export interface DashboardProfile {
  name: string;
  image: string | null;
  /** Percent of the profile that is filled in */
  completion: number;
  missing: string[];
}
