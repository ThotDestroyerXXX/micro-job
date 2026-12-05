import { describe, expect, it } from "vitest";
import { earningsCsv, toCsv } from "@/modules/application/utils/csv";
import { applicationState } from "@/modules/application/utils/status";
import {
  applicantsIn,
  Applying,
  openingTab,
} from "@/modules/job/utils/applicants";
import { OwnJob, shownJobs } from "@/modules/job/utils/own-jobs";

describe("the earnings file", () => {
  it("quotes what would break a row apart", () => {
    expect(toCsv([["a,b", 'say "hi"', "two\nlines", 3, null]])).toBe(
      '"a,b","say ""hi""","two\nlines",3,'
    );
  });

  // Titles and names are written by members, and the file is opened by others
  it("never lets a member's text run as a spreadsheet formula", () => {
    for (const text of ["=1+1", "+1", "-1", "@SUM(A1)", "\tx", "\rx"]) {
      expect(toCsv([[text]]).replace(/^"/, ""), text).toMatch(/^'/);
    }
    expect(toCsv([['=HYPERLINK("http://bad","x")']])).toBe(
      `"'=HYPERLINK(""http://bad"",""x"")"`
    );
    // Numbers are the site's own, and stay numbers
    expect(toCsv([[-5]])).toBe("-5");
  });

  it("holds one line for each piece of work", () => {
    const csv = earningsCsv([
      {
        completedAt: new Date("2030-01-07T10:00:00Z"),
        title: "Fence",
        employer: "Budi",
        paymentMethod: "Cash",
        hours: null,
        amount: 40,
        received: true,
      },
    ]);
    expect(csv.split("\r\n")).toEqual([
      "Completed,Job,Employer,Payment method,Hours,Amount,Received",
      "2030-01-07,Fence,Budi,Cash,,40.00,Yes",
    ]);
  });
});

describe("the applicants of a job", () => {
  const applicant = (
    id: string,
    status: string,
    request: { mine: boolean } | null = null
  ): Applying => ({ application: { id, status }, engagement: { request } });
  const waiting = applicant("w", "applied");
  const working = applicant("a", "accepted");
  const done = applicant("c", "completed");
  const gone = applicant("r", "rejected");
  const all = [waiting, working, done, gone];

  it("are sorted into tabs", () => {
    expect(applicantsIn(all, "waiting")).toEqual([waiting]);
    expect(applicantsIn(all, "accepted")).toEqual([working, done]);
    expect(applicantsIn(all, "all")).toEqual(all);
  });

  it("open where something is wanted, or where a link points", () => {
    expect(openingTab(all, null)).toBe("waiting");
    const asked = applicant("q", "accepted", { mine: false });
    expect(openingTab([waiting, asked], null)).toBe("accepted");
    expect(openingTab([working, gone], null)).toBe("accepted");
    expect(openingTab([gone], null)).toBe("all");
    expect(openingTab(all, "c")).toBe("accepted");
    expect(openingTab(all, "r")).toBe("all");
    expect(openingTab(all, "nobody")).toBe("waiting");
  });
});

describe("a member's own jobs", () => {
  const job = (title: string, more: Partial<OwnJob> = {}): OwnJob => ({
    title,
    category: "Pet Care",
    pay_amount: "10",
    createdAt: new Date("2030-01-01"),
    expires_at: "2999-01-01",
    end_date: "2999-01-01",
    is_active: true,
    acceptedCount: 0,
    workingCount: 0,
    applicationCount: 0,
    ...more,
  });
  const jobs = [
    job("Walk", { applicationCount: 3 }),
    job("Paint", {
      is_active: false,
      pay_amount: "90",
      createdAt: new Date("2030-02-01"),
      category: "Other",
    }),
  ];
  const titles = (more: object) =>
    shownJobs(jobs, {
      tab: "all",
      words: "",
      category: null,
      sort: "newest",
      ...more,
    }).map((item) => item.title);

  it("are filtered and ordered", () => {
    expect(titles({})).toEqual(["Paint", "Walk"]);
    expect(titles({ sort: "applications" })).toEqual(["Walk", "Paint"]);
    expect(titles({ sort: "pay" })).toEqual(["Paint", "Walk"]);
    expect(titles({ tab: "closed" })).toEqual(["Paint"]);
    expect(titles({ words: " wal " })).toEqual(["Walk"]);
    expect(titles({ category: "Other" })).toEqual(["Paint"]);
  });
});

describe("how an application reads", () => {
  it("is written out, with colour only where it matters", () => {
    expect(applicationState("applied", null, null)).toEqual({
      label: "Applied",
      tone: "plain",
    });
    expect(applicationState("accepted", "2000-01-01", "2000-01-02")).toEqual({
      label: "Work ended",
      tone: "waiting",
    });
    expect(applicationState("rejected", null, null).tone).toBe("bad");
  });
});
