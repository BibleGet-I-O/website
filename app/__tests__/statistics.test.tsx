import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import en from "@/messages/en.json";

vi.mock("server-only", () => ({}));
const getStatistics = vi.fn();
const getBookNames = vi.fn();
vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, getStatistics: () => getStatistics(), getBookNames: (l: string) => getBookNames(l) };
});
vi.mock("next/navigation", async () => ({
  ...(await vi.importActual<object>("next/navigation")),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const { NotFound, ApiUnavailable } = await import("@/lib/api");
const { default: StatisticsPage } = await import("@/app/[locale]/statistics/page");

const wrap = (ui: React.ReactNode) => (
  <NextIntlClientProvider locale="en" messages={en}>
    {ui}
  </NextIntlClientProvider>
);
const page = async (locale = "en") => render(wrap(await StatisticsPage({ params: Promise.resolve({ locale }) })));

const stats = (over: object = {}) => ({
  requests: {
    monthly: [
      { month: "2025-12", requests: 1000, reader: 0 },
      { month: "2026-01", requests: 2500, reader: 400 },
    ],
    quarterHourly: [
      { ts: "2026-02-10T10:00:00Z", requests: 4 },
      { ts: "2026-02-10T10:15:00Z", requests: 9 },
    ],
  },
  verses: {
    allTime: [{ book: 50, chapter: 3, verse: 16, hits: 8200 }, { book: 1, chapter: 1, verse: 1, hits: 1 }],
    byYear: { "2025": [{ book: 50, chapter: 3, verse: 16, hits: 600 }], "2026": [{ book: 1, chapter: 1, verse: 1, hits: 12 }, { book: 50, chapter: 1, verse: 1, hits: 3 }], "2024": [] },
  },
  editions: [{ version: "NABRE", verses: 1371364 }, { version: "DRB", verses: 5 }],
  countries: [{ country: "IT", requests: 186994 }],
  community: { applications: 3, installationsActive30d: 7, installationsByPlugin: [{ plugin: "mediawiki", active30d: 6 }, { plugin: "google-docs", active30d: 1 }, { plugin: "newthing", active30d: 0 }] },
  ...over,
});

beforeEach(() => {
  getStatistics.mockReset();
  getBookNames.mockReset();
  getBookNames.mockResolvedValue(new Map([[50, "John"], [1, "Genesis"]]));
});

describe("statistics page", () => {
  it("showsTheTotalAndTheYearlyTable", async () => {
    getStatistics.mockResolvedValue(stats());
    await page();
    expect(screen.getByRole("heading", { level: 1, name: "Statistics" })).toBeTruthy();
    expect(screen.getByText("3,500")).toBeTruthy(); // 1000 + 2500 real requests; the reader's 400 are apart
    // the total stands above every section, under the title
    expect(screen.getByText("3,500").closest("header")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Requests per year" })).toBeTruthy();
    const yearly = screen.getByText("The figures for each year").closest("details") as HTMLElement;
    expect(within(yearly).getByRole("columnheader", { name: "Website reader" })).toBeTruthy();
    expect(within(yearly).getByRole("row", { name: "2026 2,500 400" })).toBeTruthy();
  });

  it("listsTheFiguresOfBothChartsInTables", async () => {
    getStatistics.mockResolvedValue(stats());
    await page();
    const monthly = screen.getByText("The figures for each month").closest("details") as HTMLElement;
    expect(within(monthly).getByRole("columnheader", { name: "Month" })).toBeTruthy();
    expect(within(monthly).getByRole("row", { name: "Dec 2025 1,000 0" })).toBeTruthy();
    expect(within(monthly).getByRole("row", { name: "Jan 2026 2,500 400" })).toBeTruthy();
    const recent = screen.getByText("The figures for each quarter hour").closest("details") as HTMLElement;
    expect(within(recent).getByRole("columnheader", { name: "Time (UTC)" })).toBeTruthy();
    expect(within(recent).getAllByRole("row").slice(1).map((r) => r.textContent)).toEqual(["2/10/26, 10:00 AM4", "2/10/26, 10:15 AM9"]);
  });

  it("namesTheVersesAndFormatsTheirHitsAndEachYearsTopVerse", async () => {
    getStatistics.mockResolvedValue(stats());
    await page();
    const allTime = screen.getByRole("heading", { name: "All time" }).nextElementSibling as HTMLElement;
    expect(within(allTime).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["John 3:16 8,200 times", "Genesis 1:1 1 time"]);
    expect(screen.getAllByText("John 3:16").length).toBeGreaterThan(0);
    expect(screen.getByText(/8,200 times/)).toBeTruthy();
    expect(screen.getByRole("row", { name: /2026 Genesis 1:1 12/ })).toBeTruthy();
    // a year without a ranking is not listed
    expect(screen.queryByRole("row", { name: /^2024/ })).toBeNull();
  });

  it("omitsTheReaderColumnAndLegendWhenThereIsNoReaderTraffic", async () => {
    getStatistics.mockResolvedValue(stats({ requests: { monthly: [{ month: "2020-01", requests: 5, reader: 0 }], quarterHourly: [] } }));
    await page();
    expect(screen.queryByRole("columnheader", { name: "Website reader" })).toBeNull();
    expect(screen.queryByText("This website's reader")).toBeNull();
    expect(screen.queryByRole("heading", { name: "The last seven days" })).toBeNull();
  });

  it("describesTheChartsForScreenReaders", async () => {
    getStatistics.mockResolvedValue(stats());
    await page();
    const charts = screen.getAllByRole("img");
    expect(charts.map((c) => c.getAttribute("aria-label"))).toEqual([
      expect.stringMatching(/^Requests per month from Dec 2025 to Jan 2026, up to 2,900 in a month$/),
      expect.stringMatching(/^Requests per year from 2025 to 2026, up to 2,900 in a year$/),
      expect.stringMatching(/^Requests per quarter hour from .* up to 9 in a quarter hour$/),
    ]);
  });

  it("listsEditionsCountriesAndTheCommunity", async () => {
    getStatistics.mockResolvedValue(stats());
    await page();
    expect(screen.getByText("NABRE")).toBeTruthy();
    expect(screen.getByText("Italy")).toBeTruthy();
    const community = screen.getByRole("region", { name: "Community" });
    expect(within(community).getByText("Approved developer projects")).toBeTruthy();
    expect(within(community).getByText("7")).toBeTruthy();
  });

  it("breaksTheInstallationsDownByPlugin", async () => {
    getStatistics.mockResolvedValue(stats());
    await page();
    const list = screen.getByRole("list", { name: "Plugin installations seen in the last 30 days" });
    // a plugin this site has no name for yet keeps the endpoint's
    expect(within(list).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["MediaWiki6", "Google Docs1", "newthing0"]);
  });

  it("keepsTheBarsInProportionAndDrawsNoneForZero", async () => {
    getStatistics.mockResolvedValue(stats());
    await page();
    const list = screen.getByRole("list", { name: "Plugin installations seen in the last 30 days" });
    const bars = [...list.querySelectorAll("[data-bar]")];
    expect(bars).toHaveLength(2); // the plugin at zero has none
    // a bar that could shrink in a narrow row would no longer be six times the other
    expect(bars.every((b) => b.classList.contains("shrink-0"))).toBe(true);
  });

  it("showsOnlyTheTotalWhenTheEndpointHasNoBreakdownYet", async () => {
    getStatistics.mockResolvedValue(stats({ community: { applications: 3, installationsActive30d: 7, installationsByPlugin: [] } }));
    await page();
    expect(screen.getByText("7")).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Plugin installations seen in the last 30 days" })).toBeNull();
  });

  it("givesTheChartsAVerticalScale", async () => {
    getStatistics.mockResolvedValue(stats());
    await page();
    const ticks = (title: string) => {
      const scale = screen.getByRole("region", { name: title }).querySelector("[data-scale]") as HTMLElement;
      return [...scale.querySelectorAll("[data-tick]")].map((e) => e.textContent);
    };
    expect(ticks("Requests per month")).toEqual(["0", "1,000", "2,000", "3,000"]);
    expect(ticks("Requests per year")).toEqual(["0", "1,000", "2,000", "3,000"]);
    expect(ticks("The last seven days")).toEqual(["0", "2", "4", "6", "8", "10"]);
  });

  it("drawsTheBarsToTheScaleAndNotToTheTallestBar", async () => {
    getStatistics.mockResolvedValue(stats());
    await page();
    const chart = screen.getByRole("img", { name: /^Requests per month/ });
    const heights = [...chart.querySelectorAll("rect")].map((r) => Number(r.getAttribute("height")));
    // 1,000, 2,500 and the reader's 400 on a scale that ends at 3,000
    expect(heights.map((h) => Math.round(h * 10) / 10)).toEqual([33.3, 83.3, 13.3]);
  });

  it("saysSoWhenTheEndpointHasNoStatisticsYet", async () => {
    getStatistics.mockRejectedValue(new NotFound());
    await page();
    expect(screen.getByText("The statistics are not available right now.")).toBeTruthy();
  });

  it("saysThereAreNoMonthsYetButShowsTheOtherSections", async () => {
    getStatistics.mockResolvedValue(stats({ requests: { monthly: [], quarterHourly: [] } }));
    await page();
    const months = screen.getByRole("region", { name: "Requests per month" });
    expect(within(months).getByText("There is nothing to show yet.")).toBeTruthy();
    expect(within(months).queryByRole("img")).toBeNull();
    expect(screen.queryByText(/requests since/)).toBeNull();
    expect(screen.queryByRole("heading", { name: "Requests per year" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Most quoted verses" })).toBeTruthy();
    expect(screen.getByText("NABRE")).toBeTruthy();
    expect(screen.getByText("Italy")).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Community" })).getByText("7")).toBeTruthy();
  });

  it("leavesOutTheVersesSectionWithoutAnyRanking", async () => {
    getStatistics.mockResolvedValue(stats({ verses: { allTime: [], byYear: {} } }));
    await page();
    expect(screen.queryByRole("heading", { name: "Most quoted verses" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Requests per month" })).toBeTruthy();
  });

  it("letsOtherFailuresReachTheErrorBoundary", async () => {
    getStatistics.mockRejectedValue(new ApiUnavailable());
    await expect(StatisticsPage({ params: Promise.resolve({ locale: "en" }) })).rejects.toBeInstanceOf(ApiUnavailable);
  });

  it("stillRendersWithoutBookNames", async () => {
    getStatistics.mockResolvedValue(stats());
    getBookNames.mockRejectedValue(new ApiUnavailable());
    await page();
    expect(screen.getAllByText("#50 3:16").length).toBeGreaterThan(0);
  });

  it("is404ForAnUnknownLocale", async () => {
    await expect(StatisticsPage({ params: Promise.resolve({ locale: "xx" }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
