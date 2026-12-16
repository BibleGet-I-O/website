import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { ApiUnavailable, NotFound, getBookNames, getStatistics } from "../api";
import { axisFormat, axisTicks, countryName, rankedYears, verseLabel, yearlyTotals } from "../statistics";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

beforeEach(() => {
  process.env.BIBLEGET_API_URL = "https://api.test/dev";
  process.env.BIBLEGET_READ_KEY = "read-key";
  process.env.BIBLEGET_READER_KEY = "reader-key";
});
afterEach(() => vi.unstubAllGlobals());

describe("yearlyTotals", () => {
  it("sumsTheMonthsOfEachYearInYearOrder", () => {
    const monthly = [
      { month: "2026-02", requests: 30, reader: 1 },
      { month: "2025-12", requests: 5, reader: 0 },
      { month: "2026-01", requests: 110, reader: 40 },
    ];
    expect(yearlyTotals(monthly)).toEqual([
      { year: "2025", requests: 5, reader: 0 },
      { year: "2026", requests: 140, reader: 41 },
    ]);
  });
  it("isEmptyForNoMonths", () => expect(yearlyTotals([])).toEqual([]));
});

describe("axisTicks", () => {
  it.each([
    [33698, [0, 10000, 20000, 30000, 40000]],
    [2900, [0, 1000, 2000, 3000]],
    [1000000, [0, 200000, 400000, 600000, 800000, 1000000]],
    [45, [0, 10, 20, 30, 40, 50]],
    [9, [0, 2, 4, 6, 8, 10]],
    [3, [0, 1, 2, 3]],
    [1, [0, 1]],
    [0, [0, 1]],
  ])("coversAPeakOf%iWithRoundNumbers", (peak, ticks) => expect(axisTicks(peak)).toEqual(ticks));

  it("alwaysCoversThePeakWithAtMostFiveEvenWholeSteps", () => {
    for (let peak = 1; peak < 3_000_000; peak = Math.ceil(peak * 1.07)) {
      const ticks = axisTicks(peak);
      const step = ticks[1];
      expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(peak);
      expect(ticks[ticks.length - 1] - peak).toBeLessThan(step);
      expect(ticks.length).toBeLessThanOrEqual(6);
      expect(Number.isInteger(step)).toBe(true);
      expect(ticks).toEqual(ticks.map((_, i) => i * step));
    }
  });
});

describe("axisFormat", () => {
  it("writesAnAxisBelowTenThousandInFull", () => expect([0, 1000, 2000].map(axisFormat("en", 2000))).toEqual(["0", "1,000", "2,000"]));
  it("shortensAnAxisThatReachesTenThousand", () => {
    expect([0, 5000, 10000].map(axisFormat("en", 10000))).toEqual(["0", "5K", "10K"]);
    expect([500000, 1000000].map(axisFormat("en", 1000000))).toEqual(["500K", "1M"]);
  });
});

describe("verseLabel", () => {
  const names = new Map([[50, "John"]]);
  it("namesTheBook", () => expect(verseLabel({ book: 50, chapter: 3, verse: 16, hits: 1 }, names)).toBe("John 3:16"));
  it("fallsBackToTheBookNumber", () => expect(verseLabel({ book: 99, chapter: 1, verse: 2, hits: 1 }, names)).toBe("#99 1:2"));
});

describe("rankedYears", () => {
  it("listsYearsWithRankingsNewestFirst", () =>
    expect(rankedYears({ "2024": [{ book: 1, chapter: 1, verse: 1, hits: 1 }], "2026": [{ book: 1, chapter: 1, verse: 1, hits: 1 }], "2025": [] })).toEqual(["2026", "2024"]));
});

describe("countryName", () => {
  it("namesTheRegionInTheLocale", () => expect(countryName("IT", "en")).toBe("Italy"));
  it("keepsAnUnknownCode", () => expect(countryName("ZZ", "en")).toBe("Unknown Region"));
  it("survivesAMalformedCode", () => expect(countryName("not a code", "en")).toBe("not a code"));
});

describe("getStatistics", () => {
  const body = {
    requests: { monthly: [{ month: "2026-01", requests: 110, reader: 40 }], quarter_hourly: [{ ts: "2026-02-10T10:00:00Z", requests: 4 }] },
    verses: { all_time: [{ book: 50, chapter: 3, verse: 16, hits: 8 }], by_year: { "2026": [{ book: 50, chapter: 3, verse: 16, hits: 2 }] } },
    editions: [{ version: "NABRE", verses: 11 }],
    countries: [{ country: "US", requests: 12 }],
    community: { applications: 3, installations_active_30d: 7, installations_by_plugin: [{ plugin: "mediawiki", active_30d: 7 }, { plugin: "google-docs", active_30d: 0 }] },
  };

  it("mapsTheEndpointsFieldsAndUsesTheReadKeyWithAnHourOfCache", async () => {
    const fn = vi.fn(async () => json(body));
    vi.stubGlobal("fetch", fn);
    const s = await getStatistics();
    const [url, init] = fn.mock.calls[0] as unknown as [string, RequestInit & { next?: unknown }];
    expect(url).toBe("https://api.test/dev/statistics?top=10");
    expect(init.headers).toMatchObject({ "X-Api-Key": "read-key" });
    expect(init.next).toEqual({ revalidate: 3600 });
    expect(s.requests.monthly).toEqual([{ month: "2026-01", requests: 110, reader: 40 }]);
    expect(s.requests.quarterHourly).toEqual([{ ts: "2026-02-10T10:00:00Z", requests: 4 }]);
    expect(s.verses.allTime[0]).toEqual({ book: 50, chapter: 3, verse: 16, hits: 8 });
    expect(s.verses.byYear["2026"]).toHaveLength(1);
    expect(s.community).toEqual({ applications: 3, installationsActive30d: 7, installationsByPlugin: [{ plugin: "mediawiki", active30d: 7 }, { plugin: "google-docs", active30d: 0 }] });
  });

  it("returnsEmptyListsWhenTheEndpointOmitsFields", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({})));
    const s = await getStatistics();
    expect(s.requests.monthly).toEqual([]);
    expect(s.verses).toEqual({ allTime: [], byYear: {} });
    expect(s.editions).toEqual([]);
    expect(s.community).toEqual({ applications: 0, installationsActive30d: 0, installationsByPlugin: [] });
  });

  it("isNotFoundWhenTheEndpointHasNoStatisticsRouteYet", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ title: "Not Found" }, 404)));
    await expect(getStatistics()).rejects.toBeInstanceOf(NotFound);
  });

  it("isUnavailableOnAServerError", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({}, 503)));
    await expect(getStatistics()).rejects.toBeInstanceOf(ApiUnavailable);
  });
});

describe("getBookNames", () => {
  const books = {
    languages: ["ENGLISH", "ITALIAN"],
    results: [[["Genesis | Gen"], ["Genesi | Gen"]], [["Exodus | Ex"], []]],
  };
  it("givesTheNamesInTheLocaleAndEnglishWhereTheLocaleHasNone", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(books)));
    expect([...(await getBookNames("it")).entries()]).toEqual([[1, "Genesi"], [2, "Exodus"]]);
    expect([...(await getBookNames("en")).entries()]).toEqual([[1, "Genesis"], [2, "Exodus"]]);
  });
  it("usesEnglishForALocaleTheApiDoesNotKnow", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(books)));
    expect((await getBookNames("la")).get(1)).toBe("Genesis");
  });
});
