'use client';
import { useEffect, useState } from 'react';

export default function Dashboard() {
  const [results, setResults] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      const res = await fetch('/api/metrics');
      const json = await res.json();
      setResults(json.data.result);
    };
    fetchData();
    const interval = setInterval(fetchData, 5000); // poll every 5s
    return () => clearInterval(interval);
  }, []);

  return (
    <main style={{ padding: 40, fontFamily: 'sans-serif' }}>
      <h1>Prometheus Targets</h1>
      <table cellPadding={10} style={{ borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th style={{ textAlign: 'left' }}>Job</th>
            <th style={{ textAlign: 'left' }}>Instance</th>
            <th style={{ textAlign: 'left' }}>Status</th>
          </tr>
        </thead>
        <tbody>
          {results.map((r, i) => (
            <tr key={i}>
              <td>{r.metric.job}</td>
              <td>{r.metric.instance}</td>
              <td style={{ color: r.value[1] === '1' ? 'green' : 'red' }}>
                {r.value[1] === '1' ? 'UP' : 'DOWN'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}