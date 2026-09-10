"use client";

import type { ApexOptions } from "apexcharts";
import dynamic from "next/dynamic";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

type Props = {
  type: "bar" | "pie" | "line";
  labels: string[];
  values: number[];
};

export function NlpChart({ type, labels, values }: Props) {
  const options: ApexOptions = {
    chart: { fontFamily: "Outfit, sans-serif", toolbar: { show: false } },
    colors: ["#465fff", "#12b76a", "#f79009", "#ee46bc", "#0ba5ec", "#7a5af8"],
    dataLabels: { enabled: type === "pie" },
    labels,
    legend: { position: "bottom" },
    stroke: { curve: "smooth", width: type === "line" ? 3 : 0 },
    xaxis: { categories: labels, labels: { rotate: -35 } },
    yaxis: { labels: { formatter: (value) => value.toLocaleString("en-IN") } },
    tooltip: { y: { formatter: (value) => `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}` } },
  };
  const series = type === "pie" ? values : [{ name: "Expenditure", data: values }];

  return <ReactApexChart options={options} series={series} type={type === "pie" ? "pie" : type} height={320} />;
}
