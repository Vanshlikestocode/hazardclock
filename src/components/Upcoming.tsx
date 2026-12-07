"use client";
import { useEffect, useRef } from "react";
import { addDays, dayOff, london, showDay } from "@/lib/calendar";
import type { Duty } from "@/lib/duties";

/** How many deadlines end on each of the next ten working days. */
export function Upcoming({ duties, now }: { duties: Duty[]; now: number }) {
  const el = useRef<HTMLDivElement>(null);
  const days: string[] = [];
  const today = london(now).day;
  for (let d = today; days.length < 10; d = addDays(d, 1)) if (d === today || !dayOff(d)) days.push(d);
  // A 24-hour deadline can end on a weekend; it belongs to the day shown just before it.
  const counts = days.map((d, i) => duties.filter((x) => {
    const ends = london(x.due! - 1).day;
    return ends >= d && (i === days.length - 1 ? ends === d : ends < days[i + 1]);
  }).length);
  const key = JSON.stringify([days, counts]);

  useEffect(() => {
    let chart: { dispose(): void; resize(): void } | null = null, gone = false;
    const onResize = () => chart?.resize();
    void (async () => {
      const [{ init, use }, { BarChart }, { GridComponent }, { SVGRenderer }] = await Promise.all([import("echarts/core"), import("echarts/charts"), import("echarts/components"), import("echarts/renderers")]);
      if (gone || !el.current) return;
      use([BarChart, GridComponent, SVGRenderer]);
      const [ds, cs] = JSON.parse(key) as [string[], number[]];
      const c = init(el.current, null, { renderer: "svg" });
      const font = getComputedStyle(document.body).fontFamily;
      c.setOption({
        animation: !matchMedia("(prefers-reduced-motion: reduce)").matches,
        textStyle: { fontFamily: font },
        grid: { left: 0, right: 0, top: 24, bottom: 42 },
        xAxis: { type: "category", data: ds.map((d, i) => (i ? `${showDay(d).slice(0, 3)}\n${+d.slice(8)}` : "To-\nday")), axisTick: { show: false }, axisLine: { lineStyle: { color: "#15201c", width: 2 } }, axisLabel: { color: "#15201c", fontSize: 13, lineHeight: 16, interval: 0 } },
        yAxis: { type: "value", show: false, minInterval: 1, max: Math.max(3, ...cs) },
        series: [{ type: "bar", data: cs.map((v, i) => ({ value: v, itemStyle: { color: i <= 2 ? "#ffc526" : "#1c5a86" } })), barWidth: "70%", label: { show: true, position: "top", color: "#15201c", fontWeight: 700, fontSize: 14, formatter: (p: { value: unknown }) => (p.value ? String(p.value) : "") } }],
      });
      chart = c;
      addEventListener("resize", onResize);
    })();
    return () => { gone = true; removeEventListener("resize", onResize); chart?.dispose(); };
  }, [key]);

  return (
    <figure>
      <figcaption className="font-sign text-xl">Deadlines in the next ten working days</figcaption>
      <div ref={el} className="mt-2 h-44 w-full" aria-hidden />
      <p className="sr-only">{days.map((d, i) => `${showDay(d)}: ${counts[i]}`).join(". ")}</p>
    </figure>
  );
}
