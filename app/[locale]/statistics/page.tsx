import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { NotFound, getBookNames, getStatistics } from "@/lib/api";
import { countryName, pluginName, rankedYears, verseLabel, yearlyTotals } from "@/lib/statistics";
import type { Statistics } from "@/lib/types";
import { AreaChart } from "@/components/AreaChart";
import { BarChart } from "@/components/BarChart";

/** The statistics page: how the API is used, from the endpoint's monthly distillation of its request log. */
export default async function StatisticsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("Statistics");

  let stats: Statistics | null = null;
  try {
    stats = await getStatistics();
  } catch (e) {
    // An endpoint without /statistics yet answers 404: say so, as for any other failure we cannot fix here.
    if (!(e instanceof NotFound)) throw e;
  }
  if (!stats) {
    return (
      <main className="mx-auto w-full max-w-4xl p-4 sm:p-6">
        <h1 className="text-center font-serif text-3xl font-semibold">{t("title")}</h1>
        <p className="mt-6 text-center text-slate-600 dark:text-slate-400">{t("unavailable")}</p>
      </main>
    );
  }
  const monthly = stats.requests.monthly;

  const names = await getBookNames(locale).catch(() => new Map<number, string>());
  const number = new Intl.NumberFormat(locale);
  const n = (v: number) => number.format(v);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  const month = new Intl.DateTimeFormat(locale, { year: "numeric", month: "short", timeZone: "UTC" });
  const quarter = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short", timeZone: "UTC" });
  const monthName = (m: string) => month.format(new Date(`${m}-01T00:00:00Z`));

  // Each section stands alone: a month not yet distilled hides the monthly figures, not the rankings or the community.
  const first = monthly[0]?.month ?? "";
  const last = monthly[monthly.length - 1]?.month ?? "";
  const total = monthly.reduce((sum, m) => sum + m.requests, 0);
  const peak = Math.max(0, ...monthly.map((m) => m.requests + m.reader));
  const years = yearlyTotals(monthly);
  const recent = stats.requests.quarterHourly;
  const recentPeak = Math.max(0, ...recent.map((q) => q.requests));
  const ranked = rankedYears(stats.verses.byYear);
  const editionMax = Math.max(1, ...stats.editions.map((e) => e.verses));
  const pluginMax = Math.max(1, ...stats.community.installationsByPlugin.map((p) => p.active30d));
  const hasReader = monthly.some((m) => m.reader > 0);
  const yearPeak = Math.max(0, ...years.map((y) => y.requests + y.reader));
  const legend = (
    <ul className="mt-2 flex flex-wrap gap-x-4 text-sm">
      <li className="flex items-center gap-1">
        <span aria-hidden className="inline-block size-3 bg-sky-600 dark:bg-sky-400" />
        {t("legendReal")}
      </li>
      {hasReader && (
        <li className="flex items-center gap-1">
          <span aria-hidden className="inline-block size-3 bg-amber-500 dark:bg-amber-400" />
          {t("legendReader")}
        </li>
      )}
    </ul>
  );

  return (
    <main className="mx-auto w-full max-w-4xl space-y-10 p-4 sm:p-6">
      <header className="text-center">
        <h1 className="font-serif text-3xl font-semibold">{t("title")}</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">{t("intro")}</p>
        {monthly.length > 0 && (
          <p className="mt-4 text-3xl font-semibold tabular-nums">
            {n(total)} <span className="text-base font-normal text-slate-600 dark:text-slate-400">{t("totalRequests", { first: monthName(first) })}</span>
          </p>
        )}
      </header>

      <section aria-labelledby="stats-monthly">
        <h2 id="stats-monthly" className="font-serif text-2xl font-semibold">
          {t("monthlyTitle")}
        </h2>
        {monthly.length === 0 ? (
          <p className="mt-1 text-slate-600 dark:text-slate-400">{t("empty")}</p>
        ) : (
          <div className="mt-3">
            <BarChart
              bars={monthly.map((m) => ({ label: monthName(m.month), value: m.requests, secondary: m.reader }))}
              label={t("monthlyChart", { first: monthName(first), last: monthName(last), peak: n(peak) })}
              format={n}
              locale={locale}
            />
            {legend}
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-sky-700 dark:text-sky-400">{t("monthlyFigures")}</summary>
              <table className="mt-2 w-full max-w-md text-left tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th scope="col" className="py-1 pr-4 font-medium">{t("month")}</th>
                    <th scope="col" className="py-1 pr-4 text-right font-medium">{t("requests")}</th>
                    {hasReader && <th scope="col" className="py-1 text-right font-medium">{t("readerRequests")}</th>}
                  </tr>
                </thead>
                <tbody>
                  {monthly.map((m) => (
                    <tr key={m.month} className="border-b border-slate-100 dark:border-slate-900">
                      <th scope="row" className="py-1 pr-4 font-normal">{monthName(m.month)}</th>
                      <td className="py-1 pr-4 text-right">{n(m.requests)}</td>
                      {hasReader && <td className="py-1 text-right">{n(m.reader)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </div>
        )}
      </section>

      {years.length > 0 && (
        <section aria-labelledby="stats-yearly">
          <h2 id="stats-yearly" className="font-serif text-2xl font-semibold">
            {t("yearlyTitle")}
          </h2>
          <div className="mt-3">
            <BarChart
              bars={years.map((y) => ({ label: y.year, value: y.requests, secondary: y.reader }))}
              label={t("yearlyChart", { first: years[0].year, last: years[years.length - 1].year, peak: n(yearPeak) })}
              format={n}
              locale={locale}
            />
            {legend}
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-sky-700 dark:text-sky-400">{t("yearlyFigures")}</summary>
              <table className="mt-2 w-full max-w-md text-left tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th scope="col" className="py-1 pr-4 font-medium">{t("year")}</th>
                    <th scope="col" className="py-1 pr-4 text-right font-medium">{t("requests")}</th>
                    {hasReader && <th scope="col" className="py-1 text-right font-medium">{t("readerRequests")}</th>}
                  </tr>
                </thead>
                <tbody>
                  {years.map((y) => (
                    <tr key={y.year} className="border-b border-slate-100 dark:border-slate-900">
                      <th scope="row" className="py-1 pr-4 font-normal">{y.year}</th>
                      <td className="py-1 pr-4 text-right">{n(y.requests)}</td>
                      {hasReader && <td className="py-1 text-right">{n(y.reader)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </div>
        </section>
      )}

      {recent.length > 1 && (
        <section aria-labelledby="stats-recent">
          <h2 id="stats-recent" className="font-serif text-2xl font-semibold">
            {t("recentTitle")}
          </h2>
          <div className="mt-3">
            <AreaChart
              points={recent.map((q) => ({ label: date.format(new Date(q.ts)), value: q.requests }))}
              label={t("recentChart", {
                from: date.format(new Date(recent[0].ts)),
                to: date.format(new Date(recent[recent.length - 1].ts)),
                peak: n(recentPeak),
              })}
              locale={locale}
            />
          </div>
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer text-sky-700 dark:text-sky-400">{t("recentFigures")}</summary>
            <table className="mt-2 w-full max-w-sm text-left tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800">
                  <th scope="col" className="py-1 pr-4 font-medium">{t("time")}</th>
                  <th scope="col" className="py-1 text-right font-medium">{t("requests")}</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((q) => (
                  <tr key={q.ts} className="border-b border-slate-100 dark:border-slate-900">
                    <th scope="row" className="py-1 pr-4 font-normal">{quarter.format(new Date(q.ts))}</th>
                    <td className="py-1 text-right">{n(q.requests)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>
      )}

      {(stats.verses.allTime.length > 0 || ranked.length > 0) && (
        <section aria-labelledby="stats-verses">
          <h2 id="stats-verses" className="font-serif text-2xl font-semibold">
            {t("versesTitle")}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t("versesNote")}</p>
          <h3 className="mt-4 text-lg font-semibold">{t("allTime")}</h3>
          <ol className="mt-2 list-decimal space-y-1 pl-6 tabular-nums">
            {stats.verses.allTime.map((v) => (
              <li key={`${v.book}-${v.chapter}-${v.verse}`}>
                <span className="font-medium">{verseLabel(v, names)}</span>{" "}
                <span className="text-slate-600 dark:text-slate-400">{t("hits", { count: v.hits })}</span>
              </li>
            ))}
          </ol>
          {ranked.length > 0 && (
            <>
              <h3 className="mt-6 text-lg font-semibold">{t("byYear")}</h3>
              <table className="mt-2 w-full text-left text-sm tabular-nums">
                <tbody>
                  {ranked.map((year) => {
                    const [top, ...rest] = stats.verses.byYear[year];
                    return (
                      <tr key={year} className="border-b border-slate-100 align-baseline dark:border-slate-900">
                        <th scope="row" className="py-1 pr-4 font-normal">{year}</th>
                        <td className="py-1 pr-4 font-medium">{verseLabel(top, names)}</td>
                        <td className="py-1 pr-4 text-right">{n(top.hits)}</td>
                        <td className="hidden py-1 text-slate-600 sm:table-cell dark:text-slate-400">
                          {rest.slice(0, 2).map((v) => verseLabel(v, names)).join(" · ")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          )}
        </section>
      )}

      {stats.editions.length > 0 && (
        <section aria-labelledby="stats-editions">
          <h2 id="stats-editions" className="font-serif text-2xl font-semibold">
            {t("editionsTitle")}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t("editionsNote")}</p>
          <ul className="mt-3 space-y-1">
            {stats.editions.map((e) => (
              <li key={e.version} className="flex items-center gap-3 text-sm">
                <span className="w-20 shrink-0 font-medium">{e.version}</span>
                <span aria-hidden className="h-3 rounded-sm bg-sky-600 dark:bg-sky-400" style={{ width: `${(e.verses / editionMax) * 60}%` }} />
                <span className="tabular-nums text-slate-600 dark:text-slate-400">{n(e.verses)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {stats.countries.length > 0 && (
        <section aria-labelledby="stats-countries">
          <h2 id="stats-countries" className="font-serif text-2xl font-semibold">
            {t("countriesTitle")}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t("countriesNote")}</p>
          <ul className="mt-2 space-y-1 text-sm tabular-nums">
            {stats.countries.map((c) => (
              <li key={c.country} className="flex max-w-sm justify-between gap-4">
                <span>{countryName(c.country, locale)}</span>
                <span className="text-slate-600 dark:text-slate-400">{n(c.requests)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="stats-community">
        <h2 id="stats-community" className="font-serif text-2xl font-semibold">
          {t("communityTitle")}
        </h2>
        <dl className="mt-2 grid max-w-md grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm tabular-nums">
          <dt>{t("applications")}</dt>
          <dd className="text-right font-medium">{n(stats.community.applications)}</dd>
          <dt>{t("installations")}</dt>
          <dd className="text-right font-medium">{n(stats.community.installationsActive30d)}</dd>
        </dl>
        {stats.community.installationsByPlugin.length > 0 && (
          <ul aria-label={t("installations")} className="mt-3 space-y-1">
            {stats.community.installationsByPlugin.map((p) => (
              <li key={p.plugin} className="flex items-center gap-3 text-sm">
                <span className="w-36 shrink-0 font-medium">{pluginName(p.plugin)}</span>
                {p.active30d > 0 && (
                  <span aria-hidden className="h-3 min-w-0.5 rounded-r-sm bg-sky-600 dark:bg-sky-400" style={{ width: `${(p.active30d / pluginMax) * 50}%` }} />
                )}
                <span className="tabular-nums text-slate-600 dark:text-slate-400">{n(p.active30d)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
